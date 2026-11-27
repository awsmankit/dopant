// Usage:
//   npm run check:content                 check every chapter file that exists
//   npm run check:content -- slug-a slug-b   check only these chapters
//   STRICT_CONTENT=1 npm run check:content   also fail on chapters that have no file yet
//
// Exit code 1 if any chapter has errors.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CHAPTERS } from '../src/course/curriculum.js';
import { validateChapter } from '../src/content/validate.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const order = ALL_CHAPTERS.map((c) => c.id);
const wanted = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));

let failed = 0;
const ids = wanted.length ? wanted : files;

for (const id of ids) {
  const file = join(dir, `${id}.md`);
  if (!existsSync(file)) {
    console.log(`MISSING ${id}`);
    failed++;
    continue;
  }
  const r = validateChapter(id, readFileSync(file, 'utf8'), { order });
  const s = r.stats;
  const head = r.errors.length ? 'FAIL' : 'ok  ';
  console.log(`${head} ${id}  ${s.words ?? '?'} words${s.visible !== undefined ? ` (${s.visible} visible)` : ''}, ${s.questions ?? '?'} questions, ${s.figures ?? '?'} figures, ${s.sources ?? '?'} sources`);
  for (const e of r.errors) console.log(`       error: ${e}`);
  for (const w of r.warnings) console.log(`       warn:  ${w}`);
  if (r.errors.length) failed++;
}

for (const id of files) if (!order.includes(id)) { console.log(`ORPHAN ${id}.md is not in the curriculum`); failed++; }

if (process.env.STRICT_CONTENT) {
  const missing = ALL_CHAPTERS.filter((c) => !c.planned).map((c) => c.id).filter((id) => !files.includes(id) && id !== 'voltage-current-resistance');
  for (const id of missing) { console.log(`MISSING ${id}`); failed++; }
}
console.log(`\n${ids.length} checked, ${failed} with problems`);
process.exit(failed ? 1 : 0);
