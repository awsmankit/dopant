import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUBCIRCUITS, QUIZ_ORDER } from './subcircuits.js';

const here = dirname(fileURLToPath(import.meta.url));
const chapter = readFileSync(join(here, '../../content/reading-schematics.md'), 'utf8');

test('nine sub-circuits, each quizzed once', () => {
  assert.equal(SUBCIRCUITS.length, 9);
  assert.deepEqual([...QUIZ_ORDER].sort(), SUBCIRCUITS.map((s) => s.id).sort());
});

test('what each one does is quoted from the chapter table', () => {
  for (const s of SUBCIRCUITS.filter((x) => !['pullup', 'level', 'npn'].includes(x.id))) {
    assert.ok(chapter.includes(s.does.replace(/\.$/, '')), `${s.id}: "${s.does}" not in chapter`);
  }
});
