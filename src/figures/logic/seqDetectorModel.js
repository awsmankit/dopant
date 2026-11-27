// Model for the seq-detector-state-diagrams figure: the overlapping "1011" detector from the
// chapter, as a Mealy machine (4 states, simulated at gate level from the chapter's equations with
// src/sim/logic.js) and as a Moore machine (5 states, from its state table).
import { createNetlist, createSim } from '../../sim/logic.js';

export const MEALY_STATES = ['S0', 'S1', 'S10', 'S101'];
export const MOORE_STATES = ['S0', 'S1', 'S10', 'S101', 'S1011'];

/** Mealy transitions: [from, x, to, z] (the diagram's arrows). */
export const MEALY_EDGES = [
  ['S0', 0, 'S0', 0],
  ['S0', 1, 'S1', 0],
  ['S1', 0, 'S10', 0],
  ['S1', 1, 'S1', 0],
  ['S10', 0, 'S0', 0],
  ['S10', 1, 'S101', 0],
  ['S101', 0, 'S10', 0],
  ['S101', 1, 'S1', 1],
];

/** Moore transitions: [from, x, to]; output z is 1 only in S1011. */
export const MOORE_EDGES = [
  ['S0', 0, 'S0'],
  ['S0', 1, 'S1'],
  ['S1', 0, 'S10'],
  ['S1', 1, 'S1'],
  ['S10', 0, 'S0'],
  ['S10', 1, 'S101'],
  ['S101', 0, 'S10'],
  ['S101', 1, 'S1011'],
  ['S1011', 0, 'S10'],
  ['S1011', 1, 'S1'],
];
export const mooreZ = (s) => (s === 'S1011' ? 1 : 0);

/** The chapter's Gray-style encoding (a, b): S0 = 00, S1 = 01, S10 = 11, S101 = 10. */
export const ENCODING = { S0: [0, 0], S1: [0, 1], S10: [1, 1], S101: [1, 0] };
const decode = (a, b) => MEALY_STATES.find((s) => ENCODING[s][0] === a && ENCODING[s][1] === b);

/** Gate-level Mealy machine: a' = ¬x·(a⊕b) + a·b·x, b' = (a⊕b) + ¬a·x, z = a·¬b·x. */
function nextStateLogic(nl) {
  nl.not('nx', 'x');
  nl.not('na', 'a');
  nl.not('nb', 'b');
  nl.xor('axb', ['a', 'b']);
  nl.and('t1', ['nx', 'axb']);
  nl.and('t2', ['a', 'b', 'x']);
  nl.or('da', ['t1', 't2']);
  nl.and('t3', ['na', 'x']);
  nl.or('db', ['axb', 't3']);
  nl.and('z', ['a', 'nb', 'x']);
}

export function buildMealy() {
  const nl = createNetlist();
  nextStateLogic(nl);
  nl.dff('a', 'da', 'clk', { reset: 'rst' });
  nl.dff('b', 'db', 'clk', { reset: 'rst' });
  return nl;
}

/** Evaluate the gate-level next-state and output logic for one state and input. */
export function mealyGates(state, x) {
  const nl = createNetlist();
  nextStateLogic(nl);
  const sim = createSim(nl, { record: false });
  const [a, b] = ENCODING[state];
  sim.set('a', a);
  sim.set('b', b);
  sim.set('x', x);
  sim.settle();
  return { next: decode(sim.get('da'), sim.get('db')), z: sim.get('z') };
}

/**
 * Feed a stream of input bits, one per clock cycle, to both machines from reset. Returns one row per
 * cycle: { cycle, x, mealy, mealyZ, moore, mooreZ } where the states are those during the cycle (before
 * its clock edge), plus the states after the last edge.
 */
export function runDetector(stream) {
  const sim = createSim(buildMealy(), { record: false });
  sim.set('clk', 0);
  sim.set('x', 0);
  sim.set('rst', 1);
  sim.settle();
  sim.run(sim.now + 1);
  sim.set('rst', 0);
  sim.settle();
  let moore = 'S0';
  const rows = [];
  stream.forEach((x, i) => {
    sim.run(sim.now + 1);
    sim.set('x', x);
    sim.settle();
    const mealy = decode(sim.get('a'), sim.get('b'));
    rows.push({ cycle: i + 1, x, mealy, mealyZ: sim.get('z'), moore, mooreZ: mooreZ(moore) });
    sim.run(sim.now + 1);
    sim.set('clk', 1);
    sim.settle();
    sim.run(sim.now + 1);
    sim.set('clk', 0);
    sim.settle();
    moore = MOORE_EDGES.find((e) => e[0] === moore && e[1] === x)[2];
  });
  return { rows, mealy: decode(sim.get('a'), sim.get('b')), moore };
}

/** The chapter's example stream. */
export const CHAPTER_STREAM = [0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1];
