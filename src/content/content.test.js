import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { parseFrontmatter, parseSource } from './frontmatter.js';
import { renderMarkdown, countWords } from './markdown.js';
import { validateChapter } from './validate.js';
import { ALL_CHAPTERS, PARTS } from '../course/curriculum.js';

const dir = dirname(fileURLToPath(import.meta.url));
const order = ALL_CHAPTERS.map((c) => c.id);

test('curriculum: ids are unique kebab-case slugs and numbers follow order', () => {
  assert.equal(new Set(order).size, order.length);
  for (const c of ALL_CHAPTERS) assert.match(c.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, c.id);
  assert.deepEqual(ALL_CHAPTERS.map((c) => c.number), order.map((_, i) => i + 1));
  assert.ok(PARTS.every((p) => p.goal && p.chapters.length > 0));
});

test('front-matter parser: scalars, inline lists, block lists, numbers', () => {
  const { meta, body } = parseFrontmatter(
    '---\ntitle: A "quoted" title\nminutes: 25\nprerequisites: [a, b]\nempty: []\nsources:\n  - One | https://x.test/1\n  - Two | https://x.test/2\n---\n\n## Hi\n',
  );
  assert.equal(meta.title, 'A "quoted" title');
  assert.equal(meta.minutes, 25);
  assert.deepEqual(meta.prerequisites, ['a', 'b']);
  assert.deepEqual(meta.empty, []);
  assert.deepEqual(meta.sources, ['One | https://x.test/1', 'Two | https://x.test/2']);
  assert.equal(body, '## Hi\n');
});

test('front-matter parser rejects malformed input', () => {
  assert.throws(() => parseFrontmatter('no front matter'));
  assert.throws(() => parseFrontmatter('---\ntitle: x\n'));
  assert.throws(() => parseFrontmatter('---\nthis is not valid\n---\n'));
  assert.throws(() => parseFrontmatter('---\n  - orphan item\n---\n'));
});

test('parseSource splits title and url, even when the title contains a pipe', () => {
  assert.deepEqual(parseSource('NXP UM10204 | I2C-bus spec | https://x.test/a'), { title: 'NXP UM10204 | I2C-bus spec', url: 'https://x.test/a' });
});

test('markdown: headings get ids, tables are wrapped, external links open safely', () => {
  const { html, headings } = renderMarkdown('## Core ideas\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n[x](https://x.test)\n');
  assert.deepEqual(headings.map((h) => h.id), ['core-ideas']);
  assert.match(html, /<h2 id="core-ideas">/);
  assert.match(html, /<div class="table-wrap"><table>/);
  assert.match(html, /target="_blank" rel="noreferrer"/);
});

test('markdown: figure blocks become placeholders and are collected, with escaping', () => {
  const src = '```figure\nid: divider\nkind: schematic\nwhat: Two resistors <b>in series</b> from 12 V\n  with the midpoint labelled.\nteaches: The ratio sets the output.\n```\n';
  const { html, figures } = renderMarkdown(src);
  assert.equal(figures.length, 1);
  assert.equal(figures[0].id, 'divider');
  assert.equal(figures[0].what, 'Two resistors <b>in series</b> from 12 V with the midpoint labelled.');
  assert.match(html, /class="figure-todo"/);
  assert.doesNotMatch(html, /<b>in series<\/b>/);
  assert.match(html, /&lt;b&gt;in series&lt;\/b&gt;/);
});

test('markdown: code blocks are escaped', () => {
  const { html } = renderMarkdown('```verilog\nassign y = a < b;\n```\n');
  assert.match(html, /a &lt; b/);
});

test('countWords ignores code blocks and tags', () => {
  assert.equal(countWords('one two <details>three</details>\n```\nignored words here\n```\nfour'), 4);
});

// ---- the validator itself must catch what it claims to catch ----

const goodBody = () => {
  const sections = ['Why this matters', 'What you will be able to do', 'Core ideas', 'Common mistakes', 'Check yourself', 'Go deeper'];
  const filler = Array.from({ length: 260 }, (_, i) => `word${i}`).join(' ');
  return (
    sections.map((s) => `## ${s}\n\n${filler} 12 volts.\n`).join('\n') +
    '\n```figure\nid: fig-one\nkind: schematic\nwhat: A resistor connected between 5 V and ground.\nteaches: Current flows through the resistor.\n```\n' +
    '<details><summary>Q1?</summary>A1</details>\n\n<details><summary>Q2?</summary>A2</details>\n\n<details><summary>Q3?</summary>A3</details>\n'
  );
};
const goodFront = '---\ntitle: Test\nsummary: A test chapter used to check that the validator accepts good input.\nlevel: foundation\nminutes: 20\nprerequisites: [voltage-current-resistance]\nreviewed: 2026-11-27\nsources:\n  - A | https://a.test/1\n  - B | https://b.test/2\n---\n\n';
const ctx = { order };
const check = (front, body) => validateChapter('series-parallel-dividers', front + body, ctx);

test('validator accepts a well-formed chapter', () => {
  const r = check(goodFront, goodBody());
  assert.deepEqual(r.errors, []);
});

test('validator catches each class of problem', () => {
  const body = goodBody();
  const has = (r, text) => assert.ok(r.errors.some((e) => e.includes(text)), `expected an error containing "${text}", got ${JSON.stringify(r.errors)}`);
  has(check(goodFront.replace('level: foundation', 'level: wizard'), body), 'level must be');
  has(check(goodFront.replace('[voltage-current-resistance]', '[nonexistent]'), body), 'not a chapter id');
  has(check(goodFront.replace('[voltage-current-resistance]', '[reading-schematics]'), body), 'does not come before');
  has(check(goodFront.replace('  - B | https://b.test/2\n', ''), body), 'at least 2 sources');
  has(check(goodFront.replace('https://b.test/2', 'http://b.test/2'), body), 'Title | https://url');
  has(check(goodFront, body.replace('## Check yourself', '## Quiz')), 'missing section "## Check yourself"');
  has(check(goodFront, body.replace(/<details>[\s\S]*$/, '')), 'check questions');
  has(check(goodFront, body.replace(/```figure[\s\S]*?```/, '')), 'figure block');
  has(check(goodFront, body.replace('kind: schematic', 'kind: sketch')), 'kind must be');
  has(check(goodFront, body + '\nTODO write this\n'), 'TODO');
  has(check(goodFront, body + '\nA claim (unverified) here.\n'), '(unverified)');
  has(check(goodFront, body + '\n<div>raw</div>\n'), 'raw HTML <div>');
  has(check(goodFront, body + '\n[bad](http://insecure.test)\n'), 'must be https');
  has(check(goodFront, '## Why this matters\n\nshort.\n'), 'words');
  has(check(goodFront, body.replace('## Why this matters', '# Title\n\n## Why this matters')), '"# " title');
});

test('validator ignores code and inline code when scanning for forbidden text and raw HTML', () => {
  const body = goodBody() + '\n```verilog\n// TODO in code is fine\nwire <x> = 1;\n```\n\nUse `<div>` in prose code spans.\n';
  assert.deepEqual(check(goodFront, body).errors, []);
});

// ---- every real chapter file ----

const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
const allFigureIds = new Map();

for (const file of files) {
  const id = file.replace(/\.md$/, '');
  test(`chapter ${id} passes the quality gate`, () => {
    const raw = readFileSync(join(dir, file), 'utf8');
    const r = validateChapter(id, raw, ctx);
    assert.deepEqual(r.errors, [], `\n  ${r.errors.join('\n  ')}`);
    for (const f of renderMarkdown(parseFrontmatter(raw).body).figures) {
      const key = f.id;
      assert.ok(!allFigureIds.has(key) || allFigureIds.get(key) === id, `figure id "${key}" is also used in ${allFigureIds.get(key)}`);
      allFigureIds.set(key, id);
    }
  });
}

test('every content file belongs to a chapter in the curriculum', () => {
  for (const file of files) assert.ok(order.includes(file.replace(/\.md$/, '')), `${file} is not in the curriculum`);
});

if (process.env.STRICT_CONTENT) {
  test('every chapter in the curriculum has a text file', () => {
    const have = new Set(files.map((f) => f.replace(/\.md$/, '')));
    const missing = ALL_CHAPTERS.filter((c) => !c.planned).map((c) => c.id).filter((id) => id !== 'voltage-current-resistance' && !have.has(id));
    assert.deepEqual(missing, []);
  });
}

test('markdown: segments split the body at each figure and keep the order', () => {
  const src = 'Intro.\n\n```figure\nid: a\nkind: plot\nwhat: First figure description here long enough.\nteaches: Something.\n```\n\nMiddle.\n\n```figure\nid: b\nkind: 3d\nwhat: Second figure description here long enough.\nteaches: Something else.\n```\n';
  const { segments, html } = renderMarkdown(src);
  assert.deepEqual(segments.map((s) => s.type), ['html', 'figure', 'html', 'figure']);
  assert.deepEqual(segments.filter((s) => s.type === 'figure').map((s) => s.figure.id), ['a', 'b']);
  assert.match(html, /data-figure="a"[\s\S]*Middle[\s\S]*data-figure="b"/);
  assert.ok(!html.includes(String.fromCharCode(0)));
});

// ---- lessons format ----
import { lessonProblems, analyzeLessons } from './lessons.js';

const fig = (id) => `\`\`\`figure\nid: ${id}\nkind: interactive\nwhat: A drawing that shows the idea clearly enough.\nteaches: The idea of this lesson.\n\`\`\`\n`;
const lessonBody = (extra = {}) => [
  '## Why this matters', '', extra.why ?? 'Short reason.', '',
  '## What you will be able to do', '', '- One thing.', '',
  '## Lesson one', '', extra.l1 ?? 'A few words.', '', extra.fig1 ?? fig('f-one'), '',
  '<details class="more"><summary>More detail: the maths</summary>', '', 'Long hidden explanation words here.', '', '</details>', '',
  '## Lesson two', '', 'Words.', '', fig('f-two'), '',
  '## Lesson three', '', 'Words.', '', fig('f-three'), '',
  '## Common mistakes', '', '- One.', '',
  '## Check yourself', '',
  '<details><summary>Q1?</summary>', '', 'A1', '</details>', '',
  '<details><summary>Q2?</summary>', '', 'A2', '</details>', '',
  '<details><summary>Q3?</summary>', '', 'A3', '</details>', '',
  '## Go deeper', '', 'Read more.', '',
].join('\n');

test('lessons: a well-formed body has no problems, and fold text is not visible', () => {
  const body = lessonBody();
  const errs = lessonProblems(body).filter((e) => !e.includes('words in total'));
  assert.deepEqual(errs, []);
  const lesson = analyzeLessons(body).sections.find((s) => s.title === 'Lesson one');
  assert.ok(lesson.total > lesson.visible);
  assert.equal(lesson.folds, 1);
});

test('lessons: catches a lesson with no drawing, a long run, a figure in a fold, a bad fold label', () => {
  const long = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ');
  const has = (body, text) => assert.ok(lessonProblems(body).some((e) => e.includes(text)), `expected "${text}" in ${JSON.stringify(lessonProblems(body))}`);
  has(lessonBody({ fig1: '' }), 'has no figure');
  has(lessonBody({ l1: long }), 'words in a row without a drawing');
  has(lessonBody({ why: long }), '"Why this matters" shows');
  has(lessonBody().replace('More detail: the maths', 'The maths'), 'does not start with "More detail"');
  has(lessonBody().replace('Long hidden explanation words here.', fig('f-hidden')), 'puts a figure inside a fold');
  has(lessonBody().replace('## Check yourself', '## Quiz'), 'missing section "## Check yourself"');
});

test('markdown: segments carry the section (lesson) they belong to', () => {
  const src = '## First\n\nText.\n\n```figure\nid: a\nkind: plot\nwhat: A figure description long enough to pass.\nteaches: Something.\n```\n\nAfter.\n\n## Second\n\nMore.\n';
  const { segments } = renderMarkdown(src);
  assert.deepEqual(segments.map((s) => [s.type, s.section]), [['html', 'first'], ['figure', 'first'], ['html', 'first'], ['html', 'second']]);
});
