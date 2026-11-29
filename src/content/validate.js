// Quality gate for text chapters. Used by the tests and by `npm run check:content`.
// Returns problems as data so authors get a readable report, not a stack trace.

import { LEVELS, parseFrontmatter, parseSource } from './frontmatter.js';
import { FIGURE_KINDS, countWords, renderMarkdown } from './markdown.js';
import { lessonProblems, lessonStats } from './lessons.js';
import { unknownNumberKeys } from '../data/numbers.js';

export const REQUIRED_HEADINGS = [
  'Why this matters',
  'What you will be able to do',
  'Core ideas',
  'Common mistakes',
  'Check yourself',
  'Go deeper',
];

export const LIMITS = { minWords: 1200, maxWords: 6500, minSources: 2, minQuestions: 3, minMinutes: 10, maxMinutes: 90 };

const ALLOWED_HTML = new Set(['details', 'summary', 'sub', 'sup', 'br', 'kbd']);
const FORBIDDEN = [
  [/\bTODO\b/, 'TODO'],
  [/\bTBD\b/, 'TBD'],
  [/\bFIXME\b/, 'FIXME'],
  [/lorem ipsum/i, 'lorem ipsum'],
  [/\(unverified\)/i, '(unverified): remove the claim or verify it'],
  [/\[citation needed\]/i, '[citation needed]'],
];

function stripCode(body) {
  return body.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' ');
}

/**
 * @param {string} id        chapter slug
 * @param {string} raw       file contents
 * @param {object} ctx       { order: string[] of all chapter ids in course order }
 */
export function validateChapter(id, raw, ctx) {
  const errors = [];
  const warnings = [];
  let meta;
  let body;
  try {
    ({ meta, body } = parseFrontmatter(raw));
  } catch (e) {
    return { id, errors: [`front-matter: ${e.message}`], warnings, stats: {} };
  }

  // ---- front-matter ----
  for (const key of ['title', 'summary', 'level', 'minutes', 'prerequisites', 'reviewed', 'sources']) {
    if (meta[key] === undefined) errors.push(`front-matter is missing "${key}"`);
  }
  if (meta.level !== undefined && !LEVELS.includes(meta.level)) errors.push(`level must be one of ${LEVELS.join(', ')}`);
  if (typeof meta.minutes !== 'number' || meta.minutes < LIMITS.minMinutes || meta.minutes > LIMITS.maxMinutes) {
    errors.push(`minutes must be a number from ${LIMITS.minMinutes} to ${LIMITS.maxMinutes}`);
  }
  if (meta.summary && (meta.summary.length < 40 || meta.summary.length > 260)) {
    errors.push('summary should be one sentence of 40 to 260 characters');
  }
  if (meta.reviewed !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(meta.reviewed))) {
    errors.push('reviewed must be a date like 2026-11-27');
  }

  const myIndex = ctx.order.indexOf(id);
  if (myIndex === -1) errors.push(`"${id}" is not in src/course/curriculum.js`);
  for (const pre of meta.prerequisites ?? []) {
    const at = ctx.order.indexOf(pre);
    if (at === -1) errors.push(`prerequisite "${pre}" is not a chapter id`);
    else if (at >= myIndex) errors.push(`prerequisite "${pre}" does not come before this chapter`);
  }
  // Optional "Before this chapter" list: `- plain idea | chapter-id`, shown as a box at the top.
  for (const raw of meta.needs ?? []) {
    const [idea, ref] = String(raw).split('|').map((s) => s.trim());
    if (!idea || !ref) errors.push(`needs item must be "plain idea | chapter-id": ${raw}`);
    else if (ctx.order.indexOf(ref) === -1) errors.push(`needs item points at unknown chapter "${ref}"`);
    else if (ctx.order.indexOf(ref) >= myIndex) errors.push(`needs item "${idea}" points at "${ref}", which does not come before this chapter`);
  }

  const sources = (meta.sources ?? []).map(parseSource);
  if (sources.length < LIMITS.minSources) errors.push(`needs at least ${LIMITS.minSources} sources`);
  for (const s of sources) {
    if (!s.title || !/^https:\/\/\S+$/.test(s.url ?? '')) errors.push(`source must be "Title | https://url": ${JSON.stringify(s)}`);
  }
  if (new Set(sources.map((s) => s.url)).size !== sources.length) errors.push('duplicate source URLs');

  // ---- structure ----
  const { headings, figures, html } = renderMarkdown(body);
  const lessons = meta.format === 'lessons';
  if (meta.format !== undefined && !lessons) errors.push('format, when present, must be "lessons"');
  const words = countWords(body);
  let questions;
  if (lessons) {
    errors.push(...lessonProblems(body));
    if (words > 9000) errors.push(`${words} words in total is over 9000; split the chapter`);
    questions = (body.match(/<details>/g) ?? []).length;
  } else {
    let cursor = -1;
    for (const required of REQUIRED_HEADINGS) {
      const at = headings.findIndex((h, i) => i > cursor && h.text.toLowerCase().startsWith(required.toLowerCase()));
      if (at === -1) errors.push(`missing section "## ${required}" (or it is out of order)`);
      else cursor = at;
    }
    if (words < LIMITS.minWords) errors.push(`only ${words} words, needs at least ${LIMITS.minWords}`);
    if (words > LIMITS.maxWords) errors.push(`${words} words is over ${LIMITS.maxWords}; split the chapter or tighten it`);
    questions = (body.match(/<details>/g) ?? []).length;
    if (questions < LIMITS.minQuestions) errors.push(`needs at least ${LIMITS.minQuestions} check questions (<details><summary>)`);
  }
  const summaries = (body.match(/<summary>/g) ?? []).length;
  const allDetails = (body.match(/<details\b/g) ?? []).length;
  if (summaries !== allDetails) errors.push('every <details> needs exactly one <summary>');

  // ---- figures (the drawing worklist) ----
  if (figures.length === 0) errors.push('needs at least one ```figure block describing a drawing to make later');
  const seen = new Set();
  for (const f of figures) {
    if (!f.id || !/^[a-z0-9][a-z0-9-]*$/.test(f.id)) errors.push(`figure id must be kebab-case: ${JSON.stringify(f.id)}`);
    else if (seen.has(f.id)) errors.push(`duplicate figure id "${f.id}"`);
    seen.add(f.id);
    if (!FIGURE_KINDS.includes(f.kind)) errors.push(`figure "${f.id}": kind must be one of ${FIGURE_KINDS.join(', ')}`);
    if (!f.what || f.what.length < 30) errors.push(`figure "${f.id}": "what" must describe the drawing (30+ characters)`);
    if (!f.teaches || f.teaches.length < 20) errors.push(`figure "${f.id}": "teaches" must say what the learner gets from it`);
  }

  for (const k of unknownNumberKeys(body)) errors.push(`{{num:${k}}} is not in src/data/numbers.js`);

  // ---- hygiene ----
  const prose = stripCode(body);
  for (const [pattern, name] of FORBIDDEN) if (pattern.test(prose)) errors.push(`contains ${name}`);
  for (const tag of prose.match(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g) ?? []) {
    const name = tag.replace(/<\/?/, '').toLowerCase();
    if (!ALLOWED_HTML.has(name)) errors.push(`raw HTML <${name}> is not allowed`);
  }
  for (const m of prose.matchAll(/\]\((http:\/\/[^)]+)\)/g)) errors.push(`link must be https: ${m[1]}`);
  if (/^# /m.test(prose)) errors.push('do not use a "# " title heading; the page shows the front-matter title');

  // ---- soft checks ----
  if (!lessons && !/\bworked example\b/i.test(headings.map((h) => h.text).join(' | ')) && !/\bhow to read\b|\breading\b/i.test(headings.map((h) => h.text).join(' | '))) {
    warnings.push('no "Worked example" or "How to read ..." section');
  }
  if (!/\d/.test(prose)) warnings.push('contains no numbers at all; concrete examples help');

  const visible = lessons ? lessonStats(body).visible : undefined;
  return { id, errors, warnings, stats: { words, visible, questions, figures: figures.length, sources: sources.length, htmlLength: html.length } };
}
