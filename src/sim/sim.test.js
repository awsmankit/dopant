import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  solveCircuit,
  ledForwardVoltage,
  probeVoltage,
  LIMITS,
} from './ledCircuit.js';
import { colorBands, E12_RANGE, formatOhms } from './resistors.js';

const close = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: expected ${expected} ± ${tol}, got ${actual}`);

const base = { switchClosed: true, led: 'none' };

test("Ohm's law: 9 V across 1 kΩ gives exactly 9 mA", () => {
  const r = solveCircuit({ ...base, supplyVolts: 9, ohms: 1000 });
  close(r.current, 0.009, 1e-12, 'current');
  close(r.vResistor, 9, 1e-12, 'resistor voltage');
});

test('current is proportional to voltage at fixed resistance', () => {
  const i3 = solveCircuit({ ...base, supplyVolts: 3, ohms: 1000 }).current;
  const i6 = solveCircuit({ ...base, supplyVolts: 6, ohms: 1000 }).current;
  close(i6 / i3, 2, 1e-12, 'ratio');
});

test('2.2 kΩ at 6 V draws less than half the current of 1 kΩ', () => {
  const i1k = solveCircuit({ ...base, supplyVolts: 6, ohms: 1000 }).current;
  const i2k2 = solveCircuit({ ...base, supplyVolts: 6, ohms: 2200 }).current;
  assert.ok(i2k2 < i1k / 2);
  close(i2k2, 6 / 2200, 1e-12, 'current');
});

test('open switch: no current, and the full supply appears across the switch', () => {
  const r = solveCircuit({ ...base, supplyVolts: 9, ohms: 1000, switchClosed: false });
  assert.equal(r.current, 0);
  assert.equal(probeVoltage(r, 'P', 'A'), 9);
  assert.equal(probeVoltage(r, 'A', 'G'), 0);
});

test('LED model matches the datasheet: 1.9 V at 10 mA', () => {
  close(ledForwardVoltage(0.01), 1.9, 1e-9, 'VF at 10 mA');
});

test('LED model gives about 2.0 V at 20 mA (datasheet I-V curve)', () => {
  close(ledForwardVoltage(0.02), 2.0, 0.02, 'VF at 20 mA');
});

test('5 V, 220 Ω, red LED: about 14 mA, not the naive 22.7 mA', () => {
  const r = solveCircuit({ supplyVolts: 5, ohms: 220, switchClosed: true, led: 'forward' });
  assert.ok(r.current > 0.0135 && r.current < 0.0142, `got ${r.current}`);
  close(r.vResistor + r.vLed, 5, 1e-9, 'Kirchhoff voltage law');
  assert.equal(r.ledState, 'on');
});

test('reversed LED blocks current; the whole supply sits across it', () => {
  const r = solveCircuit({ supplyVolts: 9, ohms: 680, switchClosed: true, led: 'reverse' });
  assert.equal(r.current, 0);
  assert.equal(probeVoltage(r, 'B', 'G'), 9);
  assert.ok(r.warnings.includes('led-reverse-over-rating'), '9 V exceeds the 5 V reverse rating');
});

test('reversed LED at 5 V is within its reverse rating', () => {
  const r = solveCircuit({ supplyVolts: 5, ohms: 220, switchClosed: true, led: 'reverse' });
  assert.ok(!r.warnings.includes('led-reverse-over-rating'));
});

test('LED with no resistor on 5 V is destroyed', () => {
  const r = solveCircuit({ supplyVolts: 5, ohms: 0, switchClosed: true, led: 'forward' });
  assert.ok(r.current > LIMITS.ledDestroyCurrent);
  assert.equal(r.destroys.led, true);
});

test('blown LED is an open circuit', () => {
  const r = solveCircuit({ supplyVolts: 5, ohms: 220, switchClosed: true, led: 'forward', ledBlown: true });
  assert.equal(r.current, 0);
  assert.equal(r.ledState, 'blown');
});

test('LED above 30 mA but below the destroy level is flagged as over its rating', () => {
  const r = solveCircuit({ supplyVolts: 5, ohms: 82, switchClosed: true, led: 'forward' });
  assert.ok(r.current > LIMITS.ledMaxCurrent && r.current < LIMITS.ledDestroyCurrent, `got ${r.current}`);
  assert.ok(r.warnings.includes('led-over-rating'));
  assert.equal(r.destroys.led, false);
});

test('resistor power: 12 V across 100 Ω is 1.44 W, so a 1/4 W part burns', () => {
  const r = solveCircuit({ ...base, supplyVolts: 12, ohms: 100 });
  close(r.pResistor, 1.44, 1e-9, 'power');
  assert.equal(r.destroys.resistor, true);
});

test('resistor between 0.25 W and 1 W is flagged hot, not burnt', () => {
  const r = solveCircuit({ ...base, supplyVolts: 12, ohms: 330 });
  assert.ok(r.warnings.includes('resistor-hot'));
  assert.equal(r.destroys.resistor, false);
});

test('a bare wire across the supply is a short circuit', () => {
  const r = solveCircuit({ ...base, supplyVolts: 5, ohms: 0 });
  assert.equal(r.shortCircuit, true);
});

test('Chapter 1 challenge: 680 Ω on 9 V lands inside 9–11 mA', () => {
  const ok = solveCircuit({ supplyVolts: 9, ohms: 680, switchClosed: true, led: 'forward' }).current;
  assert.ok(ok >= 0.009 && ok <= 0.011, `680 Ω gave ${ok}`);
  for (const ohms of [470, 560, 820, 1000]) {
    const i = solveCircuit({ supplyVolts: 9, ohms, switchClosed: true, led: 'forward' }).current;
    assert.ok(i < 0.009 || i > 0.011, `${ohms} Ω should miss the window, gave ${i}`);
  }
});

test('colour bands follow IEC 60062', () => {
  const names = (o) => colorBands(o).map((b) => b.name).join(' ');
  assert.equal(names(10), 'brown black black gold');
  assert.equal(names(220), 'red red brown gold');
  assert.equal(names(680), 'blue grey brown gold');
  assert.equal(names(4700), 'yellow violet red gold');
  assert.equal(names(10000), 'brown black orange gold');
});

test('E12 range covers 10 Ω to 10 kΩ, and every value has a valid code', () => {
  assert.equal(E12_RANGE.length, 37);
  assert.equal(E12_RANGE[0], 10);
  assert.equal(E12_RANGE.at(-1), 10000);
  for (const v of E12_RANGE) colorBands(v);
});

test('formatOhms', () => {
  assert.equal(formatOhms(220), '220 Ω');
  assert.equal(formatOhms(4700), '4.7 kΩ');
  assert.equal(formatOhms(10000), '10 kΩ');
});
