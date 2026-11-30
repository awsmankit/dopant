// Model for the "Counters and state machines" figures. Everything a learner reads in a figure is
// computed here and tested in smcModel.test.js against hand-worked values.
//
// 1. A counter as a register plus an adder, simulated at gate level with src/sim/logic.js.
// 2. The overlapping "1011" sequence detector from the chapter, as a Mealy and a Moore machine.
// 3. State encoding: how many flip-flops N states need, and how many codes are left unused.
import { bus, createNetlist, createSim, rippleAdder } from '../../sim/logic.js';

// ---------------------------------------------------------------------------------------------
// 1. Counter: an n-bit register whose D inputs come from an adder computing Q + 1.
// ---------------------------------------------------------------------------------------------

/** Number of states an n-bit register can hold. */
export const statesFor = (n) => 2 ** n;

/** Value as an n-character binary string, most significant bit first. */
export const bin = (v, n) => v.toString(2).padStart(n, '0');

function buildCounter(n, start) {
  const nl = createNetlist();
  const q = bus('q', n);
  const one = bus('one', n);
  const sum = bus('sum', n);
  one.forEach((name, i) => nl.const(name, i === 0 ? 1 : 0));
  nl.const('cin', 0);
  rippleAdder(nl, q, one, 'cin', sum, 'cout');
  // The seed is loaded through each flip-flop's asynchronous reset value.
  q.forEach((name, i) => nl.dff(name, sum[i], 'clk', { reset: 'load', resetValue: (start >> i) & 1 }));
  return { nl, q, sum };
}

/**
 * Gate-level run of an n-bit counter from `start`: returns one snapshot per clock edge (index 0 is
 * before the first edge) with the register value, the adder's sum and its carry out.
 */
export function counterRun(n, start, steps) {
  const { nl, q, sum } = buildCounter(n, start);
  const sim = createSim(nl, { record: false });
  sim.set('clk', 0);
  sim.set('load', 1);
  sim.settle();
  sim.run(sim.now + 1);
  sim.set('load', 0);
  sim.settle();
  const snap = () => ({ count: sim.getBus(q), sum: sim.getBus(sum), carry: sim.get('cout') });
  const out = [snap()];
  for (let i = 0; i < steps; i++) {
    sim.run(sim.now + 2 * n + 4);
    sim.set('clk', 1);
    sim.settle();
    sim.run(sim.now + 2 * n + 4);
    sim.set('clk', 0);
    sim.settle();
    out.push(snap());
  }
  return out;
}

/** What the adder shows for a register value: { sum, carry } (gate level). */
export function addOne(n, value) {
  const { count, sum, carry } = counterRun(n, value, 0)[0];
  return { count, sum, carry };
}

/** Reference arithmetic for the same counter: the next count wraps to 0 after 2ⁿ − 1. */
export const nextCount = (n, v) => (v + 1) % statesFor(n);

/** A modulo-N tick counter: bits needed and terminal count, for a clock and a wanted tick rate. */
export function tickCounter(clockHz, tickHz) {
  const N = Math.round(clockHz / tickHz);
  const bits = flipFlopsFor(N);
  return { N, bits, terminal: N - 1, hex: (N - 1).toString(16).toUpperCase() };
}

// ---------------------------------------------------------------------------------------------
// 2. The overlapping 1011 detector (the chapter's worked example).
// ---------------------------------------------------------------------------------------------

export const DETECTOR = {
  mealy: {
    states: ['S0', 'S1', 'S10', 'S101'],
    // The chapter's Gray-style encoding (a, b).
    codes: { S0: '00', S1: '01', S10: '11', S101: '10' },
    // [from][x] = [next, z]
    table: {
      S0: [['S0', 0], ['S1', 0]],
      S1: [['S10', 0], ['S1', 0]],
      S10: [['S0', 0], ['S101', 0]],
      S101: [['S10', 0], ['S1', 1]],
    },
  },
  moore: {
    states: ['S0', 'S1', 'S10', 'S101', 'S1011'],
    // Binary codes in state order: one possible choice (the chapter does not fix one).
    codes: { S0: '000', S1: '001', S10: '010', S101: '011', S1011: '100' },
    table: {
      S0: [['S0'], ['S1']],
      S1: [['S10'], ['S1']],
      S10: [['S0'], ['S101']],
      S101: [['S10'], ['S1011']],
      S1011: [['S10'], ['S1']],
    },
  },
};

/** Output z of a machine in `state` with input `x`. Moore ignores x. */
export function detectorZ(kind, state, x) {
  if (kind === 'moore') return state === 'S1011' ? 1 : 0;
  return DETECTOR.mealy.table[state][x][1];
}

/** Next state of a machine in `state` with input `x`. */
export const detectorNext = (kind, state, x) => DETECTOR[kind].table[state][x][0];

/**
 * Feed a stream to one machine from reset. One row per clock cycle, holding the state during the
 * cycle (before its edge) and the output during the cycle.
 */
export function detectorTrace(kind, stream) {
  let state = 'S0';
  return stream.map((x, i) => {
    const row = { cycle: i + 1, x, state, z: detectorZ(kind, state, x) };
    state = detectorNext(kind, state, x);
    return row;
  });
}

/** The chapter's example input stream. */
export const CHAPTER_STREAM = [0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1];

// ---------------------------------------------------------------------------------------------
// 3. Encoding: flip-flops and unused codes.
// ---------------------------------------------------------------------------------------------

/** Flip-flops for N states in binary encoding: the smallest k with 2ᵏ ≥ N (at least 1). */
export function flipFlopsFor(N) {
  let k = 1;
  while (2 ** k < N) k++;
  return k;
}

/** { flipFlops, codes, unused } for N states in 'binary' or 'onehot' encoding. */
export function encodingInfo(N, style) {
  const flipFlops = style === 'onehot' ? N : flipFlopsFor(N);
  const codes = 2 ** flipFlops;
  return { flipFlops, codes, unused: codes - N };
}

/** The code of state i (0-based) in a machine of N states. */
export function codeOf(i, N, style) {
  if (style === 'onehot') return bin(2 ** (N - 1 - i), N);
  return bin(i, flipFlopsFor(N));
}
