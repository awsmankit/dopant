// Model for the lfsr-4bit-schematic figure: a 4-stage Fibonacci LFSR from src/sim/logic.js, taps on
// Q4 and Q3 (XAPP052, n = 4): new Q1 = Q4 XOR Q3 (or XNOR), Q2 = old Q1, Q3 = old Q2, Q4 = old Q3.
// A state is a number with bit 0 = Q1 ... bit 3 = Q4, so binary(state) reads Q4Q3Q2Q1.
import { createNetlist, createSim } from '../../sim/logic.js';

function build(seed, kind) {
  const nl = createNetlist();
  const q = ['q1', 'q2', 'q3', 'q4'];
  if (kind === 'xnor') nl.xnor('fb', ['q4', 'q3']);
  else nl.xor('fb', ['q4', 'q3']);
  const d = ['fb', 'q1', 'q2', 'q3'];
  q.forEach((name, i) => nl.dff(name, d[i], 'clk', { reset: 'load', resetValue: (seed >> i) & 1 }));
  return nl;
}

/** States after 0, 1, ..., steps clock edges from `seed`, simulated at gate level. */
export function lfsrRun(seed, steps, kind = 'xor') {
  const sim = createSim(build(seed, kind), { record: false });
  sim.set('clk', 0);
  sim.set('load', 1); // asynchronous load of the seed through each flip-flop's reset value
  sim.settle();
  sim.run(sim.now + 1);
  sim.set('load', 0);
  sim.settle();
  const q = ['q1', 'q2', 'q3', 'q4'];
  const out = [sim.getBus(q)];
  for (let i = 0; i < steps; i++) {
    sim.run(sim.now + 2);
    sim.set('clk', 1);
    sim.settle();
    sim.run(sim.now + 2);
    sim.set('clk', 0);
    sim.settle();
    out.push(sim.getBus(q));
  }
  return out;
}

/** Next-state table for all 16 states (gate-level, one clock edge each). */
export function nextTable(kind = 'xor') {
  return Array.from({ length: 16 }, (_, s) => lfsrRun(s, 1, kind)[1]);
}

/** The cycle containing `start`, in order, until it returns to start. */
export function cycleFrom(start, kind = 'xor') {
  const next = nextTable(kind);
  const seq = [start];
  for (let s = next[start]; s !== start && seq.length <= 16; s = next[s]) seq.push(s);
  return seq;
}

export const LOCKUP = { xor: 0b0000, xnor: 0b1111 };
export const MAIN_START = { xor: 0b0001, xnor: 0b0000 };
export const bits4 = (s) => s.toString(2).padStart(4, '0');
