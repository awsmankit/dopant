import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAULTS, evalCircuit, detects, detectingVectors, coverage,
  scanClock, logicOut, scanTestTime,
  defectLevel, ppm,
  MARCH_C_MINUS, marchOpsPerWord, runMarch, firstFail,
  extestCapture,
  poissonYield, murphyYield, seedsYield, negBinomialYield, diesPerWafer, countSquareDies,
  atLeast, harvestYield,
} from './dftModel.js';

const r3 = (x) => Number(x.toFixed(3));
const v = (s) => ({ a: +s[0], b: +s[1], c: +s[2] });

test('y = (a AND b) OR c: the good circuit', () => {
  assert.equal(evalCircuit(v('110')).y, 1);
  assert.equal(evalCircuit(v('100')).y, 0);
  assert.equal(evalCircuit(v('001')).y, 1);
});

test('n1 stuck-at-0 needs a = b = 1 (activate) and c = 0 (propagate)', () => {
  const f = { net: 'n1', value: 0 };
  assert.equal(evalCircuit(v('110'), f).y, 0);
  assert.ok(detects(v('110'), f));
  assert.ok(!detects(v('111'), f)); // c = 1 blocks the OR gate
  assert.ok(!detects(v('100'), f)); // n1 is already 0: not activated
  assert.deepEqual(detectingVectors(f), ['110']);
});

test('detection table from the chapter', () => {
  const table = Object.fromEntries(FAULTS.map((f) => [f.id, detectingVectors(f).join(' ')]));
  assert.deepEqual(table, {
    'a/0': '110', 'b/0': '110', 'n1/0': '110',
    'a/1': '010',
    'b/1': '100',
    'c/0': '001 011 101',
    'c/1': '000 010 100', 'n1/1': '000 010 100', 'y/1': '000 010 100',
    'y/0': '001 011 101 110 111',
  });
  assert.equal(FAULTS.length, 10);
});

test('four vectors give 100 % coverage, and no three do', () => {
  assert.equal(coverage(['001', '010', '100', '110'].map(v)).coverage, 1);
  const all = ['000', '001', '010', '011', '100', '101', '110', '111'];
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) for (let k = j + 1; k < 8; k++) {
    assert.ok(coverage([all[i], all[j], all[k]].map(v)).coverage < 1);
  }
  assert.equal(coverage([v('110')]).coverage, 0.4); // a/0, b/0, n1/0, y/0
});

test('scan chain: four shifts load any pattern, one capture runs the logic, four shifts read it', () => {
  let q = [0, 0, 0, 0];
  const pattern = [1, 0, 1, 1]; // wanted in F1..F4
  for (const bit of [...pattern].reverse()) q = scanClock(q, { se: 1, si: bit }).q;
  assert.deepEqual(q, pattern);
  // F1 = F3 AND F4 = 1, F2 = F1 OR F4 = 1, F3 = F1 XOR F2 = 1, F4 = NOT F3 = 0
  assert.deepEqual(logicOut(pattern), [1, 1, 1, 0]);
  q = scanClock(q, { se: 0, si: 0 }).q;
  assert.deepEqual(q, [1, 1, 1, 0]);
  const out = [];
  for (let i = 0; i < 4; i++) {
    const r = scanClock(q, { se: 1, si: 0 });
    out.push(r.out);
    q = r.q;
  }
  assert.deepEqual(out, [0, 1, 1, 1]); // F4 leaves first
  // A defect forcing F2's logic input to 0 shows up in the captured response.
  assert.deepEqual(logicOut(pattern, { index: 1, value: 0 }), [1, 0, 1, 0]);
});

test('scan test time from the chapter', () => {
  assert.equal(r3(scanTestTime(5000, 10_000, 100e6)), 0.5);
  assert.equal(r3(scanTestTime(5000, 1000, 100e6)), 0.05);
  assert.equal(r3(scanTestTime(3000, 10_000, 50e6)), 0.6);
  assert.equal(r3(scanTestTime(3000, 500, 50e6)), 0.03);
});

test('Williams-Brown defect level from the chapter', () => {
  const dppm = (y, t) => Math.round(ppm(defectLevel(y, t)));
  assert.equal(dppm(0.44, 0.95), 40_218);
  assert.equal(Math.round(dppm(0.44, 0.99) / 100) * 100, 8200);
  assert.equal(Math.round(dppm(0.44, 0.999) / 10) * 10, 820);
  assert.equal(Math.round(dppm(0.9, 0.95) / 10) * 10, 5250);
  assert.equal(Math.round(dppm(0.9, 0.99) / 10) * 10, 1050);
  assert.equal(dppm(0.9, 0.999), 105);
  assert.equal(Math.round(dppm(0.7, 0.98) / 100) * 100, 7100);
  assert.equal(defectLevel(0.5, 1), 0);
});

test('March C− is 10 operations per word and finds the modelled faults', () => {
  assert.equal(marchOpsPerWord(MARCH_C_MINUS), 10);
  assert.equal(runMarch(8).length, 80);
  assert.equal(firstFail(runMarch(8)), -1);
  for (let cell = 0; cell < 8; cell++) {
    for (const type of ['sa0', 'sa1']) assert.ok(firstFail(runMarch(8, { type, cell })) >= 0, `${type} at ${cell}`);
    for (const aggressor of [cell - 1, cell + 1].filter((a) => a >= 0 && a < 8)) {
      assert.ok(firstFail(runMarch(8, { type: 'coupling', cell, aggressor })) >= 0, `coupling ${aggressor}->${cell}`);
    }
  }
  // Hand-traced: stuck-at-1 in word 3 fails at the read r0 of element 2, word 3 (step 8 + 2 × 3).
  const s = runMarch(8, { type: 'sa1', cell: 3 });
  assert.equal(firstFail(s), 14);
  assert.deepEqual([s[14].op, s[14].addr, s[14].read], ['r0', 3, 1]);
  // Stuck-at-0 in word 3 survives element 2 (it reads 0 as expected) and fails at r1 in element 3.
  const s0 = runMarch(8, { type: 'sa0', cell: 3 });
  assert.equal(firstFail(s0), 8 + 16 + 6);
  // A write-0 then read-0 test alone misses a stuck-at-0 cell.
  assert.equal(firstFail(runMarch(8, { type: 'sa0', cell: 3 }, [{ dir: 'up', ops: ['w0'] }, { dir: 'up', ops: ['r0'] }])), -1);
});

test('EXTEST: a good board returns the driven pattern; opens and shorts change it', () => {
  assert.deepEqual(extestCapture([1, 0, 1, 0], [null, null, null, null]), [1, 0, 1, 0]);
  assert.deepEqual(extestCapture([1, 0, 1, 0], [null, 'open', null, null]), [1, 1, 1, 0]);
  assert.deepEqual(extestCapture([1, 1, 1, 1], [null, 'open', null, null]), [1, 1, 1, 1]); // all-ones hides an open
  assert.deepEqual(extestCapture([1, 0, 1, 0], ['short', null, null, null]), [0, 0, 1, 0]);
  assert.deepEqual(extestCapture([0, 0, 1, 1], ['short', null, null, null]), [0, 0, 1, 1]); // equal bits hide a short
});

test('yield models match the chapter table (D0 = 0.1 per cm²)', () => {
  const rows = [
    [100, 0.905, 0.906, 0.906, 0.909],
    [200, 0.819, 0.821, 0.822, 0.833],
    [400, 0.670, 0.679, 0.681, 0.714],
    [814, 0.443, 0.468, 0.470, 0.551],
  ];
  for (const [a, p, m, nb, s] of rows) {
    assert.equal(r3(poissonYield(a, 0.1)), p, `Poisson ${a}`);
    assert.equal(r3(murphyYield(a, 0.1)), m, `Murphy ${a}`);
    assert.equal(r3(negBinomialYield(a, 0.1, 5)), nb, `NB ${a}`);
    assert.equal(r3(seedsYield(a, 0.1)), s, `Seeds ${a}`);
  }
  // Hand-worked: e^−0.6 = 0.549; ((1 − e^−0.6)/0.6)² = (0.4512/0.6)² = 0.565.
  assert.equal(r3(poissonYield(300, 0.2)), 0.549);
  assert.equal(r3(murphyYield(300, 0.2)), 0.565);
  // Negative binomial: α = 1 is exactly Seeds, and large α approaches Poisson.
  assert.equal(negBinomialYield(400, 0.1, 1), seedsYield(400, 0.1));
  assert.ok(Math.abs(negBinomialYield(814, 0.1, 1000) - poissonYield(814, 0.1)) < 1e-3);
  assert.equal(poissonYield(0, 0.1), 1);
  assert.equal(murphyYield(0, 0.1), 1);
});

test('dies per wafer: the approximation and an exact count', () => {
  assert.deepEqual([100, 200, 400, 814].map((a) => Math.round(diesPerWafer(a))), [640, 306, 143, 63]);
  // Hand-worked for 814 mm²: π × 150² / 814 = 86.8, π × 300 / √1628 = 23.4, difference 63.5.
  assert.equal(diesPerWafer(814).toFixed(1), '63.5');
  const good = [100, 200, 400, 814].map((a) => diesPerWafer(a) * poissonYield(a, 0.1));
  assert.deepEqual(good.slice(0, 3).map(Math.round), [579, 251, 96]);
  assert.equal(good[3].toFixed(1), '28.1');
  assert.deepEqual(good.slice(1).map((g) => (good[0] / g).toFixed(1)), ['2.3', '6.0', '20.6']);
  assert.equal(Math.round(814 / poissonYield(814, 0.1)), 1837);
  // Packing real square dies (no scribe lanes) lands within 10 % of the formula.
  for (const a of [100, 200, 400, 814]) {
    const exact = countSquareDies(a);
    assert.ok(Math.abs(exact - diesPerWafer(a)) / diesPerWafer(a) < 0.1, `${a} mm²: ${exact}`);
  }
  assert.deepEqual([100, 200, 400, 814].map((a) => countSquareDies(a)), [648, 308, 148, 68]); // quoted in the chapter
  // A 10 mm × 10 mm die: hand-checked corner count is symmetric, so the count is a multiple of 4.
  assert.equal(countSquareDies(100) % 4, 0);
});

test('chiplet worked example: four 203.5 mm² dies', () => {
  assert.equal(r3(poissonYield(203.5, 0.1)), 0.816);
  assert.equal(Math.round((4 * 203.5) / poissonYield(203.5, 0.1)), 998);
});

test('harvesting from the chapter: 144 units of 3 mm² and 382 mm² of shared logic', () => {
  const base = { units: 144, unitMm2: 3, sharedMm2: 382, d0: 0.1 };
  assert.equal(r3(poissonYield(3, 0.1)), 0.997);
  assert.equal(r3(poissonYield(382, 0.1)), 0.682);
  assert.equal(r3(poissonYield(3, 0.1) ** 144), 0.649);
  assert.equal(r3(harvestYield({ ...base, need: 144 })), 0.443); // same as the whole die
  assert.equal(r3(harvestYield({ ...base, need: 132 })), 0.682); // capped by the shared logic
  assert.equal(atLeast(3, 2, 0.5), 0.5); // hand-worked: (3 + 1) / 8
  assert.equal(atLeast(4, 0, 0.3), 1);
});
