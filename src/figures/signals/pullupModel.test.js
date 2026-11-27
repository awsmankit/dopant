import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RISE_K, riseTime, rpMax, rpMin, crossTime, sinkCurrent, voltage } from './pullupModel.js';

test('0.8473 comes from the 30 % and 70 % crossings', () => {
  assert.equal(Number(RISE_K.toFixed(4)), 0.8473);
  assert.equal(Number((crossTime(0.3, 1, 1)).toFixed(7)), 0.3566749);
  assert.equal(Number((crossTime(0.7, 1, 1)).toFixed(7)), 1.2039728);
  assert.ok(Math.abs(voltage(crossTime(0.7, 4700, 100e-12), 4700, 100e-12) - 3.5) < 1e-9);
});

test('rise times at 100 pF: 186, 398 and 1695 ns', () => {
  assert.deepEqual([2200, 4700, 20000].map((r) => Math.round(riseTime(r, 100e-12) * 1e9)), [186, 398, 1695]);
});

test('pull-up limits from the chapter', () => {
  assert.equal(Number((rpMax(1000e-9, 100e-12) / 1e3).toFixed(1)), 11.8);
  assert.equal(Number((rpMax(300e-9, 100e-12) / 1e3).toFixed(2)), 3.54);
  assert.equal(Math.round(rpMax(300e-9, 400e-12)), 885);
  assert.equal(Number((rpMin() / 1e3).toFixed(2)), 1.53);
  assert.equal(Number((rpMin(3.3) / 1e3).toFixed(2)), 0.97);
  assert.equal(Number((sinkCurrent(4700) * 1e3).toFixed(2)), 0.98);
});
