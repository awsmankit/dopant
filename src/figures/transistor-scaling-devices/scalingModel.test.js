import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KAPPA, dennardAt, idealSwing, leakageRatio, drainCurrent, offCurrent, naturalLength, gateControl, DEVICES,
  ROADMAP, roadmapRow, pctChange, sramVsLogic, bitCellArea, MIB, MEASURED_CELLS,
} from './scalingModel.js';

const near = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('ideal Dennard scaling keeps power density at 1', () => {
  for (let n = 0; n <= 6; n++) near(dennardAt(n).powerDensity, 1, 1e-9);
  const g1 = dennardAt(1);
  assert.equal(g1.transistors, 2);
  near(g1.voltage, 0.7071);
  near(g1.clock, 1.4142);
});

test('voltage stuck from the start: ×1.41 per generation at a held clock, ×2 if the clock keeps rising', () => {
  const g5 = dennardAt(5, 0);
  near(g5.powerDensity, 5.657); // 1.41^5 = 5.7, the chapter's number
  near(g5.powerDensityFastClock, 32, 1e-6); // 2^5
  near(g5.usable, 0.1768);
  near(dennardAt(1, 0).powerDensity, KAPPA);
});

test('voltage stops after generation 1: hand-worked generation 3', () => {
  const g = dennardAt(3, 1);
  near(g.voltage, 1 / KAPPA);
  near(g.powerDensity, 2, 1e-9); // κ^2
  near(g.powerDensityFastClock, 4, 1e-9); // κ^4
  near(g.usable, 0.5, 1e-9);
});

test('subthreshold swing and leakage', () => {
  near(idealSwing(300) * 1000, 59.5, 0.05);
  near(idealSwing(358) * 1000, 71.0, 0.05);
  near(leakageRatio(0.1, idealSwing(300)), 48, 0.5); // the chapter's 48 times
  near(leakageRatio(0.1, 0.07), 26.8, 0.1); // 27 times
  near(leakageRatio(0.06, 0.065), 8.4, 0.05); // check question
});

test('drain current: 1 at threshold, tenfold per swing well below it', () => {
  near(drainCurrent(0.3, 0.3, 0.06), 1, 1e-12);
  const S = 0.0595;
  near(drainCurrent(0.0, 0.4, S) / drainCurrent(-S, 0.4, S), 10, 0.01);
  near(offCurrent(0.3, S) / offCurrent(0.4, S), leakageRatio(0.1, S), 0.5);
});

test('natural length: more gates, shorter λ', () => {
  near(naturalLength(1, 6, 1), Math.sqrt(18)); // 4.24 nm
  near(naturalLength(3, 6, 1), Math.sqrt(6)); // 2.45 nm
  near(naturalLength(4, 5, 1), Math.sqrt(3.75)); // 1.94 nm
  const [planar, fin, gaa] = DEVICES.map((d) => gateControl(16, d.gates, d.tsi));
  assert.equal(planar.state, 'lost'); // 16 / 4.24 = 3.8 λ
  assert.equal(fin.state, 'marginal'); // 16 / 2.45 = 6.5 λ
  assert.equal(gaa.state, 'marginal'); // 16 / 1.94 = 8.3 λ
  assert.equal(gateControl(25, 3, 6).state, 'good'); // 10.2 λ
  assert.equal(gateControl(25, 1, 6).state, 'marginal'); // 5.9 λ
});

test('IRDS 2022 table rows', () => {
  assert.deepEqual(ROADMAP.map((r) => r.year), [2021, 2022, 2025, 2028]);
  assert.equal(pctChange(roadmapRow(2021).g, roadmapRow(2028).g), -18); // 51 → 42 nm
  assert.equal(roadmapRow(2022).g, 48);
  for (const r of ROADMAP) assert.ok(Number(r.label) < r.lg && r.lg < r.g, `${r.year}: label < gate length < gate pitch`);
});

test('SRAM against logic along the roadmap', () => {
  const a = sramVsLogic(2022);
  near(a.total, 1, 1e-12);
  near(a.sramShare, 0.5, 1e-12);
  const b = sramVsLogic(2025);
  near(b.sramScale, 1.0163);
  near(b.total, 0.8782);
  near(b.sramShare, 0.5787);
  near(b.computePerArea, 1.351);
  const c = sramVsLogic(2028);
  near(c.total, 0.6038);
  near(c.sramShare, 0.5446);
  near(c.computePerArea, 1.818);
  near(c.sramPerArea, 1.5207);
});

test('bit-cell area of 64 MiB and the measured cells', () => {
  near(bitCellArea(64 * MIB, 0.021), 11.274); // 536,870,912 bits × 0.021 µm²
  near(MEASURED_CELLS[1].area / MEASURED_CELLS[0].area, 0.778);
  assert.equal(MEASURED_CELLS[2].area, MEASURED_CELLS[1].area);
});
