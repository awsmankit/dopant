import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  frequencyOf, periodOf, fullCycles, sineAt, phaseDegrees, heightOnCircle, pulseAt, pulseMean, pulseRms,
  sineRms, sinePeak, measure, pushDirection, snapFrequency, countWords, fmtHz, fmtS,
} from './wavesModel.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('f = 1 / T and T = 1 / f, with the chapter examples', () => {
  near(frequencyOf(0.02), 50); // 20 ms -> 50 Hz mains
  near(frequencyOf(1 / 60), 60);
  near(periodOf(16e6), 62.5e-9); // 16 MHz clock -> 62.5 ns
  near(frequencyOf(4e-3), 250); // 4 ms -> 250 Hz (check question)
  near(frequencyOf(0.25), 4);
  assert.equal(fmtHz(frequencyOf(0.02)), '50 Hz');
  assert.equal(fmtS(periodOf(16e6)), '62.5 ns');
});

test('counting full cycles in a window', () => {
  assert.equal(fullCycles(1, 0.2), 5);
  assert.equal(fullCycles(1, 0.25), 4);
  assert.equal(fullCycles(1, 0.3), 3);
  assert.equal(fullCycles(1, 1), 1);
});

test('sine starts at zero, peaks a quarter period in, and shifts later with shift', () => {
  near(sineAt(0, { peak: 4, period: 20e-3 }), 0);
  near(sineAt(5e-3, { peak: 4, period: 20e-3 }), 4);
  near(sineAt(15e-3, { peak: 4, period: 20e-3 }), -4);
  near(sineAt(10e-3, { peak: 1, period: 20e-3, shift: 5e-3 }), 1); // peak moves 5 ms later
});

test('phase: a shift as a fraction of 360 degrees', () => {
  near(phaseDegrees(5e-3, 20e-3), 90);
  near(phaseDegrees(10e-3, 20e-3), 180);
  near(phaseDegrees(20e-3, 20e-3), 0);
  near(phaseDegrees(-5e-3, 20e-3), 270);
});

test('the circle: height is peak × sin(angle)', () => {
  near(heightOnCircle(90, 2), 2);
  near(heightOnCircle(30), 0.5, 1e-12);
  near(heightOnCircle(270), -1);
});

test('square wave mean is duty × high (chapter: 5 V at 25 % is 1.25 V)', () => {
  near(pulseMean(5, 0.25), 1.25);
  near(pulseMean(3.3, 0.25), 0.825);
  near(pulseRms(3.3, 0.25), 1.65);
  assert.equal(pulseAt(0.1, { high: 5, period: 1, duty: 0.25 }), 5);
  assert.equal(pulseAt(0.3, { high: 5, period: 1, duty: 0.25 }), 0);
  const m = measure((t) => pulseAt(t, { high: 5, period: 1e-3, duty: 0.25 }), 0, 1e-3);
  near(m.mean, 1.25, 1e-3);
  near(m.rms, 2.5, 1e-3);
});

test('sine RMS = peak / √2 ≈ 0.707 × peak, and the mains numbers', () => {
  near(sineRms(1), 0.7071, 1e-4);
  near(sineRms(1.5), 1.06, 0.005);
  near(sinePeak(230), 325.3, 0.05);
  near(sinePeak(120), 169.7, 0.05);
  const m = measure((t) => sineAt(t, { peak: 325.27, period: 20e-3 }), 0, 20e-3);
  near(m.mean, 0, 1e-6);
  near(m.rms, 230, 0.01);
});

test('direction of push through a resistor', () => {
  assert.equal(pushDirection(3), 1);
  assert.equal(pushDirection(-2), -1);
  assert.equal(pushDirection(0.01), 0);
});

test('ladder snapping and words', () => {
  assert.equal(snapFrequency(51), 50);
  assert.equal(snapFrequency(15.5e6), 16e6);
  assert.equal(snapFrequency(3456), 3500);
  assert.equal(countWords(16e6), '16 million');
  assert.equal(countWords(20e3), '20 thousand');
  assert.equal(countWords(50), '50');
});
