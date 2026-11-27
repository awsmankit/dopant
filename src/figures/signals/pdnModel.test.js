import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TARGET, srf, inductiveZ, pdnZ, groupZ, GROUPS, sweep, boardLimit } from './pdnModel.js';

test("worked example 3: 91 µΩ target, 1.6 MHz and 15.9 MHz resonances, 0.63 Ω at 100 MHz", () => {
  assert.equal(Math.round(TARGET * 1e6), 91);
  assert.equal(Number((srf(10e-6) / 1e6).toFixed(1)), 1.6);
  assert.equal(Number((srf(100e-9) / 1e6).toFixed(1)), 15.9);
  assert.equal(Number(inductiveZ(100e6, 1e-9).toFixed(2)), 0.63);
  // 91 µΩ at 10 MHz needs 1.46 pH, about 690 one-nanohenry capacitors
  const l = TARGET / (2 * Math.PI * 10e6);
  assert.equal(Number((l * 1e12).toFixed(2)), 1.46);
  assert.ok(Math.abs(1e-9 / l - 690) < 5);
});

test('N capacitors in parallel: the dip is N times deeper at the same frequency', () => {
  const g = GROUPS[1];
  const f = srf(g.c);
  assert.ok(Math.abs(Math.hypot(...groupZ(g, 1, f)) - g.esr) < 1e-9);
  assert.ok(Math.abs(Math.hypot(...groupZ(g, 10, f)) - g.esr / 10) < 1e-9);
});

test('the profile has an antiresonance peak between the groups and rises as an inductance', () => {
  const counts = { bulk: 40, mid: 150 };
  const between = sweep(counts, srf(10e-6), srf(100e-9), 200).map((p) => p[1]);
  assert.ok(Math.max(...between) > 3 * pdnZ(srf(100e-9), counts));
  assert.ok(pdnZ(1e9, counts) > pdnZ(1e8, counts) * 5);
  const lim = boardLimit(sweep(counts));
  assert.ok(lim > 1e6 && lim < 1e9);
});
