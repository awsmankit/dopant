// Model for the lut-as-memory figure: a 4-input LUT is a 16-bit memory whose address is the inputs
// (a is the least significant bit: address = a + 2b + 4c + 8d). The read-out path is a 16:1 multiplexer
// tree built and simulated with src/sim/logic.js's muxN.
import { createNetlist, createSim, muxN } from '../../sim/logic.js';

export const INPUTS = ['a', 'b', 'c', 'd'];

export const address = ({ a, b, c, d }) => a + 2 * b + 4 * c + 8 * d;
export const inputsOf = (addr) => ({ a: addr & 1, b: (addr >> 1) & 1, c: (addr >> 2) & 1, d: (addr >> 3) & 1 });

/** Stored bits (index = address) of a function of { a, b, c, d } returning 0 or 1. */
export function tableOf(fn) {
  return Array.from({ length: 16 }, (_, addr) => (fn(inputsOf(addr)) ? 1 : 0));
}

/** The INIT value as Verilog prints it, address 15 on the left: 16'h8FF8. */
export function initHex(bits) {
  let v = 0;
  for (let i = 15; i >= 0; i--) v = v * 2 + bits[i];
  return `16'h${v.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function bitsFromInit(value) {
  return Array.from({ length: 16 }, (_, i) => (value >> i) & 1);
}

export const PRESETS = [
  { key: 'f', label: '(a·b) + (c ⊕ d)', bits: tableOf(({ a, b, c, d }) => (a & b) | (c ^ d)) },
  { key: 'and4', label: 'AND of all four', bits: tableOf(({ a, b, c, d }) => a & b & c & d) },
  { key: 'xor4', label: 'XOR of all four (parity)', bits: tableOf(({ a, b, c, d }) => a ^ b ^ c ^ d) },
  { key: 'zero', label: 'constant 0', bits: tableOf(() => 0) },
];

export function presetName(bits) {
  const p = PRESETS.find((q) => q.bits.every((b, i) => b === bits[i]));
  return p ? p.label : null;
}

/** Net names of the mux tree, so the figure can colour every mux output. */
export const muxNet = (level, j) => (level === 3 ? 'f' : `f.mux.l${level}_${j}`);

/**
 * Read the LUT through a gate-level 16:1 mux tree (logic.js). Level 0 has 8 muxes selected by a,
 * level 1 has 4 selected by b, level 2 has 2 selected by c and level 3 one selected by d.
 * Returns { f, nets } where nets maps every mux output net to its value.
 */
export function readLut(bits, inputs) {
  const nl = createNetlist();
  const store = bits.map((_, i) => `t${i}`);
  muxN(nl, store, INPUTS, 'f');
  const sim = createSim(nl, { record: false });
  bits.forEach((b, i) => sim.set(store[i], b));
  for (const n of INPUTS) sim.set(n, inputs[n]);
  sim.settle();
  const nets = {};
  for (let level = 0; level < 4; level++) for (let j = 0; j < 8 >> level; j++) nets[muxNet(level, j)] = sim.get(muxNet(level, j));
  return { f: sim.get('f'), nets };
}

/** Number of different functions a k-input LUT can hold: 2^(2^k). */
export const functionCount = (k) => 2n ** (2n ** BigInt(k));
