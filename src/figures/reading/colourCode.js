// Resistor colour code, IEC 60062:2016 Table 1 and Clause 3.3 (see docs/facts-research.md section 5).
// digit: significant figure; exp: multiplier as a power of ten; tol: tolerance in ± percent.
export const COLOURS = {
  none: { label: 'none', hex: null, digit: null, exp: null, tol: 20 },
  pink: { label: 'pink', hex: '#f2a0b6', digit: null, exp: -3, tol: null },
  silver: { label: 'silver', hex: '#b9bec5', digit: null, exp: -2, tol: 10 },
  gold: { label: 'gold', hex: '#c9a227', digit: null, exp: -1, tol: 5 },
  black: { label: 'black', hex: '#1b1b1b', digit: 0, exp: 0, tol: null },
  brown: { label: 'brown', hex: '#7a4a24', digit: 1, exp: 1, tol: 1 },
  red: { label: 'red', hex: '#c8102e', digit: 2, exp: 2, tol: 2 },
  orange: { label: 'orange', hex: '#e8711c', digit: 3, exp: 3, tol: 0.05 },
  yellow: { label: 'yellow', hex: '#f2c500', digit: 4, exp: 4, tol: 0.02 },
  green: { label: 'green', hex: '#2e8b3a', digit: 5, exp: 5, tol: 0.5 },
  blue: { label: 'blue', hex: '#2457b5', digit: 6, exp: 6, tol: 0.25 },
  violet: { label: 'violet', hex: '#7b3fa0', digit: 7, exp: 7, tol: 0.1 },
  grey: { label: 'grey', hex: '#8a8d91', digit: 8, exp: 8, tol: 0.01 },
  white: { label: 'white', hex: '#f4f4f0', digit: 9, exp: 9, tol: null },
};

// Table order as the chapter prints it (pink is new in the 2016 edition; the chapter's table omits it).
export const TABLE_ORDER = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white', 'gold', 'silver', 'pink', 'none'];

/** The role of each band for a 3-, 4- or 5-band resistor. */
export function roles(count) {
  if (count === 3) return ['digit', 'digit', 'mult'];
  if (count === 4) return ['digit', 'digit', 'mult', 'tol'];
  if (count === 5) return ['digit', 'digit', 'digit', 'mult', 'tol'];
  throw new RangeError(`unsupported band count ${count}`);
}

export const ROLE_NAME = { digit: 'digit', mult: 'multiplier', tol: 'tolerance' };

/** Colours allowed for a role. */
export function allowed(role) {
  return TABLE_ORDER.filter((c) => c !== 'none' && COLOURS[c][role === 'digit' ? 'digit' : role === 'mult' ? 'exp' : 'tol'] !== null);
}

/**
 * Decode bands read left to right. Returns { ok, digits, exp, ohms, tol, error, badBand }.
 * A 3-band resistor has no tolerance band and is ±20 %.
 */
export function decode(bands) {
  const r = roles(bands.length);
  let digits = 0;
  let nDigits = 0;
  let exp = null;
  let tol = 20;
  for (let i = 0; i < bands.length; i++) {
    const c = COLOURS[bands[i]];
    if (!c) return { ok: false, error: `unknown colour ${bands[i]}`, badBand: i };
    if (r[i] === 'digit') {
      if (c.digit === null) return { ok: false, error: `${c.label} has no digit, so it cannot be band ${i + 1}`, badBand: i };
      digits = digits * 10 + c.digit;
      nDigits++;
    } else if (r[i] === 'mult') {
      if (c.exp === null) return { ok: false, error: `${c.label} is not a multiplier`, badBand: i };
      exp = c.exp;
    } else {
      if (c.tol === null) return { ok: false, error: `${c.label} is not used as a tolerance`, badBand: i };
      tol = c.tol;
    }
  }
  const ohms = Number((digits * 10 ** exp).toPrecision(12));
  return { ok: true, digits, nDigits, exp, ohms, tol };
}

/** "750 kΩ", "4.7 kΩ", "0.47 Ω", "1.39 MΩ" */
export function formatOhms(ohms) {
  const units = [
    [1e9, 'GΩ'],
    [1e6, 'MΩ'],
    [1e3, 'kΩ'],
    [1, 'Ω'],
  ];
  for (const [scale, u] of units) {
    if (Math.abs(ohms) >= scale || scale === 1) return `${Number((ohms / scale).toPrecision(4))} ${u}`;
  }
  return `${ohms} Ω`;
}

export function formatTol(tol) {
  return `±${tol} %`;
}

/** The decode line, e.g. "75 × 10^4 = 750 kΩ ±5 %" (returned as parts so the figure can superscript). */
export function decodeLine(d) {
  return { digits: String(d.digits).padStart(d.nDigits, '0'), exp: d.exp, value: formatOhms(d.ohms), tol: formatTol(d.tol) };
}

/** Lowest and highest value allowed by the tolerance. */
export function range(d) {
  const lo = d.ohms * (1 - d.tol / 100);
  const hi = d.ohms * (1 + d.tol / 100);
  return [Number(lo.toPrecision(6)), Number(hi.toPrecision(6))];
}

// The chapter's worked examples (and the standard's 3-band example).
export const EXAMPLES = [
  { id: 'ex1', bands: ['violet', 'green', 'yellow', 'gold'], label: '750 kΩ' },
  { id: 'ex2', bands: ['brown', 'black', 'orange', 'gold'], label: '10 kΩ' },
  { id: 'ex3', bands: ['yellow', 'violet', 'red', 'gold'], label: '4.7 kΩ' },
  { id: 'ex4', bands: ['red', 'yellow', 'white', 'orange', 'brown'], label: '249 kΩ (5 bands)' },
  { id: 'ex5', bands: ['blue', 'grey', 'red'], label: '6.8 kΩ (3 bands)' },
];
