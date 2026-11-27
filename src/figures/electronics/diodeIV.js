// 1N4148 forward I-V curve as the diodes chapter builds it: a Shockley junction fitted to two
// datasheet readings (0.62 V at 1 mA, 0.72 V at 10 mA) plus about 0.6 Ω of bulk series resistance,
// and the whole curve moved left by 75 mV for a junction at 75 °C (about -1.5 mV/°C x 50 °C).
// Note: src/sim/dc.js carries the LTspice 1N4148 model (Is 2.52 nA, n 1.752, Rs 0.568 Ω), which gives
// about 0.58 V at 1 mA. This figure uses the chapter's own fit so it matches the printed numbers.
export const VT = 0.02585; // thermal voltage at 300 K, as the chapter quotes
export const DATASHEET = [
  { i: 1e-4, v: 0.5 },
  { i: 1e-3, v: 0.62 },
  { i: 1e-2, v: 0.72 },
  { i: 1e-1, v: 0.88 },
];
export const FIT = { n: 1.68, is: 0.63e-9, rs: 0.6 };
export const HOT_SHIFT = 0.075; // V, 75 °C versus 25 °C

const nVt = FIT.n * VT;

/** Voltage per decade of current for the ideal junction: n VT ln 10. */
export const voltsPerDecade = (n = FIT.n) => n * VT * Math.LN10;

/** Ideal junction current at voltage v (no series resistance). */
export function idealCurrent(v, shift = 0) {
  return FIT.is * Math.expm1((v + shift) / nVt);
}

/** Voltage needed for current i: junction + i Rs, minus the hot-junction shift. */
export function voltageAt(i, { rs = FIT.rs, shift = 0 } = {}) {
  return nVt * Math.log1p(i / FIT.is) + i * rs - shift;
}

/** Current at voltage v with series resistance (solved by bisection on log current). */
export function currentAt(v, opts = {}) {
  if (voltageAt(1e-12, opts) >= v) return Math.max(0, idealCurrent(v, opts.shift ?? 0));
  let lo = -12;
  let hi = 2;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (voltageAt(10 ** mid, opts) > v) hi = mid;
    else lo = mid;
  }
  return 10 ** ((lo + hi) / 2);
}
