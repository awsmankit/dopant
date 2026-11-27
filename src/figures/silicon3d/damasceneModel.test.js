import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, profile, progressFromY, handleY, copperOnField } from './damasceneModel.js';

test('panel 1: dielectric deposited, resist patterned', () => {
  const s = profile(0, 1);
  assert.equal(s.dielTop, G.dielTop);
  assert.equal(s.resist, true);
  assert.equal(s.trenchDepth, 0);
  assert.equal(s.copperTop, null);
});

test('panel 2: trench etched, resist stripped, no metal yet', () => {
  assert.equal(profile(1, 0.5).resist, true);
  const s = profile(1, 1);
  assert.equal(s.trenchDepth, G.trenchDepth);
  assert.equal(s.resist, false);
  assert.equal(s.barrier, false);
  assert.equal(s.copperTop, null);
});

test('panel 3: liner first, copper overfills the trench and covers the field', () => {
  const s0 = profile(2, 0);
  assert.equal(s0.barrier, true); // barrier before copper
  assert.equal(s0.copperTop, null);
  const s = profile(2, 1);
  assert.ok(copperOnField(s));
  assert.equal(G.dielTop - s.copperTop, G.overburden);
});

test('panel 4: after CMP copper is only in the trench, flush, with a cap', () => {
  const s = profile(3, 1);
  assert.equal(copperOnField(s), false);
  assert.equal(s.copperTop, G.dielTop);
  assert.equal(s.barrierTop, false);
  assert.equal(s.cap, true);
  assert.equal(profile(3, 0.99).cap, false);
});

test('drag mapping round-trips', () => {
  for (const step of [0, 1, 2, 3]) {
    for (const p of [0, 0.25, 0.5, 1]) {
      assert.ok(Math.abs(progressFromY(step, handleY(step, p)) - p) < 1e-9, `step ${step} p ${p}`);
    }
  }
});
