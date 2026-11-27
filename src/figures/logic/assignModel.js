// Model for the blocking-vs-nonblocking-waveform figure. Two views of the same always_ff block:
//  - verilogTrace: the language semantics (blocking = updates at once, nonblocking = read all, then write)
//  - netlistTrace: the hardware each version synthesises to, simulated with src/sim/logic.js
//    (nonblocking: a 3-stage shift register; blocking: three flip-flops all fed from d).
import { createNetlist, createSim } from '../../sim/logic.js';

export const CHAPTER_INPUT = [1, 0, 1, 1, 0];

/** States (q1, q2, q3) after each clock edge, from the statement semantics. Registers start at 0. */
export function verilogTrace(inputs, mode) {
  let q = [0, 0, 0];
  const out = [];
  for (const d of inputs) {
    if (mode === 'blocking') {
      const q1 = d; // q1 = d;
      const q2 = q1; // q2 = q1;  (reads the NEW q1)
      const q3 = q2; // q3 = q2;
      q = [q1, q2, q3];
    } else {
      q = [d, q[0], q[1]]; // all right-hand sides read before any update
    }
    out.push(q.slice());
  }
  return out;
}

export const PERIOD = 10;
export const FIRST_EDGE = 5;
export const D_DELAY = 2; // d changes this long after each edge
export const CLK_TO_Q = 1;
export const edgeTime = (k) => FIRST_EDGE + k * PERIOD; // k = 0 for the first edge

/**
 * Gate-level simulation of both designs for `inputs` (the value of d at each successive rising edge).
 * Returns { waves: { clk, d, nb1, nb2, nb3, b1, b2, b3 }, end, states: { nonblocking, blocking } }.
 */
export function netlistTrace(inputs) {
  const nl = createNetlist();
  const ff = { delay: CLK_TO_Q, init: 0 };
  nl.dff('nb1', 'd', 'clk', ff);
  nl.dff('nb2', 'nb1', 'clk', ff);
  nl.dff('nb3', 'nb2', 'clk', ff);
  nl.dff('b1', 'd', 'clk', ff);
  nl.dff('b2', 'd', 'clk', ff);
  nl.dff('b3', 'd', 'clk', ff);
  const sim = createSim(nl);
  sim.set('d', inputs[0]);
  sim.clock('clk', { period: PERIOD, firstEdge: FIRST_EDGE });
  for (let k = 1; k < inputs.length; k++) sim.schedule('d', inputs[k], edgeTime(k - 1) + D_DELAY);
  const end = edgeTime(inputs.length - 1) + PERIOD - 1;
  const states = { nonblocking: [], blocking: [] };
  for (let k = 0; k < inputs.length; k++) {
    sim.run(edgeTime(k) + CLK_TO_Q);
    states.nonblocking.push(['nb1', 'nb2', 'nb3'].map((n) => sim.get(n)));
    states.blocking.push(['b1', 'b2', 'b3'].map((n) => sim.get(n)));
  }
  sim.run(end);
  const waves = {};
  for (const n of ['clk', 'd', 'nb1', 'nb2', 'nb3', 'b1', 'b2', 'b3']) waves[n] = sim.waveform(n);
  return { waves, end, states, violations: sim.violations.length };
}
