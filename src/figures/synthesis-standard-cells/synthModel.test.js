import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CELLS,
  SITE,
  MET1_PITCH,
  TABLES,
  cellArea,
  cellWidth,
  compareSizes,
  lookup,
  paretoRuns,
  pickRun,
  placeRow,
  sdcBudget,
  SDC_DEFAULT,
  twoStage,
  RUNS,
  FLOP_AREA,
} from './synthModel.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('every cell is a whole number of sites, and LEF width × height equals the Liberty area', () => {
  for (const [name, c] of Object.entries(CELLS)) near(cellArea(name), c.area, 1e-9);
  near(cellWidth('inv_1'), 1.38, 1e-12);
  near(cellWidth('dfxtp_1'), 7.36, 1e-12);
  near(SITE.h / MET1_PITCH, 8, 1e-12); // 2.72 µm is 8 met1 pitches
});

test('placing a row adds widths in sites', () => {
  const r = placeRow(['a21oi_1', 'dfxtp_1', 'inv_1'], 30);
  assert.deepEqual(r.placed.map((p) => p.site), [0, 4, 20]);
  assert.equal(r.used, 23);
  assert.equal(r.fits, true);
  near(r.area, 5.0048 + 20.0192 + 3.7536, 1e-9);
  assert.equal(placeRow(['dfxtp_1', 'dfxtp_1'], 30).fits, false);
});

test('bilinear lookup reproduces the worked example (0.08 ns, 0.008906 pF)', () => {
  // hand calculation in the chapter: 0.086840 and 0.117364 along load, then 0.098667 along slew
  near(lookup(TABLES.inv_1_rise, 0.08, 3 * 0.002302 + 0.002), 0.098667, 2e-6);
  // second stage, falling, at the first stage's output slew 0.084837 ns: 0.070789 ns
  near(lookup(TABLES.inv_1_fall, 0.084837, 0.008906), 0.070789, 2e-6);
  // on a grid point the table value comes back exactly
  near(lookup(TABLES.inv_1_rise, 0.0531329, 0.00952062), 0.0903158, 1e-12);
});

test('two-stage delay, inv_1 driving inv_1 with fan-out 1 (hand-worked)', () => {
  // stage 1: inv_1 fall at slew 0.0531329 (row 3), load 0.002302 between 0.00133517 and 0.00356533
  const wl = (0.002302 - 0.00133517) / (0.00356533 - 0.00133517);
  const d1 = 0.0306806 + wl * (0.0410519 - 0.0306806);
  const r = twoStage(1, 1);
  near(r.d1, d1, 1e-9);
  near(r.d1, 0.035177, 1e-6);
  near(r.total, 0.0710, 1e-4);
});

test('the fastest size depends on the load', () => {
  assert.equal(compareSizes(1).best, 1); // 71.0 ps against 75.8 and 98.0
  assert.equal(compareSizes(4).best, 2); // 98.2 ps
  assert.equal(compareSizes(16).best, 4); // 163.1 ps against 185.2 and 267.2
  near(compareSizes(16).rows[2].total, 0.1631, 1e-4);
  // a bigger cell always loads the stage before it more
  const c = compareSizes(8).rows;
  assert.ok(c[0].d1 < c[1].d1 && c[1].d1 < c[2].d1);
});

test('SDC budget: 5.0 − 1.0 − 0.25 − 0.05 = 3.70 ns', () => {
  const b = sdcBudget(SDC_DEFAULT);
  near(b.inPath, 3.7, 1e-12);
  near(b.outPath, 5.0 - 0.307 - 1.5 - 0.25, 1e-12); // 2.943 ns
  near(b.freqMHz, 200, 1e-12);
});

test('picking the smallest netlist that fits a logic budget', () => {
  assert.equal(pickRun(3200).target, null); // the area-only run, 807.0 µm²
  assert.equal(pickRun(2400).target, 2400); // 2393 ps, 975.9 µm²
  assert.equal(pickRun(2000).target, 1800); // 1960 ps, 1103.6 µm²
  assert.equal(pickRun(1900), null); // nothing is that fast
  near(FLOP_AREA, 240.2304, 1e-9);
  for (const r of RUNS) assert.ok(r.area > FLOP_AREA);
  assert.deepEqual(paretoRuns().map((r) => r.target), [null, 2800, 2600, 2400, 2200, 2100, 1800, 1700]);
});
