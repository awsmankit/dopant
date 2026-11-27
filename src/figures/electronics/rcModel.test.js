import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RC_DEFAULT, timeConstant, stepResponse, fractionAfter, timeToFraction } from './rcModel.js';

const r = (v, d) => Number(v.toFixed(d));

test('chapter numbers: τ = 1 ms, 3.16 V and 1.84 V after one τ', () => {
  const tau = timeConstant(RC_DEFAULT.r, RC_DEFAULT.c);
  assert.equal(r(tau, 9), 0.001);
  assert.equal(r(stepResponse(tau, 0, 5, tau), 2), 3.16);
  assert.equal(r(stepResponse(tau, 5, 0, tau), 2), 1.84);
});

test('the time-constant table', () => {
  assert.equal(r(fractionAfter(0.5) * 100, 1), 39.3);
  assert.equal(r(fractionAfter(1) * 100, 1), 63.2);
  assert.equal(r(fractionAfter(2) * 100, 1), 86.5);
  assert.equal(r(fractionAfter(3) * 100, 1), 95.0);
  assert.equal(r(fractionAfter(4) * 100, 1), 98.2);
  assert.equal(r(fractionAfter(5) * 100, 1), 99.3);
});

test('time to reach 3 V of 5 V with τ = 1 ms is 0.92 ms', () => {
  assert.equal(r(timeToFraction(0.6, 1e-3) * 1e3, 2), 0.92);
  assert.equal(r(timeToFraction(0.99, 1), 1), 4.6);
});
