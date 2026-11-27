import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INV, operatingPoint, regionOf, switchingThreshold, unityGainPoints, vout } from './inverterModel.js';

const r2 = (v) => Number(v.toFixed(2));

test("chapter: Wp/Wn = 140/60 = 2.33 centres VM at 1.5 V; equal widths give 1.33 V", () => {
  assert.equal(r2(switchingThreshold(140 / 60)), 1.5);
  assert.equal(r2(switchingThreshold(1)), 1.33);
});

test('the curve sits at the rails outside the thresholds', () => {
  assert.equal(r2(vout(0.5, 140 / 60)), 3);
  assert.equal(r2(vout(2.5, 140 / 60)), 0);
  assert.equal(regionOf(operatingPoint(0.3, 1)), 1);
  assert.equal(regionOf(operatingPoint(2.8, 1)), 5);
  assert.equal(operatingPoint(0.3, 1).current, 0);
});

test('symmetric inverter: VIL and VIH match the textbook closed forms (3VDD + 2Vt)/8 and (5VDD - 2Vt)/8', () => {
  const { vil, vih } = unityGainPoints(140 / 60);
  assert.ok(Math.abs(vil - (3 * INV.vdd + 2 * INV.vtn) / 8) < 1e-3, `VIL ${vil}`);
  assert.ok(Math.abs(vih - (5 * INV.vdd - 2 * INV.vtn) / 8) < 1e-3, `VIH ${vih}`);
});

test('supply current peaks at VM (both transistors saturated)', () => {
  const ratio = 140 / 60;
  const vm = switchingThreshold(ratio);
  const peak = operatingPoint(vm, ratio).current;
  assert.ok(Math.abs(peak - (140e-6 / 2) * (vm - 0.7) ** 2) < 1e-12);
  for (const v of [0.8, 1.2, 1.4, 1.6, 1.8, 2.2]) assert.ok(operatingPoint(v, ratio).current < peak);
  assert.equal(regionOf(operatingPoint(vm, ratio)), 3);
});
