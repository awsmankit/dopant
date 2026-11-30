import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceTwoBit, traceOneBit, misses, loopPattern, repeat, DEFAULT_TRACE, nextTwoBit } from './branchModel.js';

test('two-bit counter saturates at both ends', () => {
  assert.equal(nextTwoBit(3, true), 3);
  assert.equal(nextTwoBit(0, false), 0);
  assert.equal(nextTwoBit(1, true), 2);
  assert.equal(nextTwoBit(2, false), 1);
});

test('chapter: 10-iteration loop repeated 100 times (1000 branches)', () => {
  const run = repeat(loopPattern(10), 100);
  assert.equal(run.length, 1000);
  // one-bit: the exit and the next first iteration both miss, twice per loop
  assert.equal(misses(traceOneBit(run, false)), 200);
  // two-bit: one miss per loop exit
  assert.equal(misses(traceTwoBit(run, 2)), 100);
  assert.equal(misses(traceTwoBit(run, 3)), 100);
});

test('chapter: alternating pattern costs a two-bit counter 500 of 1000', () => {
  const alt = Array.from({ length: 1000 }, (_, i) => i % 2 === 0);
  assert.equal(misses(traceTwoBit(alt, 2)), 500);
  assert.equal(misses(traceTwoBit(alt, 0)), 500);
});

test('figure trace: a single miss at the loop exit', () => {
  const rows = traceTwoBit(DEFAULT_TRACE, 3);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows.map((r) => r.hit).map((h, i) => (h ? null : i)).filter((i) => i !== null), [9]);
  assert.deepEqual(rows.map((r) => r.state), [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 3]);
  // the one-bit predictor misses twice in the same window
  assert.equal(misses(traceOneBit(DEFAULT_TRACE, true)), 2);
});

import { historyMisses, mispredictCpi, accuracy } from './branchModel.js';

test('chapter fold: history-based predictor (counters start weakly not taken)', () => {
  const alt = Array.from({ length: 1000 }, (_, i) => i % 2 === 0);
  const loop = repeat(loopPattern(10), 100);
  assert.equal(historyMisses(alt, 2), 2); // warm-up only
  assert.equal(historyMisses(loop, 2), 104); // 2 bits cannot see a 10-long pattern
  assert.equal(historyMisses(loop, 10), 18); // 10 bits can; 18 is the warm-up
  // zero history bits is a single two-bit counter: one miss per loop exit
  assert.equal(historyMisses(loop, 0), 101);
});

test('accuracy of the default figure trace: 11 of 12', () => {
  assert.equal(accuracy(traceTwoBit(DEFAULT_TRACE, 3)), 11 / 12);
});

test('misprediction cost, worked by hand', () => {
  // 0.2 x 0.05 x 15 = 0.15; 1/6 + 0.15 = 0.3167; IPC = 3.16
  const r = mispredictCpi(0.05);
  assert.ok(Math.abs(r.flush - 0.15) < 1e-12);
  assert.ok(Math.abs(r.cpi - 0.31667) < 1e-4);
  assert.ok(Math.abs(r.ipc - 3.158) < 1e-3);
  assert.ok(Math.abs(mispredictCpi(0.02).flush - 0.06) < 1e-12);
  assert.ok(Math.abs(mispredictCpi(0.1).flush - 0.3) < 1e-12);
  assert.equal(mispredictCpi(0).ipc, 6);
  // check-yourself question: 25 % branches, 4 % misses, 12 cycles, ideal CPI 0.25 (4-wide)
  const q = mispredictCpi(0.04, { width: 4, branchShare: 0.25, penalty: 12 });
  assert.ok(Math.abs(q.cpi - 0.37) < 1e-12);
  const q2 = mispredictCpi(0.02, { width: 4, branchShare: 0.25, penalty: 12 });
  assert.ok(Math.abs(q2.cpi - 0.31) < 1e-12);
});

test('check-yourself: 7 taken then 1 not taken, from 3: one miss per period', () => {
  const run = repeat(loopPattern(8), 10);
  assert.equal(misses(traceTwoBit(run, 3)), 10);
  assert.equal(misses(traceOneBit(run, true)), 19); // two per period after the first
});
