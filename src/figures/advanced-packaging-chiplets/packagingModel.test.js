import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  reticleArea,
  densityPerMm2,
  styleDensity,
  shorelineBothWays,
  shorelineEachWay,
  unitGBpsEachWay,
  link,
  unitsFor,
  NEED_EACH_WAY,
  poissonYield,
  packageYield,
  mismatchUm,
  timDropK,
  supplyDrop,
} from './packagingModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('reticle field 26 mm x 33 mm is 858 mm²', () => {
  assert.equal(reticleArea(), 858);
});

test('connection density is 1 / p²', () => {
  assert.equal(Math.round(densityPerMm2(55)), 331);
  assert.equal(densityPerMm2(25), 1600);
  assert.equal(densityPerMm2(10), 10000);
  assert.deepEqual(styleDensity('stack').map(Math.round), [10000, 1000000]);
});

// The UCIe 1.0 key-metric figures (GB/s per mm of shoreline) come out only when both directions count.
test('UCIe shoreline density reproduces the spec, counting both directions', () => {
  assert.equal(Math.round(shorelineBothWays('advanced', 32)), 1317);
  assert.equal(Math.round(shorelineBothWays('advanced', 16)), 658); // the CPMT paper's 16 GT/s figure
  assert.equal(Math.round(shorelineBothWays('advanced', 4)), 165);
  assert.equal(Math.round(shorelineBothWays('standard', 32)), 224);
  assert.equal(Math.round(shorelineBothWays('standard', 4)), 28);
  assert.equal(Math.round(shorelineEachWay('advanced', 32)), 658);
  // "At the same data rate, the advanced module delivers sixfold bandwidth density of the standard module."
  near(shorelineBothWays('advanced', 32) / shorelineBothWays('standard', 32), 5.88, 0.01);
});

test('one advanced module at 32 GT/s carries 256 GB/s each way; a standard module 64', () => {
  assert.equal(unitGBpsEachWay('advanced', 32), 256);
  assert.equal(unitGBpsEachWay('standard', 32) / 2, 64); // one of the two stacked 16-lane modules
});

test('worked example: 2 TB/s each way between two chiplets', () => {
  const a = unitsFor('advanced', 32, NEED_EACH_WAY);
  assert.equal(a, 8);
  const la = link('advanced', 32, a);
  near(la.edgeMm, 3.11, 0.005);
  assert.equal(la.eachWay, 2048);
  near(la.powerW, 8.19, 0.01); // both directions at 0.25 pJ/bit; 4.1 W each way
  const s = unitsFor('standard', 32, NEED_EACH_WAY);
  assert.equal(s, 16); // 16 stacked pairs = 32 modules of 16 lanes
  const ls = link('standard', 32, s);
  near(ls.edgeMm, 18.29, 0.005);
  near(ls.powerW, 16.38, 0.01);
});

test('package yield multiplies across every die', () => {
  near(packageYield({ n: 10, sorted: true, testConf: 0.99, attach: 0.995 }), 0.860, 0.001);
  near(packageYield({ n: 10, sorted: true, testConf: 0.999, attach: 0.995 }), 0.942, 0.001);
  near(packageYield({ n: 6, sorted: true, testConf: 0.995, attach: 0.998 }), 0.959, 0.001);
  const y = poissonYield(213.7, 0.1);
  near(y, 0.808, 0.001);
  near(packageYield({ n: 4, sorted: false, dieYield: y, attach: 0.995 }), 0.417, 0.001);
  near(packageYield({ n: 4, sorted: true, testConf: 0.99, attach: 0.995 }), 0.941, 0.001);
});

test('CTE mismatch: 17 ppm/K over 20 mm', () => {
  near(mismatchUm(20, 3, 100, 20), 34, 1e-9);
  near(mismatchUm(20, 3, 200, 20), 68, 1e-9);
  near(mismatchUm(18, 3, 150, 12), 27, 1e-9);
});

test('TIM drop for 700 W over 814 mm²', () => {
  assert.equal(Math.round(timDropK(700, 814, 100, 3)), 29);
  assert.equal(Math.round(timDropK(700, 814, 50, 3)), 14);
  assert.equal(Math.round(timDropK(700, 814, 25, 3)), 7);
  assert.equal(Math.round(timDropK(700, 814, 50, 1)), 43);
});

test('supply current and IR drop', () => {
  const a = supplyDrop(700, 0.8, 0.1);
  assert.equal(a.amps, 875);
  near(a.dropV, 0.0875, 1e-12);
  const b = supplyDrop(700, 0.75, 0.05);
  assert.equal(Math.round(b.amps), 933);
  near(b.dropV, 0.0467, 0.0001);
});
