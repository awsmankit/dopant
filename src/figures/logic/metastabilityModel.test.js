import { test } from 'node:test';
import assert from 'node:assert/strict';
import { META, YEAR, DAY, entryRate, mtbf, perDecade, resolveTime, humanTime } from './metastabilityModel.js';

test('entry rate of the chapter example is 2 × 10^6 per second', () => {
  assert.ok(Math.abs(entryRate() - 2e6) < 1e-3);
});

test('MTBF table of the chapter', () => {
  assert.equal(Math.round(mtbf(0.2e-9)), 243);
  assert.equal(Math.round(mtbf(0.3e-9) / DAY), 62);
  assert.equal(Number((mtbf(0.5e-9) / YEAR).toExponential(0)), 8e7);
  assert.equal(Number((mtbf(1e-9) / YEAR).toExponential(0)), 4e29);
  assert.equal(Number(mtbf(1e-9).toExponential(1)), 1.3e37);
});

test('doubling tau to 20 ps cuts the 1 ns MTBF to about 8 × 10^7 years', () => {
  const m = mtbf(1e-9, { ...META, tau: 20e-12 });
  assert.equal(Number((m / YEAR).toExponential(0)), 8e7);
});

test('each extra tau ln 10 ≈ 23 ps multiplies MTBF by ten', () => {
  assert.equal(Math.round(perDecade() * 1e12), 23);
  assert.ok(Math.abs(mtbf(0.5e-9 + perDecade()) / mtbf(0.5e-9) - 10) < 1e-9);
});

test('a 1000x smaller start adds tau ln 1000 ≈ 69 ps of resolution time', () => {
  const d = resolveTime(1e-6, 0.5) - resolveTime(1e-3, 0.5);
  assert.equal(Math.round(d * 1e12), 69);
});

test('humanTime formats the table rows', () => {
  assert.equal(humanTime(mtbf(0.2e-9)), '243 s');
  assert.equal(humanTime(mtbf(0.3e-9)), '62 days');
  assert.equal(humanTime(mtbf(0.5e-9)), '8.2 × 10⁷ years');
});
