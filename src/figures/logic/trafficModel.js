// Model for the traffic-light-fsm figure: the chapter's 4-state Moore controller plus its tick
// counter, built at gate level with src/sim/logic.js and clocked once per 1 Hz tick.
//
// State bits (a, b): NSG = 00, NSY = 01, EWG = 11, EWY = 10. Next state when expired: a = b, b = ¬a.
// Timer t (3 bits) counts down each tick; expired = (t = 0); on expiry it loads duration − 1 of the
// next state (4 for a 5-tick green, 1 for a 2-tick yellow). Outputs: NS red = a, EW red = ¬a,
// NS green = ¬a·¬b, NS yellow = ¬a·b, EW green = a·b, EW yellow = a·¬b.
import { createNetlist, createSim } from '../../sim/logic.js';

export const STATES = [
  { name: 'NSG', code: '00', a: 0, b: 0, ticks: 5, ns: 'green', ew: 'red', label: 'NS green' },
  { name: 'NSY', code: '01', a: 0, b: 1, ticks: 2, ns: 'yellow', ew: 'red', label: 'NS yellow' },
  { name: 'EWG', code: '11', a: 1, b: 1, ticks: 5, ns: 'red', ew: 'green', label: 'EW green' },
  { name: 'EWY', code: '10', a: 1, b: 0, ticks: 2, ns: 'red', ew: 'yellow', label: 'EW yellow' },
];
export const CYCLE = STATES.reduce((s, x) => s + x.ticks, 0); // 14

/** Reference next-state function from the chapter: a = b, b = ¬a. */
export const nextCode = (a, b) => ({ a: b, b: 1 - a });

function build() {
  const nl = createNetlist();
  nl.not('na', 'a');
  nl.not('nb', 'b');
  // expired = (t = 0)
  nl.nor('expired', ['t0', 't1', 't2']);
  // state register: hold unless expired
  nl.mux2('da', 'expired', 'a', 'b');
  nl.mux2('db', 'expired', 'b', 'na');
  nl.dff('a', 'da', 'tick', { reset: 'rst' });
  nl.dff('b', 'db', 'tick', { reset: 'rst' });
  // timer: decrement, or load the next state's duration − 1 (yellow now -> green next: 4, else 1)
  nl.xor('yellow', ['a', 'b']);
  nl.not('nt0', 't0');
  nl.xnor('dec1', ['t1', 't0']);
  nl.nor('borrow2', ['t0', 't1']);
  nl.xor('dec2', ['t2', 'borrow2']);
  nl.not('nyellow', 'yellow');
  nl.mux2('dt0', 'expired', 'nt0', 'nyellow');
  nl.mux2('dt1', 'expired', 'dec1', 'zero');
  nl.mux2('dt2', 'expired', 'dec2', 'yellow');
  nl.const('zero', 0);
  nl.dff('t0', 'dt0', 'tick', { reset: 'rst' });
  nl.dff('t1', 'dt1', 'tick', { reset: 'rst' });
  nl.dff('t2', 'dt2', 'tick', { reset: 'rst', resetValue: 1 }); // reset loads 4: NSG for 5 ticks
  // Moore outputs, from the state bits only
  nl.buf('nsRed', 'a');
  nl.buf('ewRed', 'na');
  nl.and('nsGreen', ['na', 'nb']);
  nl.and('nsYellow', ['na', 'b']);
  nl.and('ewGreen', ['a', 'b']);
  nl.and('ewYellow', ['a', 'nb']);
  return nl;
}

const OUTS = ['nsRed', 'nsYellow', 'nsGreen', 'ewRed', 'ewYellow', 'ewGreen'];

/**
 * Run the gate-level controller from reset for n ticks. Returns n + 1 snapshots (index = ticks since
 * reset): { a, b, t, expired, state, outs: { nsRed, ... } }.
 */
export function simulateTraffic(n = 2 * CYCLE) {
  const sim = createSim(build(), { record: false });
  sim.set('tick', 0);
  sim.set('rst', 1);
  sim.settle();
  sim.run(sim.now + 1);
  sim.set('rst', 0);
  sim.settle();
  const snaps = [];
  const snap = () => {
    const a = sim.get('a');
    const b = sim.get('b');
    const t = sim.getBus(['t0', 't1', 't2']);
    const outs = {};
    for (const o of OUTS) outs[o] = sim.get(o);
    snaps.push({ a, b, t, expired: sim.get('expired'), state: STATES.find((s) => s.a === a && s.b === b), outs });
  };
  snap();
  for (let i = 0; i < n; i++) {
    sim.run(sim.now + 5);
    sim.set('tick', 1);
    sim.settle();
    sim.run(sim.now + 5);
    sim.set('tick', 0);
    sim.settle();
    snap();
  }
  return snaps;
}

/** First tick (since reset) at which each state begins: NSG 0, NSY 5, EWG 7, EWY 12. */
export const stateStart = (name) => {
  let t = 0;
  for (const s of STATES) {
    if (s.name === name) return t;
    t += s.ticks;
  }
  return 0;
};
