import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveDivider, solveMixed } from './resistorNetworks.js';

const r = (v, d) => Number(v.toFixed(d));

test('divider matches the chapter: 12 V, 15 kΩ, 10 kΩ', () => {
  const d = solveDivider();
  assert.equal(r(d.vout, 6), 4.8);
  assert.equal(r(d.current * 1e3, 6), 0.48);
  assert.equal(r(d.v1, 6), 7.2);
  assert.equal(r(d.p1 * 1e3, 2), 3.46);
  assert.equal(r(d.p2 * 1e3, 2), 2.3);
  assert.equal(r(d.pTotal * 1e3, 2), 5.76);
});

test('only the ratio sets the output: 1.5 kΩ and 1 kΩ also give 4.8 V', () => {
  const d = solveDivider({ vin: 12, r1: 1500, r2: 1000 });
  assert.equal(r(d.vout, 6), 4.8);
  assert.equal(r(d.current * 1e3, 6), 4.8);
});

test('mixed network matches the worked example', () => {
  const m = solveMixed();
  assert.equal(r(m.rPair, 6), 120);
  assert.equal(r(m.rTotal, 6), 220);
  assert.equal(r(m.i1 * 1e3, 6), 50);
  assert.equal(r(m.v1, 6), 5);
  assert.equal(r(m.vMid, 6), 6);
  assert.equal(r(m.i2 * 1e3, 6), 30);
  assert.equal(r(m.i3 * 1e3, 6), 20);
  assert.equal(r(m.kvlSum, 6), 11);
  assert.equal(r(m.kclOut * 1e3, 6), 50);
});
