// Model for the sr-latch-nor figure: a cross-coupled NOR latch from src/sim/logic.js (srLatchNor,
// every gate one unit of delay), driven by a list of (S, R) input settings, one every STEP units.
// The whole history is replayed from scratch each time, so the result is a pure function of the list.
import { createNetlist, createSim, srLatchNor } from '../../sim/logic.js';
import { valueAt } from './circuitGeom.js';

/** Time each input setting is held, in gate delays (long enough for the latch to settle). */
export const STEP = 6;

/** Name of the behaviour for an (S, R) input. */
export function srMode(s, r) {
  if (s === 1 && r === 1) return 'forbidden';
  if (s === 1) return 'set';
  if (r === 1) return 'reset';
  return 'hold';
}

/**
 * actions: [{ s, r }], applied at t = 0, STEP, 2·STEP, ... The latch starts with Q = 0 (it is reset
 * before t = 0). Returns { waves: { S, R, Q, QN }, end, q, qn, oscillating, starts }.
 * `oscillating` is true when Q is still toggling at the end of the last step.
 */
export function runLatch(actions) {
  const nl = createNetlist();
  srLatchNor(nl, 'S', 'R', 'Q', 'QN', { delay: 1 });
  const sim = createSim(nl, { record: ['S', 'R', 'Q', 'QN'] });
  // power-up reset, hidden before t = 0
  sim.set('S', 0);
  sim.set('R', 1);
  sim.run(4);
  sim.set('R', 0);
  sim.run(8);
  const t0 = 8;
  const starts = [];
  actions.forEach((a, i) => {
    const t = t0 + i * STEP;
    sim.run(t);
    starts.push(i * STEP);
    sim.set('S', a.s);
    sim.set('R', a.r);
  });
  const end = actions.length * STEP;
  sim.run(t0 + end);
  const waves = {};
  for (const n of ['S', 'R', 'Q', 'QN']) {
    const w = sim.waveform(n);
    const list = [{ time: 0, value: valueAt(w, t0) }];
    for (const e of w) if (e.time > t0) list.push({ time: e.time - t0, value: e.value });
    waves[n] = list;
  }
  const lastStart = end - STEP;
  const qChanges = waves.Q.filter((e) => e.time > lastStart + 2).length;
  return { waves, end, q: sim.get('Q'), qn: sim.get('QN'), oscillating: qChanges >= 2, starts };
}
