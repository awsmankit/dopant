import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poisson, murphy, seeds, negativeBinomial, diesPerWafer, goodDiesPerWafer, relativeCost, siliconPerGoodDie, compareSplit, chipletCase } from './yieldModel.js';
import { binMap, defectCount, dieGrid, UNITS, WAFER_R } from './waferMapModel.js';
import { FIELD, MASK, HIGH_NA_FIELD, area, exposures, dieWithFieldAspect, fieldShare, GH100_MM2 } from './reticleModel.js';

const r3 = (x) => Number(x.toFixed(3));

// The table in "Design for test, yield and binning" (D0 = 0.1 per cm²).
test('yield models match the chapter table', () => {
  const rows = [
    [100, 0.905, 0.906, 0.906, 0.909],
    [200, 0.819, 0.821, 0.822, 0.833],
    [400, 0.670, 0.679, 0.681, 0.714],
    [814, 0.443, 0.468, 0.470, 0.551],
  ];
  for (const [a, p, m, nb, s] of rows) {
    assert.equal(r3(poisson(a, 0.1)), p, `Poisson ${a}`);
    assert.equal(r3(murphy(a, 0.1)), m, `Murphy ${a}`);
    assert.equal(r3(negativeBinomial(a, 0.1, 5)), nb, `NB ${a}`);
    assert.equal(r3(seeds(a, 0.1)), s, `Seeds ${a}`);
  }
  // Check-yourself question 1: 300 mm² at 0.2 per cm².
  assert.equal(r3(poisson(300, 0.2)), 0.549);
  assert.equal(r3(murphy(300, 0.2)), 0.565);
});

test('dies per wafer, good dies and relative cost match the chapter', () => {
  assert.deepEqual([100, 200, 400, 814].map((a) => Math.round(diesPerWafer(a))), [640, 306, 143, 63]);
  assert.equal(diesPerWafer(814).toFixed(1), '63.5');
  assert.deepEqual([100, 200, 400].map((a) => Math.round(goodDiesPerWafer(a, 0.1))), [579, 251, 96]);
  assert.equal(goodDiesPerWafer(814, 0.1).toFixed(1), '28.1');
  assert.deepEqual([200, 400, 814].map((a) => relativeCost(a, 0.1).toFixed(1)), ['2.3', '6.0', '20.6']);
  assert.equal(relativeCost(100, 0.1), 1);
  assert.equal(Math.round(siliconPerGoodDie(814, 0.1)), 1837);
});

test('chiplet split reproduces the worked example', () => {
  const base = { totalMm2: 814, d0: 0.1, n: 4 };
  assert.equal(Math.round(compareSplit({ ...base, overhead: 0 }).split.perGoodSet), 998);
  const five = compareSplit({ ...base, overhead: 0.05 });
  assert.equal(Math.round(five.mono.perGoodSet), 1837);
  assert.equal(Math.round(five.split.perGoodSet), 1058);
  assert.equal(five.split.dieArea.toFixed(1), '213.7');
  assert.equal(five.split.dieYield.toFixed(3), '0.808');
  assert.equal(Math.round(compareSplit({ ...base, overhead: 0.1 }).split.perGoodSet), 1120);
  // Package yield from the known-good-die section: 10 dies, 99 % test confidence, 99.5 % attach.
  assert.equal(chipletCase({ totalMm2: 1000, d0: 0.1, n: 10, testConf: 0.99, attachYield: 0.995 }).packageYield.toFixed(2), '0.86');
  assert.equal(chipletCase({ totalMm2: 1000, d0: 0.1, n: 10, testConf: 0.999, attachYield: 0.995 }).packageYield.toFixed(3), '0.942');
  // One die: no interface overhead, one test and one attach.
  const mono = chipletCase({ totalMm2: 814, d0: 0.1, n: 1, overhead: 0.1, testConf: 0.99, attachYield: 0.995 });
  assert.equal(mono.dieArea, 814);
  assert.equal(mono.packageYield, 0.99 * 0.995);
});

test('simulated wafer map behaves like the Poisson model', () => {
  assert.equal(defectCount(0.1), 71);
  const m = binMap(814, 0.1);
  assert.ok(m.total > 55 && m.total < 75, `about 60 dies of 814 mm², got ${m.total}`);
  assert.ok(Math.abs(m.randomFreeFraction - m.poissonYield) < 0.03);
  assert.equal(m.counts.bin1 + m.counts.bin2 + m.counts.bin3 + m.counts.fail, m.total);
  for (const d of m.dies) {
    assert.ok(Math.hypot(Math.max(Math.abs(d.x0), Math.abs(d.x0 + d.s)), Math.max(Math.abs(d.y0), Math.abs(d.y0 + d.s))) <= WAFER_R + 1e-9);
    assert.ok(d.badUnits.length <= UNITS);
  }
  // Bigger dies always lose a larger share to the same defects.
  assert.ok(binMap(100, 0.1).yield > binMap(400, 0.1).yield);
  assert.ok(binMap(400, 0.1).yield > binMap(814, 0.1).yield);
  // Deterministic.
  assert.deepEqual(binMap(814, 0.1).counts, m.counts);
  assert.ok(dieGrid(100).length > 600);
});

test('reticle numbers match the lithography chapter', () => {
  assert.equal(area(FIELD), 858);
  assert.deepEqual(MASK, { w: 104, h: 132 });
  assert.equal(area(HIGH_NA_FIELD), 429);
  assert.equal(Math.round(fieldShare(dieWithFieldAspect(GH100_MM2)) * 100), 95);
  assert.equal((GH100_MM2 / area(HIGH_NA_FIELD)).toFixed(1), '1.9');
  const gh = dieWithFieldAspect(GH100_MM2);
  assert.equal(exposures(gh, FIELD), 1);
  assert.equal(exposures(gh, HIGH_NA_FIELD), 2);
  assert.equal(exposures({ w: 26, h: 33 }, FIELD), 1);
  assert.equal(exposures({ w: 27, h: 33 }, FIELD), 2);
});
