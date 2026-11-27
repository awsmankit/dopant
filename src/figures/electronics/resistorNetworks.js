// Models for the series-parallel chapter's schematics. Every number comes from the project's DC solver
// (src/sim/dc.js), so the figures show what the circuit really does, not a re-derived formula.
import { solveDC } from '../../sim/dc.js';

export const DIVIDER_DEFAULT = { vin: 12, r1: 15000, r2: 10000 };
export const MIXED_DEFAULT = { vs: 11, r1: 100, r2: 200, r3: 300 };

/** Unloaded two-resistor divider: supply vin, R1 on top, R2 to ground, output at the junction. */
export function solveDivider({ vin, r1, r2 } = DIVIDER_DEFAULT) {
  const res = solveDC([
    { id: 'V', type: 'vsource', a: 'top', b: '0', volts: vin },
    { id: 'R1', type: 'resistor', a: 'top', b: 'out', ohms: r1 },
    { id: 'R2', type: 'resistor', a: 'out', b: '0', ohms: r2 },
  ]);
  const b = res.branches;
  return {
    vin,
    vout: res.nodes.out,
    current: b.R1.current,
    v1: b.R1.voltage,
    v2: b.R2.voltage,
    p1: b.R1.power,
    p2: b.R2.power,
    pTotal: res.power.supplied,
    ratio: r2 / (r1 + r2),
    rTotal: r1 + r2,
  };
}

/** The chapter's mixed network: vs feeds R1 in series with (R2 parallel R3) to ground. */
export function solveMixed({ vs, r1, r2, r3 } = MIXED_DEFAULT) {
  const res = solveDC([
    { id: 'V', type: 'vsource', a: 'top', b: '0', volts: vs },
    { id: 'R1', type: 'resistor', a: 'top', b: 'mid', ohms: r1 },
    { id: 'R2', type: 'resistor', a: 'mid', b: '0', ohms: r2 },
    { id: 'R3', type: 'resistor', a: 'mid', b: '0', ohms: r3 },
  ]);
  const b = res.branches;
  return {
    vs,
    vMid: res.nodes.mid,
    i1: b.R1.current,
    i2: b.R2.current,
    i3: b.R3.current,
    v1: b.R1.voltage,
    v2: b.R2.voltage,
    v3: b.R3.voltage,
    rPair: (r2 * r3) / (r2 + r3),
    rTotal: vs / b.R1.current,
    kvlSum: b.R1.voltage + b.R2.voltage,
    kclOut: b.R2.current + b.R3.current,
  };
}
