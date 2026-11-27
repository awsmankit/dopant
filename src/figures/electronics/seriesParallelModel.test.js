import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveSeries, solveParallel, relation, SPOT_PARTS, SERIES_DEFAULT, PARALLEL_DEFAULT } from './seriesParallelModel.js';

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('series: one current everywhere, drops add up to the battery', () => {
  const s = solveSeries(SERIES_DEFAULT);
  close(s.current, 9 / 7900);
  for (const i of s.currents) close(i, s.current);
  close(s.drops[0], 9 * 1000 / 7900);
  close(s.drops[2], 9 * 4700 / 7900);
  close(s.sum, 9);
  assert.equal(s.rTotal, 7900);
  assert.equal((s.current * 1e3).toFixed(2), '1.14');
});

test('parallel: branch currents add up; total resistance is below the smallest', () => {
  const p = solveParallel(PARALLEL_DEFAULT);
  close(p.currents[0], 9e-3);
  close(p.currents[1], 9 / 2200);
  close(p.currents[2], 9 / 4700);
  close(p.total, 9e-3 + 9 / 2200 + 9 / 4700);
  assert.ok(p.rTotal < p.smallest);
  assert.equal(Math.round(p.rTotal), 600);
  assert.equal((p.total * 1e3).toFixed(1), '15.0');
});

test('spot it: relations come from the nodes', () => {
  assert.equal(relation(SPOT_PARTS, 'R1', 'R2').kind, 'series');
  assert.equal(relation(SPOT_PARTS, 'R3', 'R4').kind, 'parallel');
  const r23 = relation(SPOT_PARTS, 'R2', 'R3');
  assert.equal(r23.kind, 'neither');
  assert.equal(r23.reason, 'branch');
  assert.equal(relation(SPOT_PARTS, 'R1', 'R3').reason, 'apart');
  assert.equal(relation(SPOT_PARTS, 'R2', 'R1').kind, 'series');
});
