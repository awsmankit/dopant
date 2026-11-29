// Data and arithmetic for the "field guide to reading hardware drawings" figures. Every number here
// comes from the chapter text (src/content/reading-hardware-drawings.md) or its sources, and the tests
// in drawingsModel.test.js check them against the values the chapter prints.

// ---------------------------------------------------------------------------------------------------
// Active-low names. Marks listed in Wikipedia's "Active low" article: an overbar, a leading slash, an
// n prefix or suffix, a _B or _L suffix and a trailing #. A plain name is read as active high.

export const NOTATIONS = [
  { id: 'bar', base: 'CS', overbar: true, activeLow: true, mark: 'a line over the name' },
  { id: 'slash', base: '/CS', activeLow: true, mark: 'a leading slash' },
  { id: 'nprefix', base: 'nCS', activeLow: true, mark: 'a lower-case n in front' },
  { id: 'nsuffix', base: 'CS_n', activeLow: true, mark: 'an _n suffix' },
  { id: 'bsuffix', base: 'CS_B', activeLow: true, mark: 'a _B suffix' },
  { id: 'hash', base: 'CS#', activeLow: true, mark: 'a trailing #' },
  { id: 'plain', base: 'CS', activeLow: false, mark: 'no mark at all' },
];

export const SUPPLY = 3.3; // volts, the example system in the chapter

/** Is the signal doing its job (asserted)? `high` is true when the wire is at the supply voltage. */
export function isAsserted(high, activeLow) {
  return activeLow ? !high : high;
}

// ---------------------------------------------------------------------------------------------------
// Buses. `[msb:lsb]` is msb - lsb + 1 signals; n address lines select 2^n locations.

export function busWidth(msb, lsb = 0) {
  return Math.abs(msb - lsb) + 1;
}

export function addressable(lines) {
  return 2 ** lines;
}

// ---------------------------------------------------------------------------------------------------
// Reference designators: the letters the chapter's table lists (after Wikipedia's article, which notes
// that practice does not always follow IEEE 315 or ASME Y14.44).

export const DESIGNATOR_LETTERS = {
  R: 'resistor',
  C: 'capacitor',
  L: 'inductor',
  D: 'diode, including an LED',
  Q: 'transistor',
  U: 'integrated circuit',
  J: 'connector (jack side)',
  P: 'connector (plug side)',
  SW: 'switch or button',
  F: 'fuse',
  TP: 'test point',
  X: 'crystal or oscillator (X or Y, varies by company)',
};

/** Splits a designator such as "R12" or "TP1" into its letters and number. */
export function parseDesignator(ref) {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) return null;
  return { letters: m[1], number: Number(m[2]), part: DESIGNATOR_LETTERS[m[1]] ?? null };
}

// ---------------------------------------------------------------------------------------------------
// Units and prefixes.

export const PREFIXES = [
  { sym: 'p', exp: -12, name: 'pico' },
  { sym: 'n', exp: -9, name: 'nano' },
  { sym: 'µ', exp: -6, name: 'micro' },
  { sym: 'm', exp: -3, name: 'milli' },
  { sym: 'k', exp: 3, name: 'kilo' },
  { sym: 'M', exp: 6, name: 'mega' },
  { sym: 'G', exp: 9, name: 'giga' },
  { sym: 'T', exp: 12, name: 'tera' },
];

export const DATA_PREFIXES = ['k', 'M', 'G', 'T'];

/** Binary multiplier for a data prefix: Ki = 2^10, Mi = 2^20, Gi = 2^30, Ti = 2^40. */
export function binaryFactor(sym) {
  return 2 ** (10 * (DATA_PREFIXES.indexOf(sym) + 1));
}

export function decimalFactor(sym) {
  return 10 ** PREFIXES.find((p) => p.sym === sym).exp;
}

/** A size such as { n: 24, prefix: 'M', binary: true, unit: 'B' } as a number of bytes. */
export function toBytes({ n, prefix, binary, unit }) {
  const f = binary ? binaryFactor(prefix) : decimalFactor(prefix);
  return (n * f) / (unit === 'b' ? 8 : 1);
}

export function sizeLabel({ n, prefix, binary, unit }) {
  return `${n} ${prefix}${binary ? 'i' : ''}${unit}`;
}

/** Thousands separators, and up to `digits` decimals for small or fractional values. */
export function fmtCount(v, digits = 3) {
  if (Number.isInteger(v)) return v.toLocaleString('en-US');
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

// ---------------------------------------------------------------------------------------------------
// Vendor figures: the first Google TPU (Jouppi et al., ISCA 2017).

export const TPU = {
  macs: 256 * 256, // 65,536
  opsPerMac: 2,
  clockHz: 700e6,
  quotedPeak: 92, // TOPS, as the paper rounds it
  tdpW: 75,
  busyW: 40,
};

/** Peak = units × operations per unit × clock. */
export function peakOps(units, opsPerUnit, clockHz) {
  return units * opsPerUnit * clockHz;
}

export const TPU_PEAK_TOPS = peakOps(TPU.macs, TPU.opsPerMac, TPU.clockHz) / 1e12; // 91.75

// Measured TOPS for the six production workloads (the paper's performance-counter table), and what the
// paper blames for the gap: memory bandwidth for the first four, idle matrix-unit cycles for CNN1.
export const WORKLOADS = [
  { id: 'MLP0', tops: 12.3, limit: 'memory' },
  { id: 'MLP1', tops: 9.7, limit: 'memory' },
  { id: 'LSTM0', tops: 3.7, limit: 'memory' },
  { id: 'LSTM1', tops: 2.8, limit: 'memory' },
  { id: 'CNN0', tops: 86.0, limit: 'near peak' },
  { id: 'CNN1', tops: 14.1, limit: 'idle' },
];

export const TPU_MEAN_TOPS = 21.4; // the paper's mean of the six

/** Share of the 92 TOPS headline, as the chapter computes it. */
export function shareOfPeak(tops) {
  return tops / TPU.quotedPeak;
}
