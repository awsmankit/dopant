import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DATASHEET, FIT, HOT_SHIFT, voltsPerDecade, idealCurrent, voltageAt, currentAt } from './diodeIV.js';

const r = (v, d) => Number(v.toFixed(d));

test('the fit reproduces the chapter: n = 1.68, Is about 0.63 nA', () => {
  assert.equal(r(0.1 / (0.02585 * Math.LN10), 2), 1.68);
  assert.equal(r(voltsPerDecade(1) * 1e3, 1), 59.5);
  assert.equal(r(idealCurrent(0.62) * 1e3, 2), 1.0);
  assert.equal(r(idealCurrent(0.72) * 1e3, 1), 10.0);
  assert.equal(FIT.is, 0.63e-9);
});

test('ideal junction predicts 0.82 V at 100 mA; with 0.6 Ω it is 0.88 V like the datasheet', () => {
  assert.equal(r(voltageAt(0.1, { rs: 0 }), 2), 0.82);
  assert.equal(r(voltageAt(0.1), 2), 0.88);
});

test('curve stays near every datasheet reading (within 0.03 V)', () => {
  for (const p of DATASHEET) assert.ok(Math.abs(voltageAt(p.i) - p.v) <= 0.03, `${p.i} A: ${voltageAt(p.i)}`);
});

test('hot curve sits 75 mV to the left; currentAt inverts voltageAt', () => {
  assert.equal(r(voltageAt(0.01) - voltageAt(0.01, { shift: HOT_SHIFT }), 3), 0.075);
  assert.equal(r(currentAt(voltageAt(0.01)) * 1e3, 4), 10);
  assert.equal(r(currentAt(voltageAt(0.003, { shift: HOT_SHIFT }), { shift: HOT_SHIFT }) * 1e3, 4), 3);
});
