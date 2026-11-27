import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lsb, adcCode, stepRange, errorLsb } from './adcModel.js';

test('3-bit, 5 V: LSB 0.625 V and 2.0 V lands in code 3 (1.875 to 2.5 V)', () => {
  assert.equal(lsb(5, 3), 0.625);
  assert.equal(adcCode(2.0, 5, 3), 3);
  assert.deepEqual(stepRange(3, 5, 3), [1.875, 2.5]);
  assert.equal(adcCode(4.99, 5, 3), 7);
});

test("the Uno's 10-bit LSB is 4.883 mV and the 1.1 V reference gives 1.074 mV", () => {
  assert.equal(Number((lsb(5, 10) * 1e3).toFixed(3)), 4.883);
  assert.equal(Number((lsb(1.1, 10) * 1e3).toFixed(3)), 1.074);
  assert.equal(Number((lsb(5, 10) / 2 * 1e3).toFixed(2)), 2.44);
});

test('error stays within ±0.5 LSB (middle) or 0 to -1 LSB (bottom)', () => {
  for (let v = 0; v < 5; v += 0.001) {
    const m = errorLsb(v, 5, 3, 'middle');
    const b = errorLsb(v, 5, 3, 'bottom');
    assert.ok(m <= 0.5 + 1e-9 && m > -0.5 - 1e-9);
    assert.ok(b <= 1e-9 && b > -1 - 1e-9);
  }
  assert.ok(Math.abs(errorLsb(2.0, 5, 3) - 0.3) < 1e-9);
});
