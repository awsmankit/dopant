// Model for the dff-timing-window figure: one positive-edge D flip-flop with the SN74HC74 numbers the
// chapter quotes (VCC = 4.5 V, 25 °C), simulated with src/sim/logic.js. Time is in ns, with the clock
// edge at t = 0; the simulator's integer time is shifted by OFFSET so negative times can be used.
import { createNetlist, createSim } from '../../sim/logic.js';
import { valueAt } from './circuitGeom.js';

export const TSU = 20; // setup time, ns (minimum)
export const TH = 0; // hold time, ns (minimum)
export const TCQ = 20; // clock to Q, ns (typical; 35 ns maximum)
export const TCQ_MAX = 35;
const OFFSET = 100;
const END = 80;

/**
 * Run the flip-flop with Q starting at `q0`, D starting at `d0` and toggling at each time in `dEdges`
 * (ns, relative to the clock edge at 0). Returns { waves: { clk, d, q } (times in ns), violation,
 * qAfter, dAtEdge }, where violation is null or { kind: 'setup' | 'hold', dTime }.
 */
export function runDff(dEdges, { d0 = 0, q0 = 0, tsu = TSU, th = TH, tcq = TCQ } = {}) {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk', { delay: tcq, setup: tsu, hold: th, reset: 'rst', resetValue: q0 });
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', d0);
  sim.set('rst', 1);
  sim.run(1);
  sim.set('rst', 0);
  let d = d0;
  const times = [...dEdges].sort((a, b) => a - b);
  for (const t of times) {
    d = d ? 0 : 1;
    sim.schedule('d', d, OFFSET + Math.round(t));
  }
  sim.schedule('clk', 1, OFFSET);
  sim.schedule('clk', 0, OFFSET + 50);
  sim.run(OFFSET + END);
  const rebase = (w) => w.map((e) => ({ time: e.time - OFFSET, value: e.value }));
  const waves = { clk: rebase(sim.waveform('clk')), d: rebase(sim.waveform('d')), q: rebase(sim.waveform('q')) };
  const v = sim.violations[0];
  return {
    waves,
    violation: v ? { kind: v.kind, dTime: v.dTime - OFFSET } : null,
    qAfter: valueAt(waves.q, END - 1),
    dAtEdge: valueAt(waves.d, 0),
  };
}

/**
 * Timing slack of the D transitions against the window (-tsu, +th] around the edge: for each change,
 * how far it is from violating. Positive = safe. Returns the closest change.
 */
export function windowCheck(dEdges, tsu = TSU, th = TH) {
  let worst = null;
  for (const t of dEdges) {
    // a change at time t is safe if t <= -tsu (setup met) or t > th (after the hold window)
    const setupSlack = -t - tsu; // >= 0 means setup met
    const holdSlack = t - th; // > 0 means it is after the hold window
    const inWindow = setupSlack < 0 && holdSlack <= 0;
    const slack = Math.max(setupSlack, holdSlack);
    if (!worst || slack < worst.slack) worst = { t, setupSlack, holdSlack, inWindow, slack };
  }
  return worst;
}
