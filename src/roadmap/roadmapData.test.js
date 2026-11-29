// Every chapter and figure the roadmap points at must exist, and every figure must be one that ships
// (src/figures/architecture/ is held back from the published site).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAPTER_BY_ID } from '../course/curriculum.js';
import { ALL_TRACKS, LAYERS, ROLES, STAGES, TRACK_BY_ID } from './roadmapData.js';

const figuresDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'figures');
const shippedFigureIds = new Set();
for (const folder of readdirSync(figuresDir)) {
  if (folder === 'kit' || folder === 'architecture' || !statSync(join(figuresDir, folder)).isDirectory()) continue;
  for (const file of readdirSync(join(figuresDir, folder)).filter((f) => /^(index|registry\w*)\.js$/.test(f))) {
    for (const m of readFileSync(join(figuresDir, folder, file), 'utf8').matchAll(/^\s+'([a-z0-9-]+)':\s*\{/gm)) {
      shippedFigureIds.add(m[1]);
    }
  }
}

test('every track points at real chapters and a shipped figure', () => {
  for (const track of ALL_TRACKS) {
    for (const id of track.chapters) assert.ok(CHAPTER_BY_ID[id], `${track.id}: unknown chapter ${id}`);
    assert.ok(shippedFigureIds.has(track.figure.id), `${track.id}: figure ${track.figure.id} is not shipped`);
    assert.ok(track.hours[0] > 0 && track.hours[1] >= track.hours[0], `${track.id}: bad hours`);
    assert.ok(track.build.length >= 2, `${track.id}: needs projects`);
  }
});

test('roles and layers point at real stages, in course order', () => {
  const order = ALL_TRACKS.map((t) => t.id);
  for (const role of ROLES) {
    for (const id of role.stages) assert.ok(TRACK_BY_ID[id], `${role.id}: unknown stage ${id}`);
    const idx = role.stages.map((id) => order.indexOf(id));
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b), `${role.id}: stages out of order`);
  }
  for (const layer of LAYERS) if (layer.stage) assert.ok(TRACK_BY_ID[layer.stage], `layer ${layer.id}`);
  assert.deepEqual(STAGES.map((s) => s.n), [0, 1, 2, 3, 4, 5, 6]);
});
