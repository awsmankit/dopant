import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORKED, microstripZ0, diffMicrostrip, striplineZ0, microstripWidthFor } from './impedanceModel.js';

const r = (x, d = 1) => Number(x.toFixed(d));

// Worked example 2 in the high-speed signal integrity chapter.
test('microstrip widths for 50 Ω match the chapter', () => {
  const g = { t: 0.035, er: 4.2 };
  assert.equal(r(87 / Math.sqrt(4.2 + 1.41)), 36.7);
  assert.equal(r(microstripWidthFor(50, { ...g, h: 0.1 }), 3), 0.148);
  assert.equal(r(microstripWidthFor(50, { ...g, h: 0.2 }), 2), 0.34);
  assert.equal(r(microstripWidthFor(50, { ...g, h: 0.3 }), 2), 0.53);
  // The chapter's check: W = 0.148 mm gives 49.9 Ω with rounded intermediates (ln 3.89 = 1.36,
  // 87 / √5.61 = 36.7); unrounded it is 49.96 Ω, so allow the rounding.
  assert.ok(Math.abs(microstripZ0({ ...g, h: 0.1, w: 0.148 }) - 49.9) < 0.1);
});

test('differential pair matches the chapter', () => {
  assert.equal(r(microstripZ0(WORKED)), 55.8);
  assert.equal(r(diffMicrostrip(WORKED)), 98.9);
});

test('stripline is lower than microstrip for the same W and H', () => {
  const z = striplineZ0(WORKED);
  assert.ok(z < microstripZ0(WORKED));
  // Hand calculation: B = 0.235, 60/√4.2 × ln(0.94 / (0.67π × 0.131)) = 35.9 Ω
  assert.equal(r(z), 35.9);
});

test('wider traces and thinner dielectrics lower Z0', () => {
  assert.ok(microstripZ0({ ...WORKED, w: 0.2 }) < microstripZ0(WORKED));
  assert.ok(microstripZ0({ ...WORKED, h: 0.08 }) < microstripZ0(WORKED));
  assert.ok(diffMicrostrip({ ...WORKED, s: 0.1 }) < diffMicrostrip(WORKED));
});
