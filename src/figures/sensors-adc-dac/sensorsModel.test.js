import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LSB, CODES, adcCode, NTC_TABLE, ntcR, ntcRBeta, ntcT, dividerV, rFromCode, sourceR, thermistorChain,
  scaleFit, bestGain, tau, unsettled, settleErrorLsb, chargeShareV, chargeShareLsb, capV, T_SAMPLE,
} from './sensorsModel.js';

const r = (v, d) => Number(v.toFixed(d));

test('the Uno ADC: 1024 codes, 5 V / 1024 = 4.883 mV per step', () => {
  assert.equal(CODES, 1024);
  assert.equal(r(LSB * 1e3, 3), 4.883);
  assert.equal(adcCode(0), 0);
  assert.equal(adcCode(5), 1023); // clamps at the top code
  assert.equal(adcCode(2.93), 600); // 2.93 × 1024 / 5 = 600.06
  assert.equal(adcCode(5 * 1023 / 1024), 1023); // full scale is one LSB under VREF
});

test('thermistor table points give the chapter divider voltages and codes', () => {
  for (const [t, rr] of NTC_TABLE) assert.equal(r(ntcR(t), 1), rr); // interpolation passes through the table
  const at = (t) => thermistorChain(t);
  assert.equal(r(at(25).v, 6), 2.5);
  assert.equal(at(25).code, 512);
  assert.equal(r(at(0).v, 3), 3.825);
  assert.equal(at(0).code, 783);
  assert.equal(r(at(50).v, 3), 1.325);
  assert.equal(at(50).code, 271);
  assert.equal(r(at(85).v, 3), 0.483);
  assert.equal(at(85).code, 99);
  assert.equal(r(dividerV(10_000), 3), 2.5);
});

test('the beta equation: exact at 25 and 85 °C, 4 % high at 0 °C', () => {
  assert.equal(r(ntcRBeta(25), 6), 10_000);
  assert.equal(r(ntcRBeta(85), 1), 1070.3);
  assert.equal(Math.round(ntcRBeta(0) / 100) * 100, 33_900);
  assert.equal(Math.round(ntcRBeta(50)), 3563);
});

test('worked example: code 600 → 14 151 Ω → 17.4 °C', () => {
  assert.equal(Math.round(rFromCode(600)), 14_151);
  assert.equal(r(ntcT(rFromCode(600)), 1), 17.4);
  assert.equal(r(ntcT(10_000), 6), 25);
});

test('resolution near 25 °C is about 0.089 K per count; the beta equation reads 0.8 °C at 0 °C', () => {
  const c = thermistorChain(25);
  assert.ok(Math.abs(c.slope * 1e3 + 54.75) < 0.5); // about −54.75 mV per kelvin
  assert.equal(r(c.kPerCount, 3), 0.089);
  assert.equal(r(thermistorChain(0).tBack, 1), 0.8); // table resistance through the beta equation
});

test('the divider source resistance stays under 10 kΩ (7.65 kΩ at 0 °C, 634 Ω at 100 °C)', () => {
  assert.equal(Math.round(sourceR(32_554)), 7650);
  assert.equal(Math.round(sourceR(677.3)), 634);
  assert.equal(sourceR(10_000), 5000);
});

test('thermocouple scaling: 124 K per count unamplified, gain 91 fills the range', () => {
  const g1 = scaleFit(1);
  assert.equal(Math.round(g1.kPerCount), 124); // 4.883 mV / 39.48 µV/K
  assert.equal(g1.clipped, false);
  assert.equal(g1.codesUsed, 12); // 54.886 mV spans codes 0..11
  assert.equal(Math.round(bestGain()), 91);
  const g91 = scaleFit(91);
  assert.equal(g91.clipped, false);
  assert.equal(r(g91.top, 3), 4.995);
  const g200 = scaleFit(200);
  assert.equal(g200.clipped, true);
  assert.equal(r(g200.clipAt * 1e3, 1), 25.0); // sticks at 1023 above 25 mV from the sensor
});

test('source resistance against the 14 pF sampling capacitor (chapter table)', () => {
  assert.equal(r(tau(10e3) * 1e6, 2), 0.14);
  assert.equal(Math.round(T_SAMPLE / tau(10e3)), 86);
  assert.equal(r(unsettled(100e3) * 100, 3), 0.019);
  assert.equal(r(settleErrorLsb(100e3), 2), 0.19);
  assert.equal(Math.round(unsettled(1e6) * 100), 42);
  // check question 3: 250 kΩ leaves 3.2 %, about 33 LSB
  assert.equal(r(unsettled(250e3) * 100, 1), 3.2);
  assert.equal(Math.round(settleErrorLsb(250e3)), 33);
  assert.equal(r(capV(10e3, 1), 6), 5);
});

test('a 100 nF capacitor at the pin limits the step to 0.7 mV, 0.14 LSB', () => {
  assert.equal(r(chargeShareV() * 1e3, 1), 0.7);
  assert.equal(r(chargeShareLsb(), 2), 0.14);
});
