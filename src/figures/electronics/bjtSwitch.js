// 2N3904 as a relay switch (transistors chapter): 12 V supply, 240 Ω coil, base driven with a set
// current. Every point comes from the project's DC solver and its 2N3904 Gummel-Poon model.
import { solveDC } from '../../sim/dc.js';

export const SWITCH = { vcc: 12, rl: 240 };
export const IB_RANGE = { min: 10e-6, max: 10e-3 };
export const IB_SERIES = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]; // mantissas for the base-current knob
export const FAMILY_IB = [50e-6, 100e-6, 150e-6, 200e-6, 250e-6, 300e-6];
export const VCE_SAT_LIMIT = 0.3; // V, datasheet maximum at IC = 50 mA, IB = 5 mA

/** Collector current of the transistor alone, at a fixed VCE and base current. */
export function collectorCurrent(ib, vce) {
  const r = solveDC([
    { id: 'V', type: 'vsource', a: 'c', b: '0', volts: vce },
    { id: 'I', type: 'isource', a: '0', b: 'b', amps: ib },
    { id: 'Q', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
  ]);
  return r.branches.Q.ic;
}

/** Output curve [[vce, ic], ...] for one base current. */
export function outputCurve(ib, vceMax = 12, steps = 60) {
  const pts = [];
  for (let k = 0; k <= steps; k++) {
    // denser near 0 V where the curve bends
    const vce = vceMax * (k / steps) ** 2;
    pts.push([vce, collectorCurrent(ib, vce)]);
  }
  return pts;
}

/** Operating point with the load: { ic, vce, vbe, power, gain, region }. */
export function operatingPoint(ib, { vcc, rl } = SWITCH) {
  const r = solveDC([
    { id: 'V', type: 'vsource', a: 'vcc', b: '0', volts: vcc },
    { id: 'RL', type: 'resistor', a: 'vcc', b: 'c', ohms: rl },
    { id: 'I', type: 'isource', a: '0', b: 'b', amps: ib },
    { id: 'Q', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
  ]);
  const q = r.branches.Q;
  const ic = Math.max(0, q.ic);
  const region = ic < 50e-6 ? 'cutoff' : q.vce <= VCE_SAT_LIMIT ? 'saturation' : 'active';
  return { ic, vce: q.vce, vbe: q.vbe, power: q.vce * ic, gain: ib > 0 ? ic / ib : 0, region, loadPower: ic * ic * rl };
}

/** Base current that puts the operating point at a chosen VCE on the load line (bisection). */
export function baseCurrentForVce(vce, sw = SWITCH) {
  let lo = Math.log10(IB_RANGE.min / 10);
  let hi = Math.log10(IB_RANGE.max);
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (operatingPoint(10 ** mid, sw).vce > vce) lo = mid;
    else hi = mid;
  }
  return 10 ** ((lo + hi) / 2);
}
