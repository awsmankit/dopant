// Structure analysis for chapters in the diagram-first "lessons" format (front matter `format: lessons`).
//
// A lessons chapter is:
//   ## Why this matters                 a few sentences
//   ## What you will be able to do      3 to 5 bullets
//   ## <lesson title>                   (three or more lessons) a few plain sentences + a figure,
//   ## <lesson title>                   with detail inside <details class="more"> folds
//   ## Common mistakes
//   ## Check yourself                   questions as <details><summary>…</summary>…</details>
//   ## Go deeper
//
// "Visible" words are the ones a reader sees without opening a fold: everything outside <details>,
// except fold summaries, which are counted because they are visible. Code is never counted.

const WORD = /[A-Za-z0-9]/;

function words(text) {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/`[^`]*`/g, ' x ')
    .split(/\s+/)
    .filter((w) => WORD.test(w)).length;
}

export const LESSON_LIMITS = {
  why: 100, // visible words in "Why this matters"
  outcomes: 90, // visible words in "What you will be able to do"
  run: 180, // visible words between two figures inside the lessons
  mistakes: 220,
  goDeeper: 220,
  totalVisible: 1900, // everything a reader sees before "Check yourself"
  minLessons: 3,
  minTotalWords: 600, // including folds, so detail is moved, not deleted
};

export function analyzeLessons(body) {
  const sections = [];
  let cur = null;
  const start = (title) => {
    cur = { title, visible: 0, total: 0, figures: 0, figuresInFolds: 0, questions: 0, folds: 0, runs: [], run: 0, badFoldSummaries: 0 };
    sections.push(cur);
  };
  start('(before first heading)');

  let inFence = false;
  let depth = 0;
  let pendingFoldSummary = false;
  let unbalanced = false;

  for (const line of body.split('\n')) {
    if (inFence) {
      if (/^```\s*$/.test(line)) inFence = false;
      continue;
    }
    if (/^```/.test(line)) {
      inFence = true;
      if (/^```figure\s*$/.test(line)) {
        if (depth > 0) cur.figuresInFolds++;
        else {
          cur.figures++;
          cur.runs.push(cur.run);
          cur.run = 0;
        }
      }
      continue;
    }
    if (depth === 0 && /^## /.test(line)) {
      cur.runs.push(cur.run);
      start(line.slice(3).trim());
      continue;
    }

    let text = line;
    for (const tag of line.match(/<details\b[^>]*>|<\/details>/g) ?? []) {
      if (tag.startsWith('</')) {
        depth--;
        if (depth < 0) unbalanced = true;
      } else {
        depth++;
        if (/class=["']more["']/.test(tag)) {
          cur.folds++;
          pendingFoldSummary = true;
        } else if (depth === 1) cur.questions++;
      }
    }
    const summary = line.match(/<summary>(.*?)<\/summary>/);
    if (summary) {
      if (pendingFoldSummary && !/^More detail/i.test(summary[1].trim())) cur.badFoldSummaries++;
      if (pendingFoldSummary) {
        const n = words(summary[1]);
        cur.visible += n;
        cur.run += n;
      }
      pendingFoldSummary = false;
      text = line.replace(/<summary>.*?<\/summary>/, ' ');
    }
    const n = words(text.replace(/^#{1,6}\s+/, ''));
    cur.total += n;
    if (depth === 0 && !/<\/details>/.test(line)) {
      cur.visible += n;
      cur.run += n;
    }
  }
  cur.runs.push(cur.run);
  return { sections, unbalanced: unbalanced || depth !== 0 };
}

const norm = (s) => s.toLowerCase();

/** Returns a list of problems for a lessons-format chapter body. */
export function lessonProblems(body) {
  const errors = [];
  const { sections, unbalanced } = analyzeLessons(body);
  if (unbalanced) errors.push('<details> and </details> are not balanced');
  const find = (name) => sections.findIndex((s) => norm(s.title).startsWith(norm(name)));
  const idx = {
    why: find('Why this matters'),
    outcomes: find('What you will be able to do'),
    mistakes: find('Common mistakes'),
    check: find('Check yourself'),
    deeper: find('Go deeper'),
  };
  for (const [k, name] of Object.entries({ why: 'Why this matters', outcomes: 'What you will be able to do', mistakes: 'Common mistakes', check: 'Check yourself', deeper: 'Go deeper' })) {
    if (idx[k] === -1) errors.push(`missing section "## ${name}"`);
  }
  if (Object.values(idx).some((i) => i === -1)) return errors;
  if (!(idx.why < idx.outcomes && idx.outcomes < idx.mistakes && idx.mistakes < idx.check && idx.check < idx.deeper)) {
    errors.push('sections must be in order: Why this matters, What you will be able to do, lessons, Common mistakes, Check yourself, Go deeper');
  }

  const L = LESSON_LIMITS;
  const limit = (i, max, name) => {
    if (sections[i].visible > max) errors.push(`"${name}" shows ${sections[i].visible} words; keep it under ${max} (move detail into a "More detail" fold)`);
  };
  limit(idx.why, L.why, 'Why this matters');
  limit(idx.outcomes, L.outcomes, 'What you will be able to do');
  limit(idx.mistakes, L.mistakes, 'Common mistakes');
  limit(idx.deeper, L.goDeeper, 'Go deeper');

  const lessons = sections.slice(idx.outcomes + 1, idx.mistakes);
  if (lessons.length < L.minLessons) errors.push(`needs at least ${L.minLessons} lessons (## sections between the outcomes and Common mistakes)`);
  for (const s of lessons) {
    if (s.figures === 0) errors.push(`lesson "${s.title}" has no figure; every lesson is built around a drawing`);
    const longest = Math.max(...s.runs);
    if (longest > L.run) errors.push(`lesson "${s.title}" has ${longest} words in a row without a drawing; keep runs under ${L.run}`);
  }
  for (const s of sections) {
    if (s.figuresInFolds) errors.push(`section "${s.title}" puts a figure inside a fold; figures must be visible`);
    if (s.badFoldSummaries) errors.push(`section "${s.title}" has a fold whose summary does not start with "More detail"`);
  }
  if (sections[idx.check].questions < 3) errors.push('"Check yourself" needs at least 3 questions');

  const visibleBeforeCheck = sections.slice(0, idx.check).reduce((n, s) => n + s.visible, 0);
  if (visibleBeforeCheck > L.totalVisible) errors.push(`${visibleBeforeCheck} visible words before "Check yourself"; keep it under ${L.totalVisible}`);
  const total = sections.reduce((n, s) => n + s.total, 0);
  if (total < L.minTotalWords) errors.push(`only ${total} words in total; detail should move into folds, not be deleted`);

  return errors;
}

export function lessonStats(body) {
  const { sections } = analyzeLessons(body);
  const check = sections.findIndex((s) => norm(s.title).startsWith('check yourself'));
  const visible = sections.slice(0, check === -1 ? sections.length : check).reduce((n, s) => n + s.visible, 0);
  return { visible, total: sections.reduce((n, s) => n + s.total, 0) };
}
