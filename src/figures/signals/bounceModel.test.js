import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launched, rhoSource, waves, receiverSteps } from './bounceModel.js';

const r3 = (x) => Number(x.toFixed(3));

test('worked example 1: 20 Ω source rings 4.714, 2.694, 3.560, 3.189, 3.348 V', () => {
  assert.equal(r3(launched(20)), 2.357);
  assert.equal(r3(rhoSource(20)), -0.429);
  assert.deepEqual(waves(20, 4).map((w) => r3(w.amp)), [2.357, 2.357, -1.01, -1.01]);
  assert.deepEqual(receiverSteps(20).map((s) => r3(s.v)), [4.714, 2.694, 3.56, 3.189, 3.348]);
  assert.deepEqual(receiverSteps(20).map((s) => s.t), [1, 3, 5, 7, 9]);
});

test('a 50 Ω source launches 1.65 V and gives one clean step to 3.3 V', () => {
  assert.equal(r3(launched(50)), 1.65);
  assert.equal(rhoSource(50), 0);
  assert.deepEqual(receiverSteps(50).map((s) => r3(s.v)), [3.3, 3.3, 3.3, 3.3, 3.3]);
});

test('a 100 Ω source climbs 2.2, 2.93, 3.18, 3.26, 3.29 V without overshoot', () => {
  assert.equal(r3(launched(100)), 1.1);
  assert.equal(r3(rhoSource(100)), 0.333);
  assert.deepEqual(receiverSteps(100).map((s) => Number(s.v.toFixed(2))), [2.2, 2.93, 3.18, 3.26, 3.29]);
});
