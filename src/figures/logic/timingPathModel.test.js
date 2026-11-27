import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, setupCheck, holdCheck, bestSplit } from './timingPathModel.js';

test('the E to F path matches the chapter and its timing report', () => {
  const s = setupCheck(DEFAULTS);
  assert.equal(s.logic, 1.0);
  assert.equal(s.arrival, 1.35);
  assert.equal(s.required, 1.45);
  assert.equal(s.slack, 0.1);
  assert.equal(s.minPeriod, 1.5);
  assert.equal(Math.round(s.fmaxMHz), 667);
});

test('the three-gate A to B example: 1.25 ns, 800 MHz', () => {
  const s = setupCheck({ ...DEFAULTS, gates: [0.2, 0.25, 0.3] });
  assert.equal(s.minPeriod, 1.25);
  assert.equal(Math.round(s.fmaxMHz), 800);
  assert.equal(s.slack, 0.35);
});

test('hold example: +0.16 ns at 0.10 ns skew, -0.14 ns at 0.40 ns', () => {
  assert.equal(holdCheck({ ...DEFAULTS, skew: 0.1 }).slack, 0.16);
  assert.equal(holdCheck({ ...DEFAULTS, skew: 0.4 }).slack, -0.14);
  // hold does not depend on the clock period
  assert.equal(holdCheck({ ...DEFAULTS, skew: 0.4, period: 10 }).slack, -0.14);
});

test('skew trades setup slack against hold slack one for one', () => {
  const a = { ...DEFAULTS, skew: 0 };
  const b = { ...DEFAULTS, skew: 0.2 };
  assert.ok(Math.abs(setupCheck(b).slack - setupCheck(a).slack - 0.2) < 1e-9);
  assert.ok(Math.abs(holdCheck(b).slack - holdCheck(a).slack + 0.2) < 1e-9);
});

test('a pipeline register halves the logic but the overhead stays', () => {
  const s = bestSplit(DEFAULTS);
  // after gate 2: 0.40 ns and 0.60 ns of logic, each plus 0.50 ns of overhead
  assert.equal(s.k, 2);
  assert.equal(s.stages[0].minPeriod, 0.9);
  assert.equal(s.stages[1].minPeriod, 1.1);
  assert.equal(s.minPeriod, 1.1);
  assert.equal(Math.round(s.fmaxMHz), 909);
});
