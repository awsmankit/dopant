import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, summary, THREE_CASES } from './validReadyModel.js';

test('chapter: three cases transfer at T3, then READY-first, then together', () => {
  const c = simulate(THREE_CASES.valid, THREE_CASES.ready);
  const t = c.filter((x) => x.transfer);
  assert.deepEqual(t.map((x) => x.edge), [3, 6, 9]);
  assert.deepEqual(t.map((x) => x.order), ['valid-first', 'ready-first', 'together']);
  assert.deepEqual(t.map((x) => x.item), [0, 1, 2]);
  assert.deepEqual(summary(c), { transfers: 3, waits: 1, violations: 0 });
});

test('data is held while VALID waits for READY', () => {
  const c = simulate([1, 1, 1, 1], [0, 0, 0, 1]);
  assert.deepEqual(c.map((x) => x.item), [0, 0, 0, 0]);
  assert.equal(summary(c).waits, 3);
  assert.equal(c[3].edge, 4);
});

test('back-to-back transfers advance one item per edge', () => {
  const c = simulate([1, 1, 1], [1, 1, 1]);
  assert.deepEqual(c.map((x) => x.item), [0, 1, 2]);
  assert.deepEqual(c.map((x) => x.order), ['together', 'back-to-back', 'back-to-back']);
});

test('dropping VALID before the transfer is a protocol violation', () => {
  const c = simulate([1, 0, 1], [0, 0, 1]);
  assert.equal(c[1].violation, 'VALID dropped before the transfer');
  assert.equal(summary(c).violations, 1);
});
