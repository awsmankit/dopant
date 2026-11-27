// Package data and pin layouts for the package-gallery figure. Pitches and pin-1 marks are the ones the
// reading-datasheets chapter gives; where the chapter gives no pitch, none is shown (`pitchMm: null`),
// and the drawing uses a typical value only to place the leads (`drawPitchMm`). Units: millimetres.

export const IN = 25.4; // mm per inch

export const PACKAGES = [
  {
    id: 'dip28',
    name: 'DIP-28',
    long: 'Dual in-line package, 28 pins',
    mount: 'Through-hole',
    pins: 28,
    pitchMm: 0.1 * IN,
    pitchText: '2.54 mm (0.1 in) pitch, rows 0.3 in apart',
    pin1: 'A notch at the pin 1 end (and often a dot beside pin 1).',
    note: 'Two parallel rows of pins that go through holes in the board. The ATmega328P comes in this 28-pin, 0.300 in wide version.',
    numbering: 'ccw',
  },
  {
    id: 'to92',
    name: 'TO-92',
    long: 'TO-92 transistor package',
    mount: 'Through-hole',
    pins: 3,
    pitchMm: null,
    pitchText: 'Pin order differs between parts: check the datasheet',
    pin1: 'No standard pin 1 mark: the flat face is the reference, and the datasheet gives the order.',
    note: 'A plastic half-cylinder with three leads, used for small transistors such as the 2N3904.',
    numbering: 'none',
  },
  {
    id: 'do35',
    name: 'DO-35',
    long: 'DO-35 axial diode',
    mount: 'Through-hole',
    pins: 2,
    pitchMm: null,
    pitchText: 'Two axial leads',
    pin1: 'A band marks the cathode end.',
    note: 'A small glass or plastic cylinder with a lead at each end, as on the 1N4148 small-signal diode.',
    numbering: 'none',
  },
  {
    id: 'soic8',
    name: 'SOIC-8',
    long: 'Small-outline IC, 8 leads',
    mount: 'Surface-mount',
    pins: 8,
    pitchMm: 1.27,
    pitchText: '1.27 mm pitch',
    pin1: 'A dot or a bevelled edge on the pin 1 side.',
    note: 'Like a small DIP, but its gull-wing leads bend out to sit on pads on the board surface.',
    numbering: 'ccw',
  },
  {
    id: 'tqfp32',
    name: 'TQFP-32',
    long: 'Thin quad flat package, 32 leads',
    mount: 'Surface-mount',
    pins: 32,
    pitchMm: null,
    drawPitchMm: 0.8,
    pitchText: 'Fine pitch: check the datasheet',
    pin1: 'A dot at the pin 1 corner.',
    note: 'Gull-wing leads on all four sides. The ATmega328P’s 32A package is a 32-lead TQFP.',
    numbering: 'ccw',
  },
  {
    id: 'qfn32',
    name: 'QFN-32',
    long: 'Quad flat no-leads, 32 pads',
    mount: 'Surface-mount',
    pins: 32,
    pitchMm: 0.5,
    pitchText: '0.50 mm pitch',
    pin1: 'A dot or chamfer at the pin 1 corner.',
    note: 'No leads at all: pads on the underside and edges, and a large metal pad in the middle for heat. On the ATmega328P’s 32M1-A the datasheet says to solder that pad to ground. Turn it over to see.',
    numbering: 'ccw',
  },
  {
    id: 'bga',
    name: 'BGA',
    long: 'Ball grid array',
    mount: 'Surface-mount',
    pins: 100,
    pitchMm: 0.8,
    pitchText: '0.8 mm pitch drawn (1.27 mm is also used)',
    pin1: 'A corner mark over ball A1.',
    note: 'Pads on the underside, each with a solder ball. The balls are named by row letter and column number (A1, A2 …), not counted round the edge. Turn it over to see them.',
    numbering: 'grid',
  },
];

/**
 * Pin centres of a dual-row package seen from above, notch end at -x. Pin 1 is at the notch end of the
 * row nearer the viewer (+z), pins run along that row to the far end, then back along the other row:
 * counter-clockwise as seen from above. Returns [{ n, x, z, side }] with side 'near' | 'far'.
 */
export function dualRowPins(n, pitch, rowGap) {
  const per = n / 2;
  const x0 = -((per - 1) * pitch) / 2;
  const out = [];
  for (let i = 0; i < per; i++) out.push({ n: i + 1, x: x0 + i * pitch, z: rowGap / 2, side: 'near' });
  for (let i = 0; i < per; i++) out.push({ n: per + i + 1, x: x0 + (per - 1 - i) * pitch, z: -rowGap / 2, side: 'far' });
  return out;
}

/**
 * Pin centres of a quad package seen from above, pin 1 at the top of the left side (the -x, -z corner):
 * down the left side, along the near side, up the right side, back along the far side (counter-clockwise).
 * `span` is the distance between opposite rows of pin centres.
 */
export function quadPins(n, pitch, span) {
  const per = n / 4;
  const a0 = -((per - 1) * pitch) / 2;
  const h = span / 2;
  const out = [];
  for (let i = 0; i < per; i++) out.push({ n: out.length + 1, x: -h, z: a0 + i * pitch, side: 'left' });
  for (let i = 0; i < per; i++) out.push({ n: out.length + 1, x: a0 + i * pitch, z: h, side: 'near' });
  for (let i = 0; i < per; i++) out.push({ n: out.length + 1, x: h, z: -a0 - i * pitch, side: 'right' });
  for (let i = 0; i < per; i++) out.push({ n: out.length + 1, x: -a0 - i * pitch, z: -h, side: 'far' });
  return out;
}

/** Ball centres of a square BGA, with names A1… (row letters skip I, O, Q, S, X, Z as JEDEC does). */
export function bgaBalls(count, pitch) {
  const letters = 'ABCDEFGHJKLMNPRTUVWY';
  const a0 = -((count - 1) * pitch) / 2;
  const out = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) out.push({ name: `${letters[r]}${c + 1}`, x: a0 + c * pitch, z: a0 + r * pitch });
  }
  return out;
}

/**
 * Signed area of the pin path as seen from above (screen X = x, screen Y = -z): positive means the
 * numbering runs counter-clockwise.
 */
export function signedArea(pins) {
  let s = 0;
  for (let i = 0; i < pins.length; i++) {
    const a = pins[i];
    const b = pins[(i + 1) % pins.length];
    s += a.x * -b.z - b.x * -a.z;
  }
  return s / 2;
}
