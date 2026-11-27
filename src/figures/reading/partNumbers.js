// Three part numbers decoded field by field, using only what the reading-datasheets chapter quotes from
// each maker's own documents (Murata reference sheet, Microchip DS40002061B ordering table, onsemi
// 2N3903/D ordering table).

/** Three-digit capacitance code in picofarads: "475" -> 47 x 10^5 pF. Returns farads. */
export function capCode(code) {
  const sig = Number(code.slice(0, 2));
  const exp = Number(code[2]);
  return sig * 10 ** exp * 1e-12;
}

export function formatFarads(f) {
  const units = [
    [1e-6, 'µF'],
    [1e-9, 'nF'],
    [1e-12, 'pF'],
  ];
  for (const [s, u] of units) if (f >= s * 0.9999) return `${Number((f / s).toPrecision(3))} ${u}`;
  return `${f} F`;
}

const MURATA = [
  { text: 'GRM', label: 'series', meaning: 'Chip monolithic ceramic capacitor.' },
  { text: '31', label: 'size', meaning: 'Length and width: 3.2 mm × 1.6 mm (±0.2 mm). The sheet also gives the EIA name, 1206.' },
  { text: 'C', label: 'thickness', meaning: 'Thickness: 1.6 mm ±0.2 mm.' },
  { text: 'R7', label: 'temperature', meaning: 'Temperature characteristic X7R: capacitance within −15 % to +15 % from −55 °C to 125 °C.' },
  { text: '1E', label: 'voltage', meaning: 'Rated voltage: DC 25 V.' },
  { text: '475', label: 'capacitance', meaning: `Value in picofarads: 47 × 10⁵ pF = ${formatFarads(capCode('475'))}.` },
  { text: 'K', label: 'tolerance', meaning: 'Tolerance ±10 % (M would be ±20 %).' },
  { text: 'A88', label: 'control code', meaning: "Murata's internal code. You do not need to decode it." },
  { text: 'L', label: 'packaging', meaning: 'On the full ordering code: 180 mm reel, 2000 pieces.', optional: true },
];

const ATMEGA_VARIANTS = {
  PU: { pkg: 'P', grade: 'U', reel: false },
  PN: { pkg: 'P', grade: 'N', reel: false },
  AU: { pkg: 'A', grade: 'U', reel: false },
  AUR: { pkg: 'A', grade: 'U', reel: true },
};

function atmegaFields(v) {
  const { pkg, grade, reel } = ATMEGA_VARIANTS[v];
  const f = [
    { text: 'ATmega328P', label: 'device', meaning: 'The device itself: the same datasheet covers the ATmega48A to 328P family, so read the right column.' },
    { text: '-', label: '', meaning: null, sep: true },
    {
      text: pkg,
      label: 'package',
      meaning: pkg === 'P' ? 'Package 28P3: 28-lead, 0.300 inch wide, skinny plastic dual in-line package (SPDIP).' : 'Package 32A: 32-lead thin quad flat package (TQFP).',
    },
    {
      text: grade,
      label: 'temperature',
      meaning: grade === 'U' ? 'Industrial range −40 °C to 85 °C (compare -PU and -PN in the ordering table).' : 'Industrial range −40 °C to 105 °C: the wider range for the same package.',
    },
  ];
  if (reel) f.push({ text: 'R', label: 'reel', meaning: 'Tape and reel (note 5 of the ordering table).' });
  return f;
}

const TRANSISTOR_VARIANTS = { bulk: { reel: false, g: false }, G: { reel: false, g: true }, RLRA: { reel: true, g: false }, RLRAG: { reel: true, g: true } };

function transistorFields(v) {
  const { reel, g } = TRANSISTOR_VARIANTS[v];
  const f = [
    { text: '2N', label: 'JEDEC', meaning: 'JEDEC numbering: the first digit counts p-n junctions. 1N is a diode, 2N (two junctions) is a transistor.' },
    { text: '3904', label: 'number', meaning: 'The registered number. Beyond the 2N, it carries no meaning of its own.' },
  ];
  if (reel) f.push({ text: 'RLRA', label: 'packing', meaning: 'Tape and reel.' });
  if (g) f.push({ text: 'G', label: 'lead-free', meaning: 'G means Pb-free.' });
  if (!reel && !g) f.push({ text: '', label: 'bulk', meaning: 'No suffix: bulk packing.', empty: true });
  return f;
}

export const PARTS = [
  { id: 'murata', maker: 'Murata ceramic capacitor', variants: null, fields: () => MURATA },
  { id: 'atmega', maker: 'Microchip microcontroller', variants: Object.keys(ATMEGA_VARIANTS), initial: 'PU', fields: atmegaFields },
  { id: 'transistor', maker: 'onsemi NPN transistor', variants: Object.keys(TRANSISTOR_VARIANTS), initial: 'RLRAG', fields: transistorFields },
];

/** The part number a set of fields spells (optional fields excluded). */
export function spell(fields) {
  return fields
    .filter((f) => !f.optional)
    .map((f) => f.text)
    .join('');
}
