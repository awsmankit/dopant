// Model for the full-adder-ripple figure: a gate-level ripple-carry adder from src/sim/logic.js,
// run from one settled input pair to the next so the figure can replay the carry rippling through.
import { createNetlist, createSim, bus, rippleAdder } from '../../sim/logic.js';
import { valueAt } from './circuitGeom.js';

export const BITS = 4;

/** Net names of an n-bit ripple adder built by logic.js's rippleAdder (prefix "rca"). */
export function adderNets(n = BITS) {
  const a = bus('a', n);
  const b = bus('b', n);
  const s = bus('s', n);
  const carry = ['cin'];
  for (let i = 1; i < n; i++) carry.push(`rca.c${i}`);
  carry.push('cout');
  const stage = (i) => ({
    a: a[i],
    b: b[i],
    cin: carry[i],
    x: `rca.b${i}.x`, // a xor b (propagate)
    g: `rca.b${i}.g`, // a and b (generate)
    p: `rca.b${i}.p`, // x and cin
    s: s[i],
    cout: carry[i + 1],
  });
  return { a, b, s, carry, stages: Array.from({ length: n }, (_, i) => stage(i)) };
}

function build(n) {
  const nets = adderNets(n);
  const nl = createNetlist();
  rippleAdder(nl, nets.a, nets.b, 'cin', nets.s, 'cout', { prefix: 'rca' });
  return { nl, nets };
}

/**
 * Settle the adder at inputs (fromA, fromB), then apply (toA, toB) at t = 0 and record every net.
 * Each gate has one unit of delay. Returns { waves, settle, sum, cout, carryTimes } where waves[net]
 * is a { time, value } list re-based so the new inputs arrive at t = 0, settle is the time of the
 * last change, and carryTimes[i] is when carry i last changed (0 if it never moved).
 */
export function rippleTransition(fromA, fromB, toA, toB, n = BITS) {
  const { nl, nets } = build(n);
  const sim = createSim(nl);
  sim.set('cin', 0);
  sim.setBus(nets.a, fromA);
  sim.setBus(nets.b, fromB);
  sim.settle();
  sim.run(sim.now + 1);
  const t0 = sim.now;
  sim.setBus(nets.a, toA);
  sim.setBus(nets.b, toB);
  sim.settle();
  const waves = {};
  let last = 0;
  for (const [name, w] of Object.entries(sim.waveforms())) {
    const list = [{ time: 0, value: valueAt(w, t0) }];
    for (const e of w) if (e.time > t0) list.push({ time: e.time - t0, value: e.value });
    waves[name] = list;
    last = Math.max(last, list[list.length - 1].time);
  }
  const carryTimes = nets.carry.map((c) => {
    const w = waves[c];
    return w.length > 1 ? w[w.length - 1].time : 0;
  });
  return { waves, settle: last, sum: sim.getBus(nets.s), cout: sim.get('cout'), carryTimes, nets };
}

/** Worst-case carry delay in gate delays for this gate structure: 2 per stage (AND then OR). */
export const worstCaseDelay = (n = BITS) => 2 * n;

export const toBits = (v, n = BITS) => Array.from({ length: n }, (_, i) => (v >> i) & 1);
export const binary = (v, n = BITS) => v.toString(2).padStart(n, '0');
