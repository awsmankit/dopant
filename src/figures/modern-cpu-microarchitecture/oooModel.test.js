import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedule, timeline, rename, status } from './oooModel.js';

test("chapter's schedule table", () => {
  assert.deepEqual(schedule({ width: 1, outOfOrder: false }), [1, 5, 6, 10, 11, 12]);
  assert.deepEqual(schedule({ width: 1, outOfOrder: true }), [1, 5, 2, 6, 7, 3]);
  assert.deepEqual(schedule({ width: 2, outOfOrder: false }), [1, 5, 5, 9, 10, 10]);
  assert.deepEqual(schedule({ width: 2, outOfOrder: true }), [1, 5, 1, 5, 6, 2]);
});

test("chapter's last-result cycles: 13, 9, 12, 8 (the 8-cycle critical path)", () => {
  assert.equal(timeline({ width: 1, outOfOrder: false }).lastResult, 13);
  assert.equal(timeline({ width: 1, outOfOrder: true }).lastResult, 9);
  assert.equal(timeline({ width: 2, outOfOrder: false }).lastResult, 12);
  assert.equal(timeline({ width: 2, outOfOrder: true }).lastResult, 8);
});

test('retirement is in program order even though completion is not', () => {
  const t = timeline({ width: 2, outOfOrder: true });
  assert.deepEqual(t.complete, [4, 5, 4, 5, 8, 2]);
  for (let i = 1; i < 6; i++) assert.ok(t.retire[i] >= t.retire[i - 1]);
  assert.equal(t.retire[5], t.retire[4]); // the add finished in cycle 2 but waits for the mul
  assert.equal(status(t, 5, 3), 'done');
});

test('a cache miss on the first load delays its chain but not independent work', () => {
  const t = timeline({ width: 2, outOfOrder: true, misses: [0] });
  assert.deepEqual(t.issue, [1, 13, 1, 5, 14, 2]);
  assert.equal(t.complete[3], 5); // the other load's chain still finishes early
  assert.ok(t.retire[3] > 13); // ...but cannot retire past the stalled load
});

test('renaming points readers at the producer', () => {
  const r = rename();
  assert.deepEqual(r[1], { dest: 'p33', srcs: ['p32', 'p3'] });
  assert.deepEqual(r[4], { dest: 'p36', srcs: ['p33', 'p35'] });
});

import { REUSE_PROGRAM, dependences, renameNames, scheduleEdges } from './oooModel.js';

const key = (es) => es.map((e) => `${e.from}>${e.to}:${e.kind}`).sort();

test('renaming figure: false dependences found by hand', () => {
  assert.deepEqual(key(dependences(REUSE_PROGRAM, false)), ['0>1:RAW', '0>2:WAW', '1>2:WAR', '2>3:RAW']);
  assert.deepEqual(key(dependences(REUSE_PROGRAM, true)), ['0>1:RAW', '2>3:RAW']);
});

test('renaming figure: physical names', () => {
  assert.deepEqual(renameNames(REUSE_PROGRAM), [
    { dest: 'p32', srcs: ['x10'] },
    { dest: 'p33', srcs: ['p32', 'x3'] },
    { dest: 'p34', srcs: ['x11'] },
    { dest: 'p35', srcs: ['p34', 'x5'] },
  ]);
});

test('renaming figure: schedules worked by hand (2-wide, load 4, add 1)', () => {
  // without renaming: load 1 (done 4), add 5, second load waits for the add: 6 (done 9), add 10
  const before = scheduleEdges(REUSE_PROGRAM, dependences(REUSE_PROGRAM, false));
  assert.deepEqual(before.issue, [1, 5, 6, 10]);
  assert.equal(before.lastResult, 10);
  // with renaming: both loads in cycle 1, both adds in cycle 5
  const after = scheduleEdges(REUSE_PROGRAM, dependences(REUSE_PROGRAM, true));
  assert.deepEqual(after.issue, [1, 5, 1, 5]);
  assert.equal(after.lastResult, 5);
});
