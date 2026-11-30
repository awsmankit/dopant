// Data and maths for the "Logic gates built from transistors (CMOS)" figures. Truth tables come from
// the course's gate-level simulator (src/sim/logic.js); the energy and delay numbers are the chapter's
// own worked examples (C = 1 fF per gate, R = 5 kΩ, 20 fF per driven input). Tested in gatesModel.test.js.
import { evaluateGate } from '../../sim/logic.js';

// ---- Gate gallery ---------------------------------------------------------------------------------

/** The six basic gates, in the order the gallery draws them. `n` is the number of inputs. */
export const GALLERY = [
  { key: 'NOT', n: 1, name: 'NOT A', rule: 'the opposite of A: 1 when A is 0, 0 when A is 1' },
  { key: 'AND', n: 2, name: 'A AND B', rule: '1 only when A and B are both 1' },
  { key: 'OR', n: 2, name: 'A OR B', rule: '1 when A or B (or both) is 1' },
  { key: 'NAND', n: 2, name: 'A NAND B', rule: 'NOT AND: 0 only when A and B are both 1' },
  { key: 'NOR', n: 2, name: 'A NOR B', rule: 'NOT OR: 1 only when A and B are both 0' },
  { key: 'XOR', n: 2, name: 'A XOR B', rule: 'exclusive OR: 1 when A and B are different' },
];

/** Output of one gallery gate for inputs a, b (NOT ignores b). */
export function gateOut(key, a, b) {
  return key === 'NOT' ? evaluateGate('NOT', [a]) : evaluateGate(key, [a, b]);
}

/** The four input rows (A, B) = 00, 01, 10, 11 with every gallery gate's output. */
export function galleryTable() {
  const rows = [];
  for (const a of [0, 1]) for (const b of [0, 1]) {
    const out = {};
    for (const g of GALLERY) out[g.key] = gateOut(g.key, a, b);
    rows.push({ a, b, out });
  }
  return rows;
}

// ---- NAND-only builder -----------------------------------------------------------------------------

/** Four NAND gates g1..g4. Gate k may take its inputs from A, B or any earlier gate. */
export const SLOTS = 4;
export const RAILS = ['A', 'B', 'g1', 'g2', 'g3', 'g4'];
export const TRANSISTORS_PER_NAND = 4;

/** The signals gate k (1-based) may connect each input to. */
export function sourcesFor(k) {
  return RAILS.slice(0, k + 1);
}

/** Signals the output Y may come from. */
export const Y_SOURCES = ['g1', 'g2', 'g3', 'g4'];

const nand = (x, y) => (x === 1 && y === 1 ? 0 : 1);

/**
 * Evaluate a build { gates: [[src, src] × 4], y: 'gK' } for inputs a, b.
 * Returns the value on every rail (A, B, g1..g4) plus y.
 */
export function evaluateBuild(build, a, b) {
  const v = { A: a, B: b };
  build.gates.forEach(([s0, s1], i) => {
    v[`g${i + 1}`] = nand(v[s0], v[s1]);
  });
  return { ...v, y: v[build.y] };
}

/** The gates that actually feed Y (the rest are unused and drawn faded). */
export function usedGates(build) {
  const used = new Set();
  const visit = (s) => {
    if (!s.startsWith('g') || used.has(s)) return;
    used.add(s);
    build.gates[Number(s.slice(1)) - 1].forEach(visit);
  };
  visit(build.y);
  return used;
}

export const TARGETS = {
  NOT: { label: 'NOT A', f: (a) => 1 - a },
  AND: { label: 'A AND B', f: (a, b) => a & b },
  OR: { label: 'A OR B', f: (a, b) => a | b },
  XOR: { label: 'A XOR B', f: (a, b) => a ^ b },
};

/** Known-good NAND-only circuits for each target (unused slots tied to A). */
export const RECIPES = {
  NOT: { gates: [['A', 'A'], ['A', 'A'], ['A', 'A'], ['A', 'A']], y: 'g1' },
  AND: { gates: [['A', 'B'], ['g1', 'g1'], ['A', 'A'], ['A', 'A']], y: 'g2' },
  OR: { gates: [['A', 'A'], ['B', 'B'], ['g1', 'g2'], ['A', 'A']], y: 'g3' },
  XOR: { gates: [['A', 'B'], ['A', 'g1'], ['B', 'g1'], ['g2', 'g3']], y: 'g4' },
};

/** Where the builder starts: one NAND of A and B driving Y, so the first job is to turn it into AND. */
export const START = { gates: [['A', 'B'], ['A', 'A'], ['A', 'A'], ['A', 'A']], y: 'g1' };

/** The four truth-table rows of a build against a target: [{ a, b, y, want, ok }]. */
export function compare(build, targetKey) {
  const f = TARGETS[targetKey].f;
  const rows = [];
  for (const a of [0, 1]) for (const b of [0, 1]) {
    const y = evaluateBuild(build, a, b).y;
    const want = f(a, b);
    rows.push({ a, b, y, want, ok: y === want });
  }
  return rows;
}

// ---- Switching energy --------------------------------------------------------------------------------

/** The chapter's round numbers for one gate's load. */
export const LOAD_C = 1e-15; // 1 fF
export const CHIP = { gates: 1e9, alpha: 0.1, f: 2e9 }; // a billion gates, activity 0.1, 2 GHz

/** Energy taken from the supply for one charge-and-discharge cycle of C at V: E = C·V². */
export const cycleEnergy = (c, v) => c * v * v;

/** Average dynamic power P = α·C·V²·f, times the number of gates. */
export function dynamicPower({ c, v, f, alpha = 1, gates = 1 }) {
  return alpha * c * v * v * f * gates;
}

export const EMPTY_LEDGER = { out: 1, fromSupply: 0, heatP: 0, heatN: 0, stored: 0, cycles: 0, last: null };

/**
 * Where the energy goes when an inverter's input changes. The output is the opposite of the input.
 * A rising output takes C·V² from the supply: half is stored on C, half is heat in the P-MOSFET.
 * A falling output dumps the stored half as heat in the N-MOSFET. Holding a value costs nothing here
 * (leakage is left out). Starts with the output high and C already charged (`stored` counts that
 * charge from before the count began, so the first fall has energy to lose).
 */
export function ledgerStep(ledger, input, c, v) {
  const out = 1 - input;
  if (out === ledger.out) return ledger;
  const e = cycleEnergy(c, v);
  if (out === 1) {
    return { ...ledger, out, fromSupply: ledger.fromSupply + e, heatP: ledger.heatP + e / 2, stored: e / 2, last: 'rise', cycles: ledger.cycles + 1 };
  }
  return { ...ledger, out, heatN: ledger.heatN + ledger.stored, stored: 0, last: 'fall' };
}

/** A fresh ledger at supply v: output high, C charged to v. */
export const freshLedger = (c, v) => ({ ...EMPTY_LEDGER, stored: cycleEnergy(c, v) / 2 });

// ---- Delay -----------------------------------------------------------------------------------------

export const DELAY = { r: 5e3, cPerInput: 20e-15 }; // 5 kΩ on-resistance, 20 fF per driven input and its wire

/** RC timing of an output driving `fanout` gate inputs. */
export function delayFor(fanout, p = DELAY) {
  const c = fanout * p.cPerInput;
  const tau = p.r * c;
  return { c, tau, tp: Math.LN2 * tau, tFall: Math.log(9) * tau };
}

/** Falling output after an ideal input step at t = 0, as a fraction of VDD. */
export const fallingOutput = (t, tau) => (t <= 0 ? 1 : Math.exp(-t / tau));
