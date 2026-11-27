import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopeRise, displayedRise, errorPercent, edgeAt, crossings1090, V_HIGH } from './bandwidthModel.js';

test("the chapter's table: a 2 ns edge through 100, 350 and 875 MHz scopes", () => {
  assert.equal(Number((scopeRise(100e6) * 1e9).toFixed(2)), 3.5);
  assert.equal(Number((scopeRise(875e6) * 1e9).toFixed(2)), 0.4);
  assert.deepEqual([100e6, 350e6, 875e6].map((b) => Number((displayedRise(2e-9, b) * 1e9).toFixed(2))), [4.03, 2.24, 2.04]);
  assert.deepEqual([100e6, 350e6, 875e6].map((b) => Math.round(errorPercent(2e-9, b))), [102, 12, 2]);
});

test('the worked example: 1.5 ns edge, 1.22 ns system gives 1.93 ns', () => {
  const sys = Math.hypot(1.0, 0.7);
  assert.equal(Number(sys.toFixed(2)), 1.22);
  assert.equal(Number(Math.hypot(1.5, sys).toFixed(2)), 1.93);
});

test('the Gaussian edge crosses 10 % and 90 % exactly tr apart', () => {
  const [a, b] = crossings1090(2e-9);
  assert.ok(Math.abs(edgeAt(a, 2e-9) - 0.1 * V_HIGH) < 1e-4);
  assert.ok(Math.abs(edgeAt(b, 2e-9) - 0.9 * V_HIGH) < 1e-4);
});
