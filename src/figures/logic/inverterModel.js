// Square-law DC model of a CMOS inverter for the inverter-vtc figure, with the chapter's example
// parameters (MSU ECE 410 notes): k'n = 140 µA/V², k'p = 60 µA/V², Vtn = 0.7 V, Vtp = −0.7 V, VDD = 3 V.
// No channel-length modulation, so the curve drops vertically at VM, as in the notes' DC analysis.

export const INV = { vdd: 3, vtn: 0.7, vtp: 0.7, kn: 140e-6, kpUnit: 60e-6 };

/** NMOS drain current and region for Vgs = vin, Vds = vout. */
export function nmos(vin, vout, p = INV) {
  const vov = vin - p.vtn;
  if (vov <= 0) return { i: 0, region: 'off' };
  if (vout >= vov) return { i: (p.kn / 2) * vov * vov, region: 'saturated' };
  return { i: p.kn * (vov * vout - (vout * vout) / 2), region: 'triode' };
}

/** PMOS drain current and region; ratio = Wp/Wn scales its strength. */
export function pmos(vin, vout, ratio, p = INV) {
  const kp = p.kpUnit * ratio;
  const vov = p.vdd - vin - p.vtp;
  const vsd = p.vdd - vout;
  if (vov <= 0) return { i: 0, region: 'off' };
  if (vsd >= vov) return { i: (kp / 2) * vov * vov, region: 'saturated' };
  return { i: kp * (vov * vsd - (vsd * vsd) / 2), region: 'triode' };
}

/** Switching threshold VM (Vout = Vin), from the closed form in the chapter. */
export function switchingThreshold(ratio, p = INV) {
  const r = Math.sqrt(p.kn / (p.kpUnit * ratio));
  return (p.vdd - p.vtp + p.vtn * r) / (1 + r);
}

/**
 * Output voltage for an input voltage: the Vout at which the NMOS and PMOS currents are equal
 * (bisection; NMOS current rises and PMOS current falls with Vout). At exactly VM any Vout between the
 * two saturation limits balances, and the midpoint is returned.
 */
export function vout(vin, ratio, p = INV) {
  let lo = 0;
  let hi = p.vdd;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    const d = nmos(vin, mid, p).i - pmos(vin, mid, ratio, p).i;
    if (d > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** The operating point: Vout, supply current and the two transistors' regions. */
export function operatingPoint(vin, ratio, p = INV) {
  const vm = switchingThreshold(ratio, p);
  const vo = Math.abs(vin - vm) < 1e-9 ? vm : vout(vin, ratio, p);
  const n = nmos(vin, vo, p);
  const pm = pmos(vin, vo, ratio, p);
  return { vin, vout: vo, current: n.i, n: n.region, p: pm.region };
}

/** The curve as [vin, vout] points, with the vertical drop at VM included. */
export function vtcCurve(ratio, steps = 600, p = INV) {
  const vm = switchingThreshold(ratio, p);
  const pts = [];
  for (let k = 0; k <= steps; k++) {
    const vin = (p.vdd * k) / steps;
    pts.push([vin, vout(vin, ratio, p)]);
  }
  // both saturated at VM: Vout spans from VM + Vtp... to VM - Vtn (the vertical segment)
  const upper = vm + p.vtp;
  const lower = vm - p.vtn;
  pts.push([vm, upper], [vm, lower]);
  pts.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  return pts;
}

/** VIL and VIH: the input voltages where the curve's slope is −1 (found numerically). */
export function unityGainPoints(ratio, p = INV) {
  const vm = switchingThreshold(ratio, p);
  const slope = (v) => {
    const h = 1e-5;
    return (vout(v + h, ratio, p) - vout(v - h, ratio, p)) / (2 * h);
  };
  const find = (a, b) => {
    // slope goes from above −1 to below −1 between a and b (or the reverse); bisect on slope + 1
    let lo = a;
    let hi = b;
    const sLo = slope(lo) + 1;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      if ((slope(mid) + 1) * sLo > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return { vil: find(p.vtn + 1e-6, vm - 1e-4), vih: find(vm + 1e-4, p.vdd - p.vtp - 1e-6) };
}

/** Region name for the band under the plot. */
export function regionOf(op) {
  if (op.n === 'off') return 1;
  if (op.p === 'off') return 5;
  if (op.n === 'saturated' && op.p === 'saturated') return 3;
  if (op.n === 'saturated') return 2;
  return 4;
}
