// Maths for "The numbers of electronics". Every figure in this folder reads its numbers from here, and
// numbersModel.test.js checks them against values worked out by hand in the chapter.

// ---- 1. Prefixes and powers of ten (BIPM SI Brochure, 9th edition, Table 7) ----

/** The rungs of the prefix ladder, largest first. `exp` is the power of ten. */
export const PREFIXES = [
  { sym: 'G', name: 'giga', exp: 9, words: 'a thousand million' },
  { sym: 'M', name: 'mega', exp: 6, words: 'a million' },
  { sym: 'k', name: 'kilo', exp: 3, words: 'a thousand' },
  { sym: '', name: '(none)', exp: 0, words: 'one' },
  { sym: 'm', name: 'milli', exp: -3, words: 'a thousandth' },
  { sym: 'µ', name: 'micro', exp: -6, words: 'a millionth' },
  { sym: 'n', name: 'nano', exp: -9, words: 'a thousand-millionth' },
  { sym: 'p', name: 'pico', exp: -12, words: 'a million-millionth' },
];

const clean = (x, digits = 3) => Number(x.toPrecision(digits));

/** The power of ten of the prefix that leaves a number from 1 to 999. Clamped to the ladder (p to G). */
export function bestExp(value) {
  if (value === 0) return 0;
  const e = Math.floor(Math.log10(Math.abs(clean(value))) / 3) * 3;
  return Math.max(-12, Math.min(9, e));
}

export function prefixFor(exp) {
  return PREFIXES.find((p) => p.exp === exp);
}

/** 0.0139 -> { number: 13.9, sym: 'm', exp: -3 } */
export function withBestPrefix(value, digits = 3) {
  const exp = bestExp(value);
  return { number: clean(value / 10 ** exp, digits), sym: prefixFor(exp).sym, exp };
}

/** Scientific notation: 0.0139 -> { mantissa: 1.39, exp: -2 } (mantissa from 1 to just under 10). */
export function scientific(value, digits = 3) {
  if (value === 0) return { mantissa: 0, exp: 0 };
  let exp = Math.floor(Math.log10(Math.abs(value)));
  let mantissa = clean(value / 10 ** exp, digits);
  if (Math.abs(mantissa) >= 10) {
    mantissa = clean(mantissa / 10, digits);
    exp += 1;
  }
  return { mantissa, exp };
}

/** Plain decimal with no prefix, or null when it would need more than `maxDigits` digits. */
export function plainDecimal(value, digits = 3, maxDigits = 13) {
  const v = clean(value, digits);
  const exp = Math.floor(Math.log10(Math.abs(v)));
  const decimals = Math.max(0, digits - 1 - exp);
  const s = v.toFixed(Math.min(20, decimals));
  const digitCount = s.replace(/[^0-9]/g, '').length;
  if (digitCount > maxDigits) return null;
  const [int, frac] = s.split('.');
  const groupedInt = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${groupedInt}.${frac}` : groupedInt;
}

/** Human formatting with the best prefix: (0.0139, 'A') -> '13.9 mA' */
export function fmt(value, unit, digits = 3) {
  const { number, sym } = withBestPrefix(value, digits);
  return `${number} ${sym}${unit}`;
}

// Example quantities from the bench chapter (voltage-current-resistance) and a charger label.
export const LADDER_EXAMPLES = [
  { id: 'led', label: 'LED current', unit: 'A', value: 0.0139, note: '5 V, 220 Ω and a red LED' },
  { id: 'res', label: 'Resistor', unit: 'Ω', value: 10_000, note: 'brown, black, orange' },
  { id: 'charger', label: 'Charger current', unit: 'A', value: 2.22, note: 'a 20 W phone charger at 9 V' },
];

// ---- 2. Units inside a formula ----

/** Resistor values offered on the bench, 1, 2.2 and 4.7 in each decade from 100 Ω to 1 MΩ. */
export const R_STEPS = [100, 220, 470, 1e3, 2.2e3, 4.7e3, 10e3, 22e3, 47e3, 100e3, 220e3, 470e3, 1e6];

/**
 * The matching pair of units for Ohm's law at this resistance: volts ÷ ohms = amps, volts ÷ kilohms =
 * milliamps, volts ÷ megohms = microamps.
 */
export function unitPair(ohms) {
  if (ohms >= 1e6) return { rSym: 'MΩ', rScale: 1e6, iSym: 'µA', iScale: 1e-6 };
  if (ohms >= 1e3) return { rSym: 'kΩ', rScale: 1e3, iSym: 'mA', iScale: 1e-3 };
  return { rSym: 'Ω', rScale: 1, iSym: 'A', iScale: 1 };
}

/** I = V ÷ R, worked both ways: in base units and with the matching prefixed pair. */
export function ohmsLawWorking(volts, ohms) {
  const amps = volts / ohms;
  const pair = unitPair(ohms);
  return {
    amps,
    rInPair: clean(ohms / pair.rScale),
    iInPair: clean(amps / pair.iScale),
    pair,
    // Dividing by the bare number in the pair and calling the answer amps is wrong by this factor.
    mixUpFactor: 1 / pair.iScale,
  };
}

// ---- 3. Percent, ratios and tolerance (IEC 60062:2016, Table 1) ----

export const TOLERANCE_BANDS = [
  { id: 'gold', label: 'gold', pct: 5, colour: '#c9a233' },
  { id: 'silver', label: 'silver', pct: 10, colour: '#b9bec4' },
  { id: 'none', label: 'no band', pct: 20, colour: null },
  { id: 'brown', label: 'brown', pct: 1, colour: '#7a4a24' },
];

export function toleranceRange(nominal, pct) {
  return { low: nominal * (1 - pct / 100), high: nominal * (1 + pct / 100) };
}

/** How far a measured value is from the printed one, in percent of the printed one. */
export function percentOff(measured, nominal) {
  return ((measured - nominal) / nominal) * 100;
}

/** Current range through the resistor from a fixed voltage: the low resistance gives the high current. */
export function currentRange(volts, nominal, pct) {
  const { low, high } = toleranceRange(nominal, pct);
  const iNom = volts / nominal;
  return {
    low: volts / high,
    high: volts / low,
    lowPct: percentOff(volts / high, iNom),
    highPct: percentOff(volts / low, iNom),
  };
}

// ---- 4. Squares and square roots ----

/** Power turned into heat in a resistor: P = I² × R. */
export function powerFromCurrent(amps, ohms) {
  return amps * amps * ohms;
}

/** The current that makes a given power: I = √(P ÷ R). */
export function currentForPower(watts, ohms) {
  return Math.sqrt(watts / ohms);
}

// ---- 5. Graphs and log axes ----

/** Where a value sits along an axis, from 0 to 1, on a linear or a log axis. */
export function axisFraction(value, [min, max], log) {
  if (log) return (Math.log10(value) - Math.log10(min)) / (Math.log10(max) - Math.log10(min));
  return (value - min) / (max - min);
}

export function axisValue(fraction, [min, max], log) {
  if (log) return 10 ** (Math.log10(min) + fraction * (Math.log10(max) - Math.log10(min)));
  return min + fraction * (max - min);
}

// ---- 6. Closing a gap (exponential approach) ----

/** Fraction of the gap still left after t time constants: e^(−t). */
export function gapLeft(t) {
  return Math.exp(-t);
}

/** Fraction of the gap already closed after t time constants: 1 − e^(−t). */
export function gapClosed(t) {
  return 1 - Math.exp(-t);
}

// ---- 7. Decibels (NIST SP 811, section 8.7) ----

export const voltageRatio = (db) => 10 ** (db / 20);
export const powerRatio = (db) => 10 ** (db / 10);
export const dbFromVoltageRatio = (r) => 20 * Math.log10(r);
export const dbFromPowerRatio = (r) => 10 * Math.log10(r);

/** The landmarks worth remembering. */
export const DB_LANDMARKS = [
  { db: -40, say: 'voltage ÷ 100, power ÷ 10,000' },
  { db: -20, say: 'voltage ÷ 10, power ÷ 100' },
  { db: -6, say: 'voltage about halves, power about ÷ 4' },
  { db: -3, say: 'voltage × 0.707, power about halves' },
  { db: 0, say: 'no change' },
  { db: 3, say: 'voltage × 1.41, power about doubles' },
  { db: 6, say: 'voltage about doubles, power about × 4' },
  { db: 20, say: 'voltage × 10, power × 100' },
  { db: 40, say: 'voltage × 100, power × 10,000' },
];
