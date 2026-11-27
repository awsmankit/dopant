import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORDERS, idealAmplitude, slowedAmplitude, partialSum, targetWave, riseTimeAround, peakOf, PERIOD, rmsError } from './harmonicsModel.js';

test('harmonic amplitudes match the chapter: 1.27, 0.42, 0.25, 0.18, 0.14', () => {
  assert.deepEqual(ORDERS.map((n) => Number(idealAmplitude(n).toFixed(2))), [1.27, 0.42, 0.25, 0.18, 0.14]);
});

test('a slowed edge shrinks the high harmonics far more than the fundamental', () => {
  assert.equal(slowedAmplitude(1, 0), idealAmplitude(1));
  const keep = (n) => slowedAmplitude(n, 100e-9) / idealAmplitude(n);
  assert.ok(keep(1) > 0.96 && keep(1) < 0.98);
  assert.ok(keep(9) < 0.1);
  for (let i = 1; i < ORDERS.length; i++) assert.ok(keep(ORDERS[i]) < keep(ORDERS[i - 1]));
});

test('the target wave is a ±1 square wave whose edge has the requested 10-90 % rise time', () => {
  assert.equal(targetWave(0.25e-6, 0), 1);
  assert.equal(targetWave(0.75e-6, 0), -1);
  assert.ok(Math.abs(targetWave(0.25e-6, 100e-9) - 1) < 1e-6);
  assert.ok(Math.abs(targetWave(0.75e-6, 100e-9) + 1) < 1e-6);
  const tr = riseTimeAround((t) => targetWave(t, 100e-9));
  assert.ok(Math.abs(tr - 100e-9) < 1e-9, `got ${tr}`);
});

test('the Fourier series with many harmonics converges to the slowed target wave', () => {
  const orders = [];
  for (let n = 1; n < 200; n += 2) orders.push(n);
  const sum = (t) => orders.reduce((v, n) => v + slowedAmplitude(n, 100e-9) * Math.sin(2 * Math.PI * n * 1e6 * t), 0);
  for (const t of [0.05e-6, 0.3e-6, 0.52e-6, 0.9e-6]) assert.ok(Math.abs(sum(t) - targetWave(t, 100e-9)) < 1e-3);
});

test('adding harmonics makes the edge steeper', () => {
  const ideal = ORDERS.map(idealAmplitude);
  const amps = (k) => ideal.map((a, i) => (i < k ? a : 0));
  const r1 = riseTimeAround((t) => partialSum(t, amps(1)));
  const r2 = riseTimeAround((t) => partialSum(t, amps(2)));
  const r5 = riseTimeAround((t) => partialSum(t, amps(5)));
  // fundamental alone: 1.273 sin crosses ±0.8 at asin(0.8/1.273)/(π f) either side of the edge
  assert.ok(Math.abs(r1 - (2 * Math.asin(0.8 / idealAmplitude(1))) / (2 * Math.PI * 1e6)) < 1e-9);
  assert.ok(r2 < r1 && r5 < r2);
  assert.ok(r5 < 60e-9 && r5 > 30e-9, `1st-9th rise ${r5}`);
  assert.equal(riseTimeAround((t) => partialSum(t, [0.5, 0, 0, 0, 0])), null);
  assert.ok(peakOf(amps(5)) > 1.05); // Gibbs overshoot
  assert.ok(PERIOD === 1e-6);
});

test('rms error falls as harmonics are added and is zero-ish only for the full series', () => {
  const ideal = ORDERS.map(idealAmplitude);
  const amps = (k) => ideal.map((a, i) => (i < k ? a : 0));
  // 1st harmonic alone leaves 1 - (8/π²) of the power: sqrt(1 - 8/π²) = 0.435 V rms
  assert.ok(Math.abs(rmsError(amps(1), 0) - Math.sqrt(1 - 8 / Math.PI ** 2)) < 0.005);
  assert.ok(rmsError(amps(5), 0) < rmsError(amps(2), 0));
  assert.ok(rmsError([0, 0, 0, 0, 0], 0) > 0.99);
});
