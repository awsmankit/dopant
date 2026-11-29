// Data and maths for the "Reading datasheets" lessons. Pure, so it is unit-tested.
// Every number restates the chapter (src/content/reading-datasheets.md) and its sources:
// Microchip DS40002061B (ATmega328P, the rulers) and Vishay TLHR540x document 83012 Rev 2.7
// (the TLHR5400 red LED, the conditions table, the derating graph and the heat estimate).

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
    name: 'Current from one pin, for example into an LED',
    shortName: 'Current from one pin',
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
// The Vishay TLHR5400 red LED (document 83012, Rev 2.7, 2024). Absolute maximum ratings: DC forward
// current 30 mA and power 100 mW, both at Tamb <= 65 °C; junction 100 °C; RthJA 350 K/W. Optical and
// electrical characteristics at Tamb = 25 °C: VF 2 V typ, 3 V max at IF = 20 mA; luminous intensity
// 1.6 mcd min, 10 mcd typ at IF = 10 mA. Fig. 1 draws the current limit flat at 30 mA to 65 °C, then
// a straight line to 0 mA at 100 °C.

export const LED = {
  ifMax: 30, // mA, DC forward current, Tamb <= 65 °C
  tFlat: 65, // °C, the 30 mA (and 100 mW) limits hold up to here
  tjMax: 100, // °C, junction temperature
  pMax: 100, // mW, power dissipation, Tamb <= 65 °C
  rthJA: 350, // °C/W (K/W), junction to ambient
  vfTyp: 2, // V at 20 mA
  vfMax: 3, // V at 20 mA
};

/** Fig. 1: the highest allowed DC current in mA at air temperature `t` °C. */
export function ledMaxCurrent(t) {
  if (t <= LED.tFlat) return LED.ifMax;
  if (t >= LED.tjMax) return 0;
  return (LED.ifMax * (LED.tjMax - t)) / (LED.tjMax - LED.tFlat);
}

/** Fig. 1 read the other way: the hottest air in °C that still allows `i` mA (null above 30 mA). */
export function ledMaxTemp(i) {
  if (i > LED.ifMax + 1e-9) return null;
  return LED.tjMax - ((LED.tjMax - LED.tFlat) * i) / LED.ifMax;
}

/** Junction temperature in °C: air temperature plus RthJA × power (power in mW). */
export const ledJunction = (tAir, pmW) => tAir + (LED.rthJA * pmW) / 1000;

// The conditions lesson: three rows of the datasheet, each with its own conditions. `check` says
// whether the printed number applies to a circuit running `i` mA in air at `t` °C.
export const COND_ROWS = [
  {
    id: 'if',
    name: 'DC forward current',
    value: 'max 30 mA',
    cond: 'Tamb ≤ 65 °C',
    kind: 'absolute maximum',
    check(i, t) {
      if (t > LED.tFlat) {
        return { tone: 'warn', short: 'too hot for this row', text: `Your air is ${t} °C, above 65 °C, so 30 mA no longer applies. The derating graph (Fig. 1) allows only ${fmt1(ledMaxCurrent(t))} mA here.` };
      }
      if (i > LED.ifMax) return { tone: 'bad', short: 'over the limit', text: `The row applies, and ${i} mA is over its 30 mA. The LED may be damaged.` };
      return { tone: 'ok', short: 'applies', text: `The row applies: the air is at most 65 °C, and ${i} mA is inside 30 mA.` };
    },
  },
  {
    id: 'vf',
    name: 'Forward voltage',
    value: 'typ 2 V, max 3 V',
    cond: 'IF = 20 mA, Tamb = 25 °C',
    kind: 'typical and guaranteed',
    check(i, t) {
      const off = [i !== 20 && `${i} mA, not 20 mA`, t !== 25 && `${t} °C, not 25 °C`].filter(Boolean);
      if (!off.length) return { tone: 'ok', short: 'applies', text: 'Your circuit matches the test conditions, so 2 V typical and 3 V maximum apply as printed.' };
      return { tone: 'warn', short: 'other conditions', text: `Measured at 20 mA and 25 °C. You run ${off.join(' and ')}, so the printed numbers are not promised for your circuit.${i < 20 ? ' At less current an LED takes less voltage (Fig. 5), so 3 V is a sensible upper estimate, though not a promise.' : ''}` };
    },
  },
  {
    id: 'iv',
    name: 'Brightness (luminous intensity)',
    shortName: 'Brightness',
    value: 'min 1.6, typ 10 mcd',
    cond: 'IF = 10 mA, Tamb = 25 °C',
    kind: 'guaranteed and typical',
    check(i, t) {
      const off = [i !== 10 && `${i} mA, not 10 mA`, t !== 25 && `${t} °C, not 25 °C`].filter(Boolean);
      if (!off.length) return { tone: 'ok', short: 'applies', text: 'Your circuit matches the test conditions, so at least 1.6 mcd is promised.' };
      return { tone: 'warn', short: 'other conditions', text: `Measured at 10 mA and 25 °C. You run ${off.join(' and ')}, so the minimum is not promised for your circuit.${t > 25 ? ' The typical graph (Fig. 8) shows the LED dimmer when hot.' : ''}` };
    },
  },
];

function fmt1(v) {
  return Number(v.toFixed(1)).toString();
}
