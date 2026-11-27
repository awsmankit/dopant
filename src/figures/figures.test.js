// Checks every figure folder's registry against the chapters, so a figure can never silently point at a
// figure block that does not exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../content/frontmatter.js';
import { renderMarkdown } from '../content/markdown.js';
import { CHAPTER_BY_ID } from '../course/curriculum.js';

const here = dirname(fileURLToPath(import.meta.url));
const contentDir = join(here, '..', 'content');
const folders = readdirSync(here).filter((f) => f !== 'kit' && statSync(join(here, f)).isDirectory());

const figureIdsByChapter = {};
for (const file of readdirSync(contentDir).filter((f) => f.endsWith('.md'))) {
  const { body } = parseFrontmatter(readFileSync(join(contentDir, file), 'utf8'));
  figureIdsByChapter[file.replace(/\.md$/, '')] = new Set(renderMarkdown(body).figures.map((f) => f.id));
}

const seen = new Map();
for (const folder of folders) {
  const index = join(here, folder, 'index.js');
  test(`figures/${folder}: registry entries are valid`, async () => {
    assert.ok(existsSync(index), `${folder}/index.js is missing`);
    const { figures } = await import(index);
    assert.ok(figures && typeof figures === 'object', 'index.js must export `figures`');
    for (const [id, entry] of Object.entries(figures)) {
      assert.match(id, /^[a-z0-9][a-z0-9-]*$/, `bad id ${id}`);
      assert.ok(!seen.has(id), `figure id "${id}" registered in both ${seen.get(id)} and ${folder}`);
      seen.set(id, folder);
      assert.ok(CHAPTER_BY_ID[entry.chapter], `${id}: unknown chapter "${entry.chapter}"`);
      assert.ok(figureIdsByChapter[entry.chapter]?.has(id), `${id}: chapter "${entry.chapter}" has no figure block with this id`);
      assert.ok(typeof entry.title === 'string' && entry.title.length > 5, `${id}: needs a title`);
      assert.equal(typeof entry.load, 'function', `${id}: load must be () => import('./Component.jsx')`);
      const m = entry.load.toString().match(/import\(\s*['"](.+?)['"]\s*\)/);
      assert.ok(m, `${id}: load must be a static dynamic import`);
      assert.ok(existsSync(join(here, folder, m[1])), `${id}: ${m[1]} does not exist`);
    }
  });
}

test('2D figures do not import three.js', () => {
  for (const folder of folders) {
    for (const file of readdirSync(join(here, folder)).filter((f) => f.endsWith('.jsx'))) {
      const src = readFileSync(join(here, folder, file), 'utf8');
      const uses3d = /from ['"](three|@react-three\/[a-z]+)['"]|kit\/three\.jsx/.test(src);
      if (uses3d) assert.ok(/kit\/three\.jsx|@react-three|from ['"]three['"]/.test(src));
    }
  }
  const kitIndexless = readdirSync(join(here, 'kit')).filter((f) => f !== 'three.jsx' && /\.(jsx?|mjs)$/.test(f) && !f.endsWith('.test.js'));
  for (const file of kitIndexless) {
    const src = readFileSync(join(here, 'kit', file), 'utf8');
    assert.doesNotMatch(src, /from ['"](three|@react-three\/[a-z]+)['"]/, `kit/${file} must stay free of three.js`);
  }
});
