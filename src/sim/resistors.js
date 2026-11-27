// Standard resistor values and the 4-band colour code (IEC 60062).

// E12 series: the 12 base values sold in every resistor kit (±10%, and commonly at ±5%).
export const E12_BASE = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

// E12 values from 10 Ω to 10 kΩ, which covers every resistor used in Chapter 1.
export const E12_RANGE = (() => {
  const values = [];
  for (const decade of [1, 10, 100]) {
    for (const base of E12_BASE) values.push(base * decade);
  }
  values.push(10000);
  return values;
})();

export const BAND_COLORS = [
  { name: 'black', hex: '#1b1b1b' },
  { name: 'brown', hex: '#7a4a24' },
  { name: 'red', hex: '#c8102e' },
  { name: 'orange', hex: '#e8711c' },
  { name: 'yellow', hex: '#f2c500' },
  { name: 'green', hex: '#2e8b3a' },
  { name: 'blue', hex: '#2457b5' },
  { name: 'violet', hex: '#7b3fa0' },
  { name: 'grey', hex: '#8a8d91' },
  { name: 'white', hex: '#f4f4f0' },
];

export const GOLD = { name: 'gold', hex: '#c9a227' };

/**
 * 4-band code: first digit, second digit, multiplier (power of ten), tolerance.
 * Works for whole-number values of 10 Ω and above.
 */
export function colorBands(ohms) {
  if (!Number.isFinite(ohms) || ohms < 10) {
    throw new RangeError(`colorBands needs a value of 10 Ω or more, got ${ohms}`);
  }
  const digits = Math.round(ohms).toString();
  const first = Number(digits[0]);
  const second = Number(digits[1]);
  const multiplierPower = digits.length - 2;
  if (Number(digits.slice(2) || 0) !== 0) {
    throw new RangeError(`${ohms} Ω cannot be written with two significant digits`);
  }
  return [BAND_COLORS[first], BAND_COLORS[second], BAND_COLORS[multiplierPower], GOLD];
}

/** "220 Ω", "4.7 kΩ", "10 kΩ" */
export function formatOhms(ohms) {
  if (ohms === 0) return '0 Ω';
  if (ohms >= 1000) {
    const k = ohms / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kΩ`;
  }
  return `${ohms} Ω`;
}
