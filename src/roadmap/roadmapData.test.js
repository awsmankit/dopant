// The roadmap is the course: every part, in order, with every chapter; every figure it offers must be
// one that ships (src/figures/architecture/ is held back from the published site).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CHAPTERS, CHAPTER_BY_ID, PARTS } from '../course/curriculum.js';
import { MAP_PARTS, PART_BY_ID, ROLES } from './roadmapData.js';

// The motion diagrams StageMotion.jsx knows (it is JSX, so read its MOTIONS table as text).
const here = dirname(fileURLToPath(import.meta.url));
const MOTIONS = Object.fromEntries(
  readFileSync(join(here, 'StageMotion.jsx'), 'utf8')
    .match(/const MOTIONS = \{([^}]*)\}/)[1]
    .split(',')
    .map((pair) => [pair.split(':')[0].trim(), true]),
);

const figuresDir = join(here, '..', 'figures');
const shippedFigureIds = new Set();
for (const folder of readdirSync(figuresDir)) {
  if (folder === 'kit' || folder === 'architecture' || !statSync(join(figuresDir, folder)).isDirectory()) continue;
  for (const file of readdirSync(join(figuresDir, folder)).filter((f) => /^(index|registry\w*)\.js$/.test(f))) {
    for (const m of readFileSync(join(figuresDir, folder, file), 'utf8').matchAll(/^\s+'([a-z0-9-]+)':\s*\{/gm)) {
      shippedFigureIds.add(m[1]);
    }
  }
}

test('the roadmap has exactly the course parts, in course order, numbered 1 to 8', () => {
  assert.deepEqual(MAP_PARTS.map((p) => p.id), PARTS.map((p) => p.id));
  assert.deepEqual(MAP_PARTS.map((p) => p.n), PARTS.map((_, i) => i + 1));
  assert.deepEqual(MAP_PARTS.flatMap((p) => p.chapterIds), ALL_CHAPTERS.map((c) => c.id));
});

test('every part points at real chapters and a shipped figure, and has what the page shows', () => {
  for (const part of MAP_PARTS) {
    for (const id of part.chapterIds) assert.ok(CHAPTER_BY_ID[id], `${part.id}: unknown chapter ${id}`);
    assert.ok(shippedFigureIds.has(part.figure.id), `${part.id}: figure ${part.figure.id} is not shipped`);
    assert.ok(part.hours > 0, `${part.id}: no hours`);
    assert.ok(part.canNow && part.project, `${part.id}: needs canNow and project in curriculum.js`);
    assert.ok(part.short && /^#[0-9a-f]{6}$/i.test(part.color), `${part.id}: needs a short name and a colour`);
    assert.ok(MOTIONS[part.motion], `${part.id}: unknown motion ${part.motion}`);
    assert.ok(part.real?.title && part.real.text, `${part.id}: needs a real-world example`);
    assert.ok(part.build.length >= 1 && part.kit.length >= 1, `${part.id}: needs things to build and a kit`);
    for (const r of part.resources) assert.ok(!r.url || r.url.startsWith('https://'), `${part.id}: ${r.name} url`);
  }
  assert.equal(new Set(MAP_PARTS.map((p) => p.color)).size, MAP_PARTS.length, 'each part has its own colour');
});

test('roles point at real parts, in course order', () => {
  const order = MAP_PARTS.map((p) => p.id);
  for (const role of ROLES) {
    for (const id of role.parts) assert.ok(PART_BY_ID[id], `${role.id}: unknown part ${id}`);
    const idx = role.parts.map((id) => order.indexOf(id));
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b), `${role.id}: parts out of order`);
  }
});
