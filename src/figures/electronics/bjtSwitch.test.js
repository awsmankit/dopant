import { test } from 'node:test';
import assert from 'node:assert/strict';
import { operatingPoint, collectorCurrent, baseCurrentForVce, VCE_SAT_LIMIT } from './bjtSwitch.js';

test('forced gain of 10 (IB = 5 mA) saturates: VCE under 0.3 V, about 49 mA in the coil', () => {
  const p = operatingPoint(5e-3);
  assert.equal(p.region, 'saturation');
  assert.ok(p.vce < VCE_SAT_LIMIT);
  // the chapter's worst case is (12 - 0.3) / 240 = 48.8 mA; the ideal coil current is 50 mA
  assert.ok(p.ic >= 0.0488 && p.ic <= 0.05, `${p.ic}`);
});

test('no base current: cut off, the whole 12 V across the transistor', () => {
  const p = operatingPoint(0);
  assert.equal(p.region, 'cutoff');
  assert.ok(Math.abs(p.vce - 12) < 1e-3);
});

test('a weak drive leaves it in the active region, wasting power', () => {
  const p = operatingPoint(100e-6);
  assert.equal(p.region, 'active');
  assert.ok(p.vce > 1);
  assert.ok(p.power > 0.05); // over 50 mW in the transistor instead of about 15 mW
});

test('model gain sits inside the datasheet hFE range (100 to 300 at 10 mA, VCE 1 V)', () => {
  // find IB for about 10 mA at VCE = 1 V
  const ib = 50e-6;
  const beta = collectorCurrent(ib, 1) / ib;
  assert.ok(beta > 100 && beta < 300, `${beta}`);
});

test('baseCurrentForVce inverts the load line', () => {
  const ib = baseCurrentForVce(6);
  assert.ok(Math.abs(operatingPoint(ib).vce - 6) < 0.01);
});
