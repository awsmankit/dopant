import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linear, log10, niceTicks, decadeTicks, si } from './scales.js';

test('linear scale maps and inverts', () => {
  const x = linear([0, 10], [40, 440]);
  assert.equal(x(0), 40);
  assert.equal(x(5), 240);
  assert.equal(x.invert(440), 10);
});

test('log scale maps decades evenly', () => {
  const x = log10([1, 1000], [0, 300]);
  assert.equal(x(10), 100);
  assert.ok(Math.abs(x.invert(200) - 100) < 1e-9);
  assert.throws(() => log10([0, 10], [0, 1]));
});

test('nice ticks', () => {
  assert.deepEqual(niceTicks(0, 12, 6), [0, 2, 4, 6, 8, 10, 12]);
  assert.deepEqual(niceTicks(0, 1, 5), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(decadeTicks(0.5, 2000), [1, 10, 100, 1000]);
});

test('si formatting', () => {
  assert.equal(si(0.0042, 'A'), '4.2 mA');
  assert.equal(si(22000, 'Ω'), '22 kΩ');
  assert.equal(si(1.5e-12, 'F'), '1.5 pF');
  assert.equal(si(0, 'V'), '0 V');
});
