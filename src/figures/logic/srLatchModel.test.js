import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runLatch, STEP, srMode } from './srLatchModel.js';
import { valueAt } from './circuitGeom.js';

test("chapter worked example: (S, R) = 00, 10, 00, 01, 00 from Q = 0 gives hold, set, hold, reset, hold", () => {
  const seq = [[0, 0], [1, 0], [0, 0], [0, 1], [0, 0]];
  const expectQ = [0, 1, 1, 0, 0];
  for (let k = 1; k <= seq.length; k++) {
    const r = runLatch(seq.slice(0, k).map(([s, rr]) => ({ s, r: rr })));
    assert.equal(r.q, expectQ[k - 1], `after step ${k}`);
    assert.equal(r.qn, 1 - expectQ[k - 1]);
    assert.equal(r.oscillating, false);
  }
  assert.deepEqual(seq.map(([s, r]) => srMode(s, r)), ['hold', 'set', 'hold', 'reset', 'hold']);
});

test('set settles in two unit delays: Q-bar falls first, then Q rises', () => {
  const r = runLatch([{ s: 0, r: 0 }, { s: 1, r: 0 }]);
  const t = STEP;
  assert.equal(valueAt(r.waves.QN, t + 1), 0);
  assert.equal(valueAt(r.waves.Q, t + 1), 0);
  assert.equal(valueAt(r.waves.Q, t + 2), 1);
});

test('11 gives Q = Q-bar = 0, and releasing both together oscillates with equal delays', () => {
  const both = runLatch([{ s: 1, r: 1 }]);
  assert.equal(both.q, 0);
  assert.equal(both.qn, 0);
  const rel = runLatch([{ s: 1, r: 1 }, { s: 0, r: 0 }]);
  assert.equal(rel.oscillating, true);
  // Q and Q-bar move together: 11, 00, 11, ...
  for (let k = 1; k < STEP; k++) assert.equal(valueAt(rel.waves.Q, STEP + k), valueAt(rel.waves.QN, STEP + k));
  // releasing one at a time is fine: R first leaves Q = 1
  const seqRel = runLatch([{ s: 1, r: 1 }, { s: 1, r: 0 }, { s: 0, r: 0 }]);
  assert.equal(seqRel.q, 1);
  assert.equal(seqRel.oscillating, false);
});
