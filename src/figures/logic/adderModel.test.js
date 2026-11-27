import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rippleTransition, worstCaseDelay } from './adderModel.js';
import { valueAt } from './circuitGeom.js';

test('the gate-level adder adds every pair of 4-bit numbers', () => {
  for (let a = 0; a < 16; a++) {
    for (let b = 0; b < 16; b++) {
      const r = rippleTransition(0, 0, a, b);
      assert.equal(r.sum + (r.cout === 1 ? 16 : 0), a + b, `${a} + ${b}`);
    }
  }
});

test('worst case: 1111 + 0001 ripples through every stage, 2 gate delays each (chapter: about 2n)', () => {
  const r = rippleTransition(0, 0, 15, 1);
  assert.equal(r.settle, 8);
  assert.equal(worstCaseDelay(4), 8);
  assert.equal(worstCaseDelay(8), 16);
  assert.equal(worstCaseDelay(32), 64);
  // the carry arrives one stage at a time: c1 at 2, c2 at 4, c3 at 6, cout at 8
  assert.deepEqual(r.carryTimes, [0, 2, 4, 6, 8]);
  assert.equal(r.sum, 0);
  assert.equal(r.cout, 1);
});

test('no carry chain: 0101 + 1010 settles after 2 gate delays', () => {
  const r = rippleTransition(0, 0, 5, 10);
  assert.equal(r.settle, 2);
  assert.equal(r.sum, 15);
});

test('waveforms are re-based to the input change at t = 0', () => {
  const r = rippleTransition(0, 0, 15, 1);
  assert.equal(valueAt(r.waves['a[0]'], 0), 1);
  assert.equal(valueAt(r.waves.cout, 7), 0);
  assert.equal(valueAt(r.waves.cout, 8), 1);
});
