// Characteristic impedance of board traces, using the approximate curve fits from the TI LVDS Owner's
// Manual quoted in the high-speed signal integrity chapter. All lengths in millimetres (any one unit
// works, since only ratios enter the formulas).

/** The chapter's worked example: 1 oz outer layer, εr = 4.2, H = 0.1 mm, pair W = 0.12, S = 0.15 mm. */
export const WORKED = { w: 0.12, s: 0.15, h: 0.1, t: 0.035, er: 4.2 };

/** Microstrip: Z0 = 87 / √(εr + 1.41) × ln[5.98 H / (0.8 W + T)]. */
export function microstripZ0({ w, h, t, er }) {
  return (87 / Math.sqrt(er + 1.41)) * Math.log((5.98 * h) / (0.8 * w + t));
}

/** Edge-coupled differential microstrip: Zdiff = 2 Z0 [1 − 0.48 e^(−0.96 S/H)]. */
export function diffMicrostrip({ w, s, h, t, er }) {
  return 2 * microstripZ0({ w, h, t, er }) * (1 - 0.48 * Math.exp((-0.96 * s) / h));
}

/** Coupling factor [1 − 0.48 e^(−0.96 S/H)] on its own, for the read-out. */
export const couplingFactor = ({ s, h }) => 1 - 0.48 * Math.exp((-0.96 * s) / h);

/**
 * Symmetric stripline, trace midway between two planes, each a height H from the trace, so the plane
 * spacing is B = 2H + T. TI LVDS Owner's Manual: Z0 = 60 / √εr × ln[4B / (0.67 π (0.8 W + T))].
 */
export function striplineZ0({ w, h, t, er }) {
  const b = 2 * h + t;
  return (60 / Math.sqrt(er)) * Math.log((4 * b) / (0.67 * Math.PI * (0.8 * w + t)));
}

/** Trace width that gives `target` ohms as a microstrip (bisection; Z0 falls as W grows). */
export function microstripWidthFor(target, { h, t, er }) {
  let lo = 1e-4;
  let hi = (5.98 * h - t) / 0.8 - 1e-6; // ln argument reaches 1 (Z0 = 0) here
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (microstripZ0({ w: mid, h, t, er }) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Widest trace the drawing allows at height h, keeping the log argument at 1.5 or more (Z0 well above 0). */
export const maxWidthFor = ({ h, t }) => ((5.98 * h) / 1.5 - t) / 0.8;
