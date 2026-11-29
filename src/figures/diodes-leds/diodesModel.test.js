import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bridgeAt,
  bridgePeakOut,
  clampPin,
  COLOUR_LEDS,
  DIODE_TYPES,
  ledPhotonEv,
  peakFromRms,
  photonEnergyEv,
  supplyVerdict,
} from './diodesModel.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const led = (id) => COLOUR_LEDS.find((l) => l.id === id);

test('photon energy: 1239.84 / wavelength (chapter: red 635 nm ≈ 1.95 eV, blue 468 nm ≈ 2.65 eV)', () => {
  near(photonEnergyEv(635), 1.95);
  near(photonEnergyEv(468), 2.65);
  const green = ledPhotonEv(led('green'));
  near(green[0], 1239.84 / 575);
  near(green[1], 1239.84 / 562);
  assert.equal(ledPhotonEv(led('white')), null);
  // forward voltage is at least about the photon energy for every coloured LED in the table
  for (const l of COLOUR_LEDS) {
    const e = ledPhotonEv(l);
    if (e != null) assert.ok(l.vfTyp >= (Array.isArray(e) ? e[1] : e), l.id);
  }
});

test('supply verdicts match the worked examples', () => {
  const blue33 = supplyVerdict(3.3, led('blue'));
  near(blue33.left, 0.1); // only 0.1 V for the resistor
  near(blue33.leftWorst, -0.7); // a 4 V part cannot light from 3.3 V
  assert.equal(blue33.status, 'some');
  const red5 = supplyVerdict(5, led('red'));
  near(red5.left, 3);
  near(red5.leftWorst, 2);
  assert.equal(red5.status, 'all');
  assert.equal(supplyVerdict(5, led('blue')).status, 'all');
  assert.equal(supplyVerdict(3.3, led('white')).status, 'none');
});

test('bridge rectifier: 12 V RMS gives 16.97 V peak, 14.97 V out with 1N4007, 15.77 V with 1N5819', () => {
  near(peakFromRms(12), 16.97);
  near(bridgePeakOut(12, 1.0), 14.97);
  near(bridgePeakOut(12, 0.6), 15.77);
  near(bridgePeakOut(24, 1.0), 31.94); // check question 3
  const top = bridgeAt(Math.PI / 2, { vf: 1.0 });
  near(top.out, 14.97);
  assert.equal(top.pair, 'pos');
  const bottom = bridgeAt((3 * Math.PI) / 2, { vf: 1.0 });
  near(bottom.out, 14.97);
  assert.equal(bottom.pair, 'neg');
  // near a zero crossing the input is below two diode drops and nothing conducts
  const zero = bridgeAt(0.05, { vf: 1.0 });
  assert.equal(zero.out, 0);
  assert.equal(zero.pair, 'none');
});

test('pin clamp: inside the rails nothing conducts; outside, a diode holds the pin one drop past the rail', () => {
  const ok = clampPin(3.3);
  assert.equal(ok.pin, 3.3);
  assert.equal(ok.current, 0);
  assert.equal(ok.diode, null);
  assert.equal(ok.inLimits, true);
  const high = clampPin(12);
  near(high.pin, 5.6);
  near(high.current * 1e3, 0.64); // (12 − 5.6) / 10 kΩ = 0.64 mA into the 5 V rail
  assert.equal(high.diode, 'top');
  assert.equal(high.inLimits, false); // 5.6 V is past the 5.5 V absolute maximum
  const low = clampPin(-3);
  near(low.pin, -0.6);
  near(low.current * 1e3, -0.24);
  assert.equal(low.diode, 'bottom');
  assert.equal(low.inLimits, false);
  assert.equal(clampPin(5.55).inLimits, false); // over the limit before the clamp even turns on
});

test('diode types are complete', () => {
  assert.equal(DIODE_TYPES.length, 6);
  for (const d of DIODE_TYPES) assert.ok(d.facts.length >= 2 && d.use && d.mark, d.id);
});
