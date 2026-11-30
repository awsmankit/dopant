import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockPeriod, pipelinedTime, singleCycleTime, speedup, finishedBy, cpiBreakdown, CPI_DEFAULTS, depthPoint, bestDepth, STAGES } from './perfModel.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('clock period: slowest stage 200 ps + 40 clock-to-Q + 50 setup = 290 ps', () => {
  assert.deepEqual(STAGES.map((s) => s.ps), [200, 100, 170, 200, 25]);
  assert.equal(clockPeriod(), 290);
  // average stage delay (200 + 100 + 170 + 200 + 25) / 5 = 139 ps
  near(STAGES.reduce((a, s) => a + s.ps, 0) / 5, 139);
  near(840 / 290, 2.8966, 1e-4);
});

test('latency gets worse: 5 × 290 = 1,450 ps against 840 ps', () => {
  assert.equal(pipelinedTime(1), 1450);
  assert.equal(singleCycleTime(1), 840);
  near(1450 / 840, 1.726, 1e-3);
});

test('throughput: 10 instructions take 14 cycles = 4,060 ps; speedups 2.07 and 2.89', () => {
  assert.equal(pipelinedTime(10), 4060);
  assert.equal(singleCycleTime(10), 8400);
  near(speedup(10), 2.069, 1e-3);
  near(speedup(1000), 2.885, 1e-3);
  assert.equal(pipelinedTime(6), 2900);
});

test('finished-by counts on the shared time axis', () => {
  assert.deepEqual(finishedBy(0, 6), { single: 0, pipe: 0 });
  assert.deepEqual(finishedBy(840, 6), { single: 1, pipe: 0 });
  assert.deepEqual(finishedBy(1449, 6), { single: 1, pipe: 0 });
  assert.deepEqual(finishedBy(1450, 6), { single: 1, pipe: 1 });
  assert.deepEqual(finishedBy(1740, 6), { single: 2, pipe: 2 });
  assert.deepEqual(finishedBy(2900, 6), { single: 3, pipe: 6 });
  assert.deepEqual(finishedBy(5040, 6), { single: 6, pipe: 6 });
});

test('CPI example: 1 + 0.08 + 0.24 = 1.32, 383 ps per instruction, speedup 2.19', () => {
  const r = cpiBreakdown(CPI_DEFAULTS);
  near(r.loadTerm, 0.08);
  near(r.branchTerm, 0.24);
  near(r.cpi, 1.32);
  near(r.timePerInst, 382.8);
  near(r.speedup, 2.194, 1e-3);
  const stall = cpiBreakdown({ ...CPI_DEFAULTS, policy: 'stall' });
  near(stall.branchTerm, 0.4);
  near(stall.cpi, 1.48);
});

test('check yourself 4: 25 % loads (half used at once), 15 % branches (half taken) gives CPI 1.275, 370 ps', () => {
  const r = cpiBreakdown({ loadUse: 0.5, taken: 0.5, policy: 'predict' }, { loads: 0.25, branches: 0.15 });
  near(r.cpi, 1.275);
  near(r.timePerInst, 369.75);
});

test('depth model reproduces the chapter table', () => {
  const rows = [1, 5, 10, 20].map((n) => depthPoint(n));
  assert.deepEqual(rows.map((p) => [p.n, Math.round(p.tc), p.penalty, Number(p.cpi.toFixed(2)), Math.round(p.timePerInst)]), [
    [1, 790, 0, 1, 790],
    [5, 230, 2, 1.24, 285],
    [10, 160, 5, 1.6, 256],
    [20, 125, 11, 2.32, 290],
  ]);
  const best = bestDepth();
  assert.equal(best.n, 9);
  assert.equal(Math.round(best.timePerInst), 248);
});
