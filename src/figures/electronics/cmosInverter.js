// CMOS inverter with the long-channel square-law MOSFET model the transistors chapter gives:
//   triode      I = k (W/L) [ (Vgs - Vt) Vds - Vds²/2 ]
//   saturation  I = (k/2)(W/L) (Vgs - Vt)²
// plus a small channel-length modulation (1 + λ Vds) so the VTC has a finite slope at VM.
// Process numbers are ILLUSTRATIVE (the chapter gives none): VDD 1.8 V, |Vt| 0.45 V, electron to hole
// mobility ratio 2.5 (inside the chapter's "about 2 to 3").
export const CMOS = { vdd: 1.8, vtn: 0.45, vtp: 0.45, kn: 300e-6, mobilityRatio: 2.5, lambda: 0.1 };

function drain(k, vgs, vds, vt, lambda) {
  if (vgs <= vt || vds <= 0) return 0;
  const vov = vgs - vt;
  const clm = 1 + lambda * vds;
  return vds < vov ? k * (vov * vds - (vds * vds) / 2) * clm : (k / 2) * vov * vov * clm;
}

const modeOf = (vgs, vds, vt) => (vgs <= vt ? 'off' : vds < vgs - vt ? 'triode' : 'saturated');

/** Output voltage, supply current and each transistor's mode for an input voltage. wRatio = Wp / Wn. */
export function solveInverter(vin, wRatio, p = CMOS) {
  const kn = p.kn;
  const kp = (p.kn / p.mobilityRatio) * wRatio;
  const iN = (vo) => drain(kn, vin, vo, p.vtn, p.lambda);
  const iP = (vo) => drain(kp, p.vdd - vin, p.vdd - vo, p.vtp, p.lambda);
  let lo = 0;
  let hi = p.vdd;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (iN(mid) > iP(mid)) hi = mid; // NMOS pulls harder: output must be lower
    else lo = mid;
  }
  const vout = (lo + hi) / 2;
  return {
    vout,
    current: Math.max(iN(vout), iP(vout)),
    nmos: modeOf(vin, vout, p.vtn),
    pmos: modeOf(p.vdd - vin, p.vdd - vout, p.vtp),
  };
}

/** Switching threshold from the textbook formula (no channel-length modulation). */
export function switchingThreshold(wRatio, p = CMOS) {
  const r = Math.sqrt(wRatio / p.mobilityRatio); // sqrt(beta_p / beta_n)
  return (p.vtn + r * (p.vdd - p.vtp)) / (1 + r);
}

/** VTC samples and the derived numbers: VM (Vout = Vin), VIL and VIH (slope -1), noise margins. */
export function transferCurve(wRatio, steps = 360, p = CMOS) {
  const pts = [];
  for (let k = 0; k <= steps; k++) {
    const vin = (p.vdd * k) / steps;
    pts.push({ vin, ...solveInverter(vin, wRatio, p) });
  }
  let vm = 0;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1];
    const b = pts[k];
    if (a.vout - a.vin >= 0 && b.vout - b.vin < 0) {
      const t = (a.vout - a.vin) / (a.vout - a.vin - (b.vout - b.vin));
      vm = a.vin + t * (b.vin - a.vin);
    }
  }
  let vil = null;
  let vih = null;
  for (let k = 1; k < pts.length; k++) {
    const slope = (pts[k].vout - pts[k - 1].vout) / (pts[k].vin - pts[k - 1].vin);
    const mid = (pts[k].vin + pts[k - 1].vin) / 2;
    if (slope <= -1 && vil === null) vil = mid;
    if (slope <= -1) vih = mid;
  }
  const voh = pts[0].vout;
  const vol = pts[pts.length - 1].vout;
  const peakCurrent = Math.max(...pts.map((q) => q.current));
  return { pts, vm, vil, vih, voh, vol, nmh: voh - vih, nml: vil - vol, peakCurrent };
}
