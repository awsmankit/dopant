import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOSFET, region, drainCurrent, channelResistance, channelCharge, depletionDepth } from './mosfetModel.js';

test('regions follow the chapter conditions', () => {
  assert.equal(region(0), 'cutoff');
  assert.equal(region(0.8), 'cutoff'); // below threshold: still no channel
  assert.equal(region(1.0), 'cutoff'); // VGS must exceed Vth
  assert.equal(region(1.3), 'saturation'); // VDS = 0.5 ≥ VGS − Vth = 0.3
  assert.equal(region(1.5), 'saturation'); // boundary: VDS = VGS − Vth
  assert.equal(region(3), 'triode'); // VDS = 0.5 < 2
});

test('square-law currents, hand computed', () => {
  assert.equal(drainCurrent(0), 0);
  assert.equal(drainCurrent(0.8), 0);
  // saturation: k/2 · 0.3² = 1e-3 · 0.09
  assert.ok(Math.abs(drainCurrent(1.3) - 9e-5) < 1e-12);
  // both formulas agree at the boundary VGS − Vth = VDS = 0.5: 1e-3 · 0.25 = 0.25 mA
  assert.ok(Math.abs(drainCurrent(1.5) - 2.5e-4) < 1e-12);
  assert.ok(Math.abs(2e-3 * (0.5 * 0.5 - 0.125) - 2.5e-4) < 1e-12);
  // triode at 3 V: 2e-3 · (2 · 0.5 − 0.125) = 1.75 mA
  assert.ok(Math.abs(drainCurrent(3) - 1.75e-3) < 1e-12);
  // triode at 5 V: 2e-3 · (4 · 0.5 − 0.125) = 3.75 mA
  assert.ok(Math.abs(drainCurrent(5) - 3.75e-3) < 1e-12);
});

test('resistance falls as the gate rises: threshold is not turn-on', () => {
  assert.equal(channelResistance(0.5), Infinity);
  assert.equal(Math.round(channelResistance(1.5)), 2000);
  assert.equal(Math.round(channelResistance(5)), 133);
  assert.ok(channelResistance(2) > channelResistance(4));
});

test('charge and depletion', () => {
  assert.equal(channelCharge(0.9), 0);
  assert.equal(channelCharge(MOSFET.vgsMax), 1);
  assert.equal(channelCharge(3), 0.5);
  assert.equal(depletionDepth(0), 0);
  assert.equal(depletionDepth(0.25), 0.5);
  assert.equal(depletionDepth(1), 1);
  assert.equal(depletionDepth(4), 1); // pinned above threshold
});
