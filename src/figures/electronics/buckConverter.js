// Ideal synchronous buck converter in continuous conduction (power supplies chapter), at the
// TPS62130 operating point the chapter computes: 12 V in, 3.3 V out, 2.2 µH, about 2.5 MHz, 22 µF.
//   D = Vout / Vin        ΔIL = Vout (1 - D) / (L f)
//   output ripple = capacitor (∫ (iL - Iout) dt / C) + ESR × (iL - Iout)
// ESR of 5 mΩ is the chapter's assumed value. Losses are ignored, so Vout = D × Vin exactly.
export const BUCK = { vin: 12, vout: 3.3, l: 2.2e-6, f: 2.5e6, cout: 22e-6, esr: 0.005, iout: 3 };

export const dutyCycle = (vout, vin) => vout / vin;

/** Peak-to-peak inductor ripple current for duty cycle d. */
export function rippleCurrent(d, vin, l, f) {
  return (d * vin * (1 - d)) / (l * f);
}

/** Smallest output capacitance for a target ripple, ignoring ESR (SLVA477C eq. 12). */
export const minOutputCap = (dIl, f, dV) => dIl / (8 * f * dV);

/**
 * One switching period sampled `n` times: t (s), switch-node voltage, inductor current and output
 * ripple (V, mean removed). Steady state, continuous conduction.
 */
export function buckPeriod({ d, vin, l, f, iout, cout, esr }, n = 200) {
  const T = 1 / f;
  const dI = rippleCurrent(d, vin, l, f);
  const iLow = iout - dI / 2;
  const t = [];
  const vsw = [];
  const il = [];
  for (let k = 0; k <= n; k++) {
    const tk = (k / n) * T;
    const on = tk < d * T;
    const i = on ? iLow + (dI * tk) / (d * T) : iLow + dI - (dI * (tk - d * T)) / ((1 - d) * T);
    t.push(tk);
    vsw.push(on ? vin : 0);
    il.push(i);
  }
  // capacitor voltage: integrate the current that the load does not take (trapezoid rule)
  const vc = [0];
  for (let k = 1; k <= n; k++) vc.push(vc[k - 1] + ((il[k] + il[k - 1]) / 2 - iout) * (T / n) / cout);
  const mean = vc.reduce((a, b) => a + b, 0) / vc.length;
  const ripple = vc.map((v, k) => v - mean + esr * (il[k] - iout));
  return { T, dI, vout: d * vin, peak: iout + dI / 2, t, vsw, il, ripple, ripplePP: Math.max(...ripple) - Math.min(...ripple), ccm: iout >= dI / 2 };
}
