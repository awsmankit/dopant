// Land patterns for the footprint-anatomy figure, in millimetres, y pointing down the page (top view).
// The chapter's numbers: QFN-32 body 5 x 5 mm with 0.5 mm pitch (ATmega328P 32M1-A), and an imperial
// 0603 resistor whose body is 0.06 x 0.03 in = 1.6 x 0.8 mm. Pad sizes, mask and paste margins and
// courtyard clearances are typical illustrative values, not taken from a datasheet.

export const QFN = {
  body: 5,
  pitch: 0.5,
  perSide: 8,
  padLength: 0.8, // along the pin direction (illustrative)
  padWidth: 0.25, // across (illustrative)
  padCentre: 2.45, // distance from the package centre to each pad centre (illustrative)
  exposedPad: 3.1, // centre ground pad (illustrative)
  maskMargin: 0.05, // mask opening grows this much on every side (illustrative)
  courtyardMargin: 0.4, // courtyard clearance beyond pads and body (illustrative)
};

export const R0603 = {
  body: [1.6, 0.8], // 0.06 x 0.03 in
  padCentre: 0.825, // each pad's distance from the centre (illustrative, typical library value)
  pad: [0.8, 0.95],
};

export const inchToMm = (inch) => inch * 25.4;

/** Pad centres and sizes of a QFN, numbered counter-clockwise from pin 1 as seen from above. */
export function qfnPads(q = QFN) {
  const pads = [];
  const n = q.perSide;
  const off = (i) => (i - (n - 1) / 2) * q.pitch;
  const c = q.padCentre;
  const along = (side, i) => {
    // side 0: left, top to bottom; 1: bottom, left to right; 2: right, bottom to top; 3: top, right to left
    if (side === 0) return { x: -c, y: off(i), w: q.padLength, h: q.padWidth };
    if (side === 1) return { x: off(i), y: c, w: q.padWidth, h: q.padLength };
    if (side === 2) return { x: c, y: -off(i), w: q.padLength, h: q.padWidth };
    return { x: -off(i), y: -c, w: q.padWidth, h: q.padLength };
  };
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < n; i++) pads.push({ pin: side * n + i + 1, side, ...along(side, i) });
  }
  return pads;
}

/** Outer extent (half-size) of the copper pattern, and the courtyard half-size around it. */
export function qfnExtent(q = QFN) {
  const copper = q.padCentre + q.padLength / 2;
  const outer = Math.max(copper, q.body / 2);
  return { copper, courtyard: outer + q.courtyardMargin };
}

/** Exposed-pad paste windows: the big pad's paste is split into a 2 x 2 grid of smaller openings. */
export function exposedPadPaste(q = QFN, grid = 2, coverage = 0.6) {
  const cell = q.exposedPad / grid;
  const s = cell * Math.sqrt(coverage);
  const out = [];
  for (let i = 0; i < grid; i++) {
    for (let j = 0; j < grid; j++) out.push({ x: -q.exposedPad / 2 + cell * (i + 0.5), y: -q.exposedPad / 2 + cell * (j + 0.5), s });
  }
  return out;
}

/**
 * Placing the part: `rotation` is the part's turn in quarter turns counter-clockwise (seen from above).
 * Returns the footprint pad that the part's pin 1 lands on (1 when the orientation is right).
 */
export function padUnderPin(pin, quarterTurnsCcw, q = QFN) {
  const total = q.perSide * 4;
  const shift = (((quarterTurnsCcw % 4) + 4) % 4) * q.perSide;
  return ((pin - 1 + shift) % total) + 1;
}

/** Is the dropped part close enough to snap onto the footprint centre? */
export const snaps = (dx, dy, tol = 0.6) => Math.hypot(dx, dy) <= tol;
