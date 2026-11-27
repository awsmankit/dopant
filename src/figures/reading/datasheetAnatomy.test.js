import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, REGIONS, FIRST_READ, DETAILED_READ, QUESTIONS } from './datasheetAnatomy.js';

test('every region is on exactly one page and is explained', () => {
  const onPages = PAGES.flatMap((p) => p.regions);
  assert.equal(new Set(onPages).size, onPages.length);
  assert.deepEqual([...onPages].sort(), Object.keys(REGIONS).sort());
});

test('the two reading paths cover every region once', () => {
  const all = [...FIRST_READ, ...DETAILED_READ];
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), Object.keys(REGIONS).sort());
  assert.deepEqual(FIRST_READ, ['front', 'pins', 'absmax', 'recommended', 'electrical', 'app']);
});

test('quiz answers exist', () => {
  for (const q of QUESTIONS) assert.ok(REGIONS[q.a], q.a);
});
