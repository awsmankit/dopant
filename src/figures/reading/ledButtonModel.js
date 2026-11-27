// Model for the led-button-schematic figure: the chapter's worked example (reading-schematics), as a
// netlist with drawing geometry, plus the two currents the chapter computes.

export const SUPPLY = 5; // V, the board's 5V rail
export const R2_OHMS = 10_000; // pull-up
export const R1_OHMS = 330; // LED series resistor
export const LED_DROP = 2; // V, the chapter's rule of thumb for a red LED

/** Current through the pull-up R2: zero when SW1 is open, SUPPLY / R2 when pressed. */
export function pullUpCurrent(pressed) {
  return pressed ? SUPPLY / R2_OHMS : 0;
}

export function pullUpPower(pressed) {
  return pullUpCurrent(pressed) * SUPPLY;
}

/** LED current with D13 driven high: (5 V - 2 V) / 330 Ω. */
export function ledCurrent(d13High = true) {
  return d13High ? (SUPPLY - LED_DROP) / R1_OHMS : 0;
}

// Nets, exactly as the chapter's netlist lists them (order of pins as printed).
export const NETS = {
  '5V': { pins: ['U1.5V', 'R2.1'] },
  BTN: { pins: ['R2.2', 'SW1.1', 'U1.D2'] },
  GND: { pins: ['U1.GND', 'SW1.2', 'D1.K'] },
  LED_DRV: { pins: ['U1.D13', 'R1.1'] },
  LED_A: { pins: ['R1.2', 'D1.A'] },
};
export const NET_ORDER = ['5V', 'BTN', 'GND', 'LED_DRV', 'LED_A'];

/** Voltage on each net (relative to GND) for a given switch state, D13 held HIGH. */
export function netVoltage(net, { pressed }) {
  switch (net) {
    case '5V':
      return SUPPLY;
    case 'GND':
      return 0;
    case 'BTN':
      return pressed ? 0 : SUPPLY;
    case 'LED_DRV':
      return SUPPLY;
    case 'LED_A':
      return LED_DROP;
    default:
      return NaN;
  }
}

export function pinEntryCount() {
  return NET_ORDER.reduce((n, k) => n + NETS[k].pins.length, 0);
}

/** Which net is a pin on? */
export function netOfPin(pin) {
  return NET_ORDER.find((k) => NETS[k].pins.includes(pin)) ?? null;
}

// Drawing geometry (viewBox units). Wires per net as [x1, y1, x2, y2] segments, and pin positions.
export const WIRES = {
  '5V': [
    [90, 50, 340, 50],
    [140, 50, 140, 90],
    [340, 50, 340, 130],
  ],
  BTN: [
    [140, 150, 140, 270],
    [140, 220, 250, 220],
  ],
  GND: [
    [90, 380, 600, 380],
    [140, 330, 140, 380],
    [340, 310, 340, 380],
    [600, 320, 600, 380],
  ],
  LED_DRV: [[430, 220, 480, 220]],
  LED_A: [
    [540, 220, 600, 220],
    [600, 220, 600, 260],
  ],
};

export const PIN_POS = {
  'U1.5V': [340, 130],
  'R2.1': [140, 90],
  'R2.2': [140, 150],
  'SW1.1': [140, 270],
  'U1.D2': [250, 220],
  'U1.GND': [340, 310],
  'SW1.2': [140, 330],
  'D1.K': [600, 320],
  'U1.D13': [430, 220],
  'R1.1': [480, 220],
  'R1.2': [540, 220],
  'D1.A': [600, 260],
};

// T-junctions where a wire meets the middle of another: these get dots.
export const JUNCTIONS = [
  [140, 50, '5V'],
  [140, 220, 'BTN'],
  [140, 380, 'GND'],
  [340, 380, 'GND'],
];

/** Distance from point (px, py) to segment [x1, y1, x2, y2]. */
export function distToSegment(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** The net whose wire (or pin) is nearest the point, if within `radius`; otherwise null. */
export function netAt(px, py, wires = WIRES, radius = 14) {
  let best = null;
  let bestD = radius;
  for (const [net, segs] of Object.entries(wires)) {
    for (const s of segs) {
      const d = distToSegment(px, py, s);
      if (d <= bestD) {
        bestD = d;
        best = net;
      }
    }
  }
  return best;
}
