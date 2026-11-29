import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PREFIXES,
  bestExp,
  withBestPrefix,
  scientific,
  plainDecimal,
  fmt,
  R_STEPS,
  unitPair,
  ohmsLawWorking,
  TOLERANCE_BANDS,
  toleranceRange,
  percentOff,
  currentRange,
  powerFromCurrent,
  currentForPower,
  axisFraction,
  axisValue,
  gapLeft,
  gapClosed,
  voltageRatio,
  powerRatio,
  dbFromVoltageRatio,
  dbFromPowerRatio,
} from './numbersModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} is not within ${tol} of ${b}`);

test('the prefix ladder matches the SI Brochure, Table 7', () => {
  const table = { G: 9, M: 6, k: 3, '': 0, m: -3, µ: -6, n: -9, p: -12 };
  assert.equal(PREFIXES.length, 8);
  for (const p of PREFIXES) assert.equal(p.exp, table[p.sym], p.name);
  // Every rung is a thousand times the one below.
  for (let i = 1; i < PREFIXES.length; i++) assert.equal(PREFIXES[i - 1].exp - PREFIXES[i].exp, 3);
});

test('the best prefix leaves a number from 1 to 999', () => {
  assert.deepEqual(withBestPrefix(0.0139), { number: 13.9, sym: 'm', exp: -3 });
  assert.deepEqual(withBestPrefix(10_000), { number: 10, sym: 'k', exp: 3 });
  assert.deepEqual(withBestPrefix(2.22), { number: 2.22, sym: '', exp: 0 });
  assert.deepEqual(withBestPrefix(4.7e3), { number: 4.7, sym: 'k', exp: 3 });
  assert.equal(bestExp(999.9e-6), -3); // rounds to 1.00 m, not 1000 µ
  assert.equal(fmt(0.0139, 'A'), '13.9 mA');
  assert.equal(fmt(1e6, 'Ω'), '1 MΩ');
  assert.equal(fmt(9e-6, 'A'), '9 µA');
});

test('scientific notation and plain decimals', () => {
  assert.deepEqual(scientific(4.7e3), { mantissa: 4.7, exp: 3 });
  assert.deepEqual(scientific(0.0139), { mantissa: 1.39, exp: -2 });
  assert.deepEqual(scientific(9.999), { mantissa: 1, exp: 1 }); // rounds up to 1.00 × 10¹
  assert.equal(plainDecimal(0.0139), '0.0139');
  assert.equal(plainDecimal(10_000), '10,000');
  assert.equal(plainDecimal(1e-12), null); // too many zeros to write
});

test('units inside a formula: the bench chapter numbers', () => {
  // 9 V across 1 kΩ is 9 mA.
  const a = ohmsLawWorking(9, 1000);
  assert.equal(a.iInPair, 9);
  assert.equal(a.pair.iSym, 'mA');
  // 9 V across 4.7 kΩ: 0.00191 A, or 1.91 mA.
  const b = ohmsLawWorking(9, 4700);
  near(b.amps, 0.00191, 0.000005);
  assert.equal(b.iInPair, 1.91);
  assert.equal(b.mixUpFactor, 1000);
  // 9 V across 1 MΩ is 9 µA; across 470 Ω it is 0.0191 A.
  assert.equal(ohmsLawWorking(9, 1e6).iInPair, 9);
  assert.equal(ohmsLawWorking(9, 1e6).pair.iSym, 'µA');
  assert.equal(ohmsLawWorking(9, 470).iInPair, 0.0191);
  assert.equal(unitPair(470).rSym, 'Ω');
  // The bench challenge: 7.1 V ÷ 10 mA. In base units 7.1 ÷ 0.010 = 710 Ω; with the pair, 0.71 kΩ.
  near(7.1 / 0.01, 710, 1e-9);
  assert.equal(R_STEPS[0], 100);
  assert.equal(R_STEPS.at(-1), 1e6);
});

test('tolerance: 10 kΩ ±5 % from a 9 V battery', () => {
  const gold = TOLERANCE_BANDS.find((b) => b.id === 'gold');
  assert.equal(gold.pct, 5); // IEC 60062 Table 1
  assert.equal(TOLERANCE_BANDS.find((b) => b.id === 'silver').pct, 10);
  assert.equal(TOLERANCE_BANDS.find((b) => b.id === 'none').pct, 20);
  assert.equal(TOLERANCE_BANDS.find((b) => b.id === 'brown').pct, 1);
  const r = toleranceRange(10_000, 5);
  near(r.low, 9500, 1e-9);
  near(r.high, 10_500, 1e-9);
  near(percentOff(9830, 10_000), -1.7, 1e-9);
  const i = currentRange(9, 10_000, 5);
  near(i.low * 1000, 0.857, 0.0005);
  near(i.high * 1000, 0.947, 0.0005);
  near(i.lowPct, -4.76, 0.005);
  near(i.highPct, 5.26, 0.005);
  // ±20 %: 8 kΩ to 12 kΩ gives 1.125 mA (+25 %) to 0.75 mA (−16.7 %).
  const wide = currentRange(9, 10_000, 20);
  near(wide.highPct, 25, 1e-9);
  near(wide.lowPct, -16.67, 0.005);
});

test('squares: the 220 Ω resistor in the LED circuit', () => {
  near(powerFromCurrent(0.0139, 220) * 1000, 42.5, 0.05); // 42.5 mW
  near(3.06 * 0.0139 * 1000, 42.5, 0.05); // the same, from P = V × I on the bench
  near(powerFromCurrent(0.0278, 220) / powerFromCurrent(0.0139, 220), 4, 1e-9); // double I, four times P
  near(currentForPower(0.25, 220) * 1000, 33.7, 0.05); // the ¼ W limit
  near(powerFromCurrent(0.0139 * Math.SQRT2, 220) / powerFromCurrent(0.0139, 220), 2, 1e-9);
  near(Math.SQRT2, 1.414, 0.0005);
  near(1 / Math.SQRT2, 0.707, 0.0005);
});

test('log and linear axes', () => {
  const span = [100, 1e6];
  // On a log axis each ×10 is the same step: four decades, a quarter each.
  near(axisFraction(1e3, span, true), 0.25, 1e-12);
  near(axisFraction(10e3, span, true), 0.5, 1e-12);
  // On a linear axis 10 kΩ sits under 1 % of the way along.
  assert.ok(axisFraction(10e3, span, false) < 0.01);
  near(axisValue(0.5, span, true), 10e3, 1e-6);
  near(axisValue(axisFraction(4700, span, false), span, false), 4700, 1e-6);
});

test('closing a gap: 63.2 % per time constant', () => {
  near(gapClosed(1) * 100, 63.2, 0.05);
  near(gapClosed(2) * 100, 86.5, 0.05);
  near(gapClosed(3) * 100, 95.0, 0.05);
  near(gapClosed(4) * 100, 98.2, 0.05);
  near(gapClosed(5) * 100, 99.3, 0.05);
  // Each step leaves 36.8 % of what was left before.
  for (let n = 1; n <= 5; n++) near(gapLeft(n) / gapLeft(n - 1), 0.368, 0.0005);
});

test('decibels: 20 log for voltage, 10 log for power', () => {
  near(dbFromVoltageRatio(2), 6.02, 0.005);
  assert.equal(dbFromVoltageRatio(10), 20);
  assert.equal(dbFromPowerRatio(10), 10);
  near(dbFromPowerRatio(2), 3.01, 0.005);
  near(dbFromVoltageRatio(1 / Math.SQRT2), -3.01, 0.005);
  near(voltageRatio(-3), 0.708, 0.0005);
  near(powerRatio(-3), 0.501, 0.0005);
  near(voltageRatio(26), 20, 0.05); // 20 dB + 6 dB: ×10 × ×2
  assert.equal(voltageRatio(40), 100);
  assert.equal(powerRatio(20), 100);
});
