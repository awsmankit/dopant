// Model for the mux-decoder-blocks figure: four combinational building blocks as gate netlists in
// src/sim/logic.js, evaluated by settling the simulator for a given set of inputs.
import { createNetlist, createSim, muxN } from '../../sim/logic.js';

const BUILDERS = {
  /** 2:1 mux from three NAND2 and one inverter: Y = NAND(NAND(A, S′), NAND(B, S)). */
  mux2(nl) {
    nl.not('Sn', 'S');
    nl.nand('n1', ['A', 'Sn']);
    nl.nand('n2', ['B', 'S']);
    nl.nand('Y', ['n1', 'n2']);
  },
  /** 4:1 mux as a tree of three 2:1 muxes (logic.js muxN): S0 drives the first level, S1 the second. */
  mux4(nl) {
    muxN(nl, ['D0', 'D1', 'D2', 'D3'], ['S0', 'S1'], 'Y', { prefix: 'm' });
  },
  /** 3-to-8 decoder: three inverters and eight AND3 gates, one minterm each. Inputs C (MSB), B, A. */
  dec3(nl) {
    nl.not('Cn', 'C');
    nl.not('Bn', 'B');
    nl.not('An', 'A');
    for (let k = 0; k < 8; k++) nl.and(`Y${k}`, [k & 4 ? 'C' : 'Cn', k & 2 ? 'B' : 'Bn', k & 1 ? 'A' : 'An']);
  },
  /** 4-input priority encoder: V = I3+I2+I1+I0, Y1 = I3+I2, Y0 = I3 + I2′·I1. */
  prio4(nl) {
    nl.or('V', ['I3', 'I2', 'I1', 'I0']);
    nl.or('Y1', ['I3', 'I2']);
    nl.not('I2n', 'I2');
    nl.and('t', ['I2n', 'I1']);
    nl.or('Y0', ['I3', 't']);
  },
};

export const INPUTS = {
  mux2: ['A', 'B', 'S'],
  mux4: ['D0', 'D1', 'D2', 'D3', 'S0', 'S1'],
  dec3: ['C', 'B', 'A'],
  prio4: ['I3', 'I2', 'I1', 'I0'],
};

export function netlistOf(block) {
  const nl = createNetlist();
  BUILDERS[block](nl);
  return nl;
}

/** Settle `block` with the given inputs ({ name: 0 | 1 }) and return every net's value. */
export function evaluateBlock(block, inputs) {
  const nl = netlistOf(block);
  const sim = createSim(nl, { record: false });
  for (const k of INPUTS[block]) sim.set(k, inputs[k]);
  const r = sim.settle();
  if (!r.ok) throw new Error(`${block} did not settle`);
  const out = {};
  for (const n of nl.nets) out[n] = sim.get(n);
  return out;
}

/** Gate counts by type, e.g. { NAND: 3, NOT: 1 }. */
export function gateCounts(block) {
  const counts = {};
  for (const g of netlistOf(block).gates) counts[g.type] = (counts[g.type] ?? 0) + 1;
  return counts;
}

/** Logic depth: the most gates on any input-to-output path. */
export function depth(block) {
  const nl = netlistOf(block);
  const byOut = new Map(nl.gates.map((g) => [g.out, g]));
  const memo = new Map();
  const d = (net) => {
    if (memo.has(net)) return memo.get(net);
    const g = byOut.get(net);
    const v = g ? 1 + Math.max(...g.ins.map(d)) : 0;
    memo.set(net, v);
    return v;
  };
  return Math.max(...nl.gates.map((g) => d(g.out)));
}

/** Number of 2:1 muxes and levels in a 2^n:1 mux tree. */
export const muxTree = (n) => ({ muxes: 2 ** n - 1, levels: n });
