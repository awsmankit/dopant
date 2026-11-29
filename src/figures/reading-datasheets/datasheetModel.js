// Data and maths for the "Reading datasheets" lessons. Pure, so it is unit-tested.
// Every number restates the chapter (src/content/reading-datasheets.md) and its sources:
// Microchip DS40002061B (ATmega328P) and onsemi 2N3903/2N3904 Rev 9.

// ---------------------------------------------------------------------------------------------------
// Four kinds of number: three rulers, each split into zones by the datasheet's own limits.
// Zone tones: 'ok' (design here), 'warn' (no promise), 'bad' (damage, or a budget that is too small),
// 'grey' (outside anything the datasheet describes). `short` names a zone where space is tight.

export const GRADE_ROWS = [
  {
    id: 'vcc',
    name: 'Supply voltage, VCC',
    unit: 'V',
    min: 0,
    max: 7,
    step: 0.1,
    start: 5,
    ticks: [0, 1.8, 3.3, 5, 5.5, 6, 7],
    zones: [
      { from: 0, to: 1.8, tone: 'grey', short: 'too low', label: 'too low', title: 'Below the operating range', text: 'The datasheet describes nothing down here. The part may not run at all.' },
      { from: 1.8, to: 5.5, tone: 'ok', short: 'recommended', label: 'recommended: 1.8 V to 5.5 V', title: 'Recommended operating conditions', text: 'Design inside this range. The guaranteed tables are measured here.' },
      { from: 5.5, to: 6.0, tone: 'warn', short: 'no promise', label: '', title: 'Above the operating range, below the absolute maximum', text: 'It may survive, but working is "not implied": none of the tables applies.' },
      { from: 6.0, to: 7, tone: 'bad', short: 'damage', label: 'damage', title: 'Beyond the absolute maximum (6.0 V)', text: 'A stress limit. Beyond it the part may be permanently damaged.' },
    ],
  },
  {
    id: 'pin',
    name: 'Current from one I/O pin',
    unit: 'mA',
    min: 0,
    max: 50,
    step: 1,
    start: 14,
    ticks: [0, 10, 20, 30, 40, 50],
    zones: [
      { from: 0, to: 20, tone: 'ok', short: 'specified', label: 'specified', title: 'Inside the test condition', text: 'The output voltage is specified up to 20 mA at VCC = 5 V.' },
      { from: 20, to: 40, tone: 'warn', short: 'not ensured', label: 'not ensured', title: 'Above the test condition', text: 'Pins are "not ensured" above 20 mA: the output voltage can leave its specification.' },
      { from: 40, to: 50, tone: 'bad', short: 'damage', label: 'damage', title: 'Beyond the absolute maximum (40 mA)', text: '40 mA is a stress rating, not a drive capability. Beyond it the pin may be damaged.' },
    ],
  },
  {
    id: 'icc',
    name: 'Your supply-current budget (8 MHz, 5 V)',
    shortName: 'Current budget, 8 MHz at 5 V',
    unit: 'mA',
    min: 0,
    max: 12,
    step: 0.1,
    start: 4,
    ticks: [0, 2, 4, 6, 8, 10, 12],
    marks: [
      { v: 5.2, label: 'typ 5.2' },
      { v: 9, label: 'max 9' },
    ],
    zones: [
      { from: 0, to: 5.2, tone: 'bad', short: 'too small', label: 'too small', title: 'Below even the typical value', text: 'A typical part at 25 °C draws 5.2 mA. This budget is too small even for that.' },
      { from: 5.2, to: 9, tone: 'warn', short: 'some parts exceed', label: 'some parts exceed', title: 'Between typical and maximum', text: 'A typical part fits, but the maximum is 9 mA, so some parts will draw more than you planned.' },
      { from: 9, to: 12, tone: 'ok', short: 'every part fits', label: 'every part fits', title: 'At or above the maximum', text: 'Every part fits: the 9 mA maximum is a test limit in production.' },
    ],
  },
];

const TONE_RANK = { ok: 0, warn: 1, bad: 2, grey: 3 };

/** The zone a value falls in. On a boundary the more favourable zone wins (5.5 V is still recommended). */
export function zoneAt(row, value) {
  const hits = row.zones.filter((z) => value >= z.from - 1e-9 && value <= z.to + 1e-9);
  if (!hits.length) return value < row.min ? row.zones[0] : row.zones[row.zones.length - 1];
  return hits.reduce((best, z) => (TONE_RANK[z.tone] < TONE_RANK[best.tone] ? z : best));
}

/** Clamp to the row's range and snap to its step. */
export function snap(row, value) {
  const v = Math.min(row.max, Math.max(row.min, value));
  return Number((Math.round(v / row.step) * row.step).toFixed(3));
}

// ---------------------------------------------------------------------------------------------------
// A number comes with its conditions: the 2N3904's DC current gain, one table row per collector
// current (onsemi Rev 9, all at VCE = 1.0 V and TA = 25 °C, pulse test per note 2).

export const HFE_ROWS = [
  { ic: 0.1, min: 40, max: null },
  { ic: 1, min: 70, max: null },
  { ic: 10, min: 100, max: 300 },
  { ic: 50, min: 60, max: null },
  { ic: 100, min: 30, max: null },
];

/** Is a gain of `need` guaranteed at this table row? Only the minimum is a promise. */
export const hfeGuaranteed = (row, need) => row.min >= need;

/** The rows at which a circuit that needs `need` is guaranteed to work. */
export const rowsThatMeet = (need) => HFE_ROWS.filter((r) => hfeGuaranteed(r, need));

// ---------------------------------------------------------------------------------------------------
// Read a limit off a graph: the ATmega328P speed grade (DS40002061B Figure 29-1), linear between
// 1.8 V and 2.7 V and between 2.7 V and 4.5 V, flat at 20 MHz to 5.5 V.

export const SPEED_POINTS = [
  { v: 1.8, f: 4 },
  { v: 2.7, f: 10 },
  { v: 4.5, f: 20 },
  { v: 5.5, f: 20 },
];
export const VCC_MIN = 1.8;
export const VCC_MAX = 5.5;

/** Highest guaranteed clock in MHz at supply `v` volts, or 0 outside the 1.8 V to 5.5 V range. */
export function maxFreq(v) {
  if (v < VCC_MIN - 1e-9 || v > VCC_MAX + 1e-9) return 0;
  for (let i = 1; i < SPEED_POINTS.length; i++) {
    const a = SPEED_POINTS[i - 1];
    const b = SPEED_POINTS[i];
    if (v <= b.v + 1e-9) return a.f + ((v - a.v) / (b.v - a.v)) * (b.f - a.f);
  }
  return SPEED_POINTS[SPEED_POINTS.length - 1].f;
}

/** Lowest supply in volts that allows a clock of `f` MHz, or Infinity above 20 MHz. */
export function minVcc(f) {
  if (f <= SPEED_POINTS[0].f) return VCC_MIN;
  for (let i = 1; i < SPEED_POINTS.length; i++) {
    const a = SPEED_POINTS[i - 1];
    const b = SPEED_POINTS[i];
    if (f <= b.f + 1e-9 && b.f > a.f) return a.v + ((f - a.f) / (b.f - a.f)) * (b.v - a.v);
  }
  return Infinity;
}

/** Verdict for running at `f` MHz from `v` volts. */
export function speedVerdict(v, f) {
  if (v < VCC_MIN - 1e-9 || v > VCC_MAX + 1e-9) return { ok: false, why: 'supply' };
  if (f > maxFreq(v) + 1e-9) return { ok: false, why: 'clock' };
  return { ok: true, why: null };
}
