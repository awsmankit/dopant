import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seriesValues, snapToSeries, stepSeries, logFraction, fromLogFraction, E24 } from './eseries.js';

test('E12 values within a range', () => {
  assert.deepEqual(seriesValues(10e3, 22e3), [10000, 12000, 15000, 18000, 22000]);
  assert.equal(seriesValues(100, 1e6).length, 4 * 12 + 1);
});

test('snapping and stepping keep the chapter values reachable', () => {
  assert.equal(snapToSeries(14e3, 100, 1e6), 15000);
  assert.equal(snapToSeries(9.6e3, 100, 1e6), 10000);
  assert.equal(snapToSeries(5e7, 100, 1e6), 1e6);
  assert.equal(stepSeries(15000, 1, 100, 1e6), 18000);
  assert.equal(stepSeries(10000, -1, 100, 1e6), 8200);
  assert.equal(stepSeries(15000, 1, 100, 1e6, undefined, true), 150000);
  assert.equal(snapToSeries(330, 1, 1e4, E24), 330);
  assert.equal(snapToSeries(180, 1, 1e4, E24), 180);
  assert.equal(snapToSeries(300, 1, 1e4, E24), 300);
});

test('log track round trip', () => {
  assert.equal(logFraction(1e4, 100, 1e6), 0.5);
  assert.ok(Math.abs(fromLogFraction(0.5, 100, 1e6) - 1e4) < 1e-6);
  assert.equal(fromLogFraction(2, 100, 1e6), 1e6);
});
