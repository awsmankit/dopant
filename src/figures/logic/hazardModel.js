// Model for the static-hazard-timing figure: f = AB + A′C built from gates in src/sim/logic.js
// (one unit of delay per gate), optionally with the consensus term BC added to the OR gate.
import { createNetlist, createSim } from '../../sim/logic.js';
import { valueAt } from './circuitGeom.js';

export const NETS = ['A', 'B', 'C', 'An', 'AB', 'AnC', 'BC', 'f'];

function build(consensus) {
  const nl = createNetlist();
  nl.not('An', 'A');
  nl.and('AB', ['A', 'B']);
  nl.and('AnC', ['An', 'C']);
  nl.and('BC', ['B', 'C']);
  nl.or('f', consensus ? ['AB', 'AnC', 'BC'] : ['AB', 'AnC']);
  return nl;
}

/**
 * Settle at inputs `from` ({ A, B, C }), apply `to` at t = 0 and record every net (each waveform
 * starts at t = -1 with the settled value before the change).
 * Returns { waves, settle, glitch } where glitch is { from, to } if f briefly left its final value
 * while both its starting and final values are equal (a static hazard), else null.
 */
export function hazardRun(from, to, consensus) {
  const sim = createSim(build(consensus));
  for (const k of ['A', 'B', 'C']) sim.set(k, from[k]);
  sim.settle();
  sim.run(sim.now + 1);
  const t0 = sim.now;
  for (const k of ['A', 'B', 'C']) sim.set(k, to[k]);
  sim.settle();
  const waves = {};
  let last = 0;
  for (const n of NETS) {
    const w = sim.waveform(n);
    // one unit of "before" so the input edge at t = 0 is visible
    const list = [{ time: -1, value: valueAt(w, t0 - 1) }];
    for (const e of w) if (e.time >= t0) list.push({ time: e.time - t0, value: e.value });
    waves[n] = list;
    last = Math.max(last, list[list.length - 1].time);
  }
  const f = waves.f;
  let glitch = null;
  const start = f[0].value;
  const end = f[f.length - 1].value;
  if (start === end && f.length > 1) {
    const away = f.find((e) => e.value !== end);
    const back = f.find((e) => e.time > (away?.time ?? 0) && e.value === end);
    if (away && back) glitch = { from: away.time, to: back.time, level: away.value };
  }
  return { waves, settle: last, glitch };
}

/** The Boolean function itself (no delays): AB + A′C, which equals AB + A′C + BC for every input. */
export const fLogic = ({ A, B, C }) => (A & B) | ((1 - A) & C);
