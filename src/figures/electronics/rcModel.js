// RC step response (capacitors chapter). v(t) = target + (v0 - target) e^(-t/τ), τ = R C.
export const RC_DEFAULT = { v: 5, r: 10e3, c: 100e-9 }; // the chapter's example: τ = 1 ms
export const RC_LIMITS = { rMin: 1e3, rMax: 1e6, cMin: 1e-9, cMax: 100e-6 };

export const timeConstant = (r, c) => r * c;

/** Capacitor voltage `t` seconds after the switch moves, starting at v0 and heading to target. */
export function stepResponse(t, v0, target, tau) {
  return target + (v0 - target) * Math.exp(-t / tau);
}

/** Fraction (0..1) of the gap covered after n time constants. */
export const fractionAfter = (n) => 1 - Math.exp(-n);

/** Time to cover a fraction x (0..1) of the gap: t = -τ ln(1 - x). */
export const timeToFraction = (x, tau) => -tau * Math.log(1 - x);

/** Points [[n, v], ...] for n = 0..nMax time constants. */
export function curvePoints(v0, target, nMax = 6, steps = 120) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const n = (nMax * i) / steps;
    pts.push([n, stepResponse(n, v0, target, 1)]);
  }
  return pts;
}

/** Charging current through R at time t (positive = into the capacitor). */
export const rcCurrent = (vSource, vCap, r) => (vSource - vCap) / r;
