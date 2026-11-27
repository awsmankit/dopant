import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ohms, amps, volts, watts, farads, seconds } from './format.js';

test('formats match how the chapters print values', () => {
  assert.equal(ohms(15000), '15 kΩ');
  assert.equal(ohms(1e6), '1 MΩ');
  assert.equal(ohms(330), '330 Ω');
  assert.equal(amps(0.00048), '0.48 mA');
  assert.equal(amps(0.05), '50 mA');
  assert.equal(amps(6e-6), '6 µA');
  assert.equal(volts(4.8), '4.80 V');
  assert.equal(watts(0.003456), '3.46 mW');
  assert.equal(farads(1e-7), '100 nF');
  assert.equal(seconds(0.00092), '920 µs');
});
