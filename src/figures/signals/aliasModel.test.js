import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNO_FS, nyquist, aliasFrequency, reconstruct, samplesOf } from './aliasModel.js';

test('the Uno samples at 9615 Hz, Nyquist 4808 Hz', () => {
  assert.equal(Math.round(UNO_FS), 9615);
  assert.equal(Math.round(nyquist(UNO_FS)), 4808);
  assert.equal(Number((1e6 / UNO_FS).toFixed(0)), 104);
});

test('alias frequencies match the chapters', () => {
  assert.equal(Math.round(aliasFrequency(10e3, 9615)), 385);
  assert.equal(Math.round(aliasFrequency(6e3, 9615)), 3615);
  assert.ok(Math.abs(aliasFrequency(1e6, 1.2e6) - 0.2e6) < 1e-6);
  assert.ok(Math.abs(aliasFrequency(5e6, 6e6) - 1e6) < 1e-6);
  assert.equal(aliasFrequency(1e3, 9615), 1e3); // below Nyquist: no alias
});

test('the reconstructed slow sine passes through every sample', () => {
  for (const fs of [UNO_FS, 7000, 13000, 25000]) {
    for (const [t, v] of samplesOf(10e3, fs, 0, 4e-3)) assert.ok(Math.abs(reconstruct(t, 10e3, fs) - v) < 1e-9);
  }
  assert.equal(samplesOf(10e3, 1000, 0, 4e-3).length, 5);
});
