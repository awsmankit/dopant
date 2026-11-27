import { test } from 'node:test';
import assert from 'node:assert/strict';
import { depletionWidthUm, barrierVolts, exampleCurrent } from './pnJunction.js';

const r = (v, d) => Number(v.toFixed(d));

test('depletion width of the symmetric 1e15 junction (hand calculation: 1.24 µm unbiased)', () => {
  assert.equal(r(depletionWidthUm(0), 2), 1.24);
  // W grows as the square root of (Vbi - V)
  assert.equal(r(depletionWidthUm(-5) / depletionWidthUm(0), 3), r(Math.sqrt(5.59 / 0.59), 3));
  assert.ok(depletionWidthUm(0.5) < 0.5);
});

test('barrier and current direction', () => {
  assert.equal(r(barrierVolts(0), 2), 0.59);
  assert.equal(r(barrierVolts(-5), 2), 5.59);
  assert.ok(exampleCurrent(0.5) > 5e-5 && exampleCurrent(0.5) < 2e-4); // about 0.1 mA, the datasheet reading
  assert.ok(exampleCurrent(-5) < 0 && exampleCurrent(-5) > -1e-9);
  assert.equal(exampleCurrent(0), 0);
});
