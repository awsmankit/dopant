// Data and behaviour for the "RTL design that synthesizes well" figures. Every cell count below was
// printed by Yosys 0.71 (`read_verilog -sv f.sv; synth -top X; stat`, generic gates, no cell library)
// on the exact code shown in the chapter. Behaviour (what a register holds after each clock edge,
// timing sums) is computed here and checked in rtlModel.test.js against hand-worked values.

// ---------------------------------------------------------------------------------------------
// 1. A case statement that misses a value builds a latch.

export const MUX_INPUTS = { a: 5, b: 9, c: 12 }; // 8-bit example values

/** What Yosys printed for module mux3, by version of the code. */
export const MUX3_YOSYS = {
  fixed: {
    verdict: 'ok',
    message: 'No latch. Yosys builds a multiplexer from plain gates.',
    cells: 43,
    list: [['$_NAND_', 32], ['$_AND_', 8], ['$_ANDNOT_', 2], ['$_NOR_', 1]],
  },
  star: {
    verdict: 'latch',
    message: "Warning: Latch inferred for signal `\\mux3.\\y' from process ...",
    cells: 52,
    list: [['$_NAND_', 32], ['$_AND_', 9], ['$_DLATCH_N_', 8], ['$_ANDNOT_', 2], ['$_NOR_', 1]],
  },
  comb: {
    verdict: 'error',
    message: "ERROR: Latch inferred for signal `\\mux3.\\y' from always_comb process ...",
    cells: null,
    list: [],
  },
};

/** Which Yosys result applies: `comb` is true for always_comb, false for always @*. */
export function mux3Result(hasDefault, comb) {
  if (hasDefault) return MUX3_YOSYS.fixed;
  return comb ? MUX3_YOSYS.comb : MUX3_YOSYS.star;
}

/** y after sel changes. Without the default arm, sel = 3 keeps the previous y (the latch holds). */
export function mux3Output(sel, prevY, hasDefault, inputs = MUX_INPUTS) {
  if (sel === 0) return inputs.a;
  if (sel === 1) return inputs.b;
  if (sel === 2) return inputs.c;
  return hasDefault ? 0 : prevY;
}

/** Runs a list of sel values from y = 0; returns y after each. */
export function mux3Trace(sels, hasDefault, inputs = MUX_INPUTS) {
  let y = 0;
  return sels.map((s) => (y = mux3Output(s, y, hasDefault, inputs)));
}

// ---------------------------------------------------------------------------------------------
// 2. Three lines in a clocked block: q1 from d, q2 from q1, q3 from q2.

export const SHIFT_LINES = [
  { lhs: 'q1', rhs: 'd' },
  { lhs: 'q2', rhs: 'q1' },
  { lhs: 'q3', rhs: 'q2' },
];
export const SHIFT_INPUT = [1, 0, 1, 1, 0]; // d before each of five clock edges

/**
 * What each register is loaded from at the clock edge, for statements in `order` (indices into
 * SHIFT_LINES). With nonblocking `<=` every right-hand side is the value before the edge. With
 * blocking `=` a variable already assigned earlier in the block gives its new value.
 * Returns { q1: 'd' | 'q1' | 'q2', ... } where 'qN' means the old value of qN.
 */
export function shiftSources(order, blocking) {
  const now = {}; // variable -> what it currently means inside the block
  const src = {};
  for (const i of order) {
    const { lhs, rhs } = SHIFT_LINES[i];
    const value = rhs === 'd' ? 'd' : blocking && now[rhs] ? now[rhs] : rhs;
    src[lhs] = value;
    if (blocking) now[lhs] = value;
  }
  return src;
}

/**
 * The flip-flops synthesis keeps. Registers loaded from the same source are one flip-flop (Yosys's
 * opt_merge), so the hardware is a chain from d: [{ names: ['q1', 'q2'] }, { names: ['q3'] }] means
 * one flip-flop driving q1 and q2, feeding a second that drives q3.
 */
export function shiftHardware(order, blocking) {
  const src = shiftSources(order, blocking);
  // Depth from d: a register loaded from d is 1, from a depth-1 register 2, and so on.
  const depth = (q) => (src[q] === 'd' ? 1 : 1 + depth(src[q]));
  const chain = [];
  for (const q of ['q1', 'q2', 'q3']) {
    const k = depth(q) - 1;
    chain[k] = { names: [...(chain[k]?.names ?? []), q] };
  }
  return chain.filter(Boolean);
}

/** Register values after each clock edge, starting from all 0, by running the code's semantics. */
export function shiftRun(order, blocking, input = SHIFT_INPUT) {
  let q = { q1: 0, q2: 0, q3: 0 };
  return input.map((d) => {
    const old = { ...q, d };
    const cur = { ...q, d };
    for (const i of order) {
      const { lhs, rhs } = SHIFT_LINES[i];
      cur[lhs] = blocking ? cur[rhs] : old[rhs];
    }
    q = { q1: cur.q1, q2: cur.q2, q3: cur.q3 };
    return q;
  });
}

/** Flip-flop counts Yosys printed for every order (index string) with `=`; `<=` is always 3. */
export const SHIFT_YOSYS_BLOCKING = { '012': 1, '021': 2, '102': 2, '120': 2, '201': 2, '210': 3 };

// ---------------------------------------------------------------------------------------------
// 3. A four-state controller for one tile of work.

export const FSM_STATES = ['IDLE', 'LOAD', 'RUN', 'STORE'];
export const FSM_ENCODINGS = {
  binary: { label: 'As written: 2-bit binary', codes: ['00', '01', '10', '11'] },
  onehot: { label: "Yosys's choice: one-hot", codes: ['0001', '0010', '0100', '1000'] },
};
/** Yosys stat for tile_ctrl. `onehot` is what plain `synth` chose ("mapping auto encoding to one-hot"). */
export const FSM_YOSYS = {
  binary: { flops: 2, gates: 9, cells: 11 },
  onehot: { flops: 4, gates: 11, cells: 15 },
};

/** Next state, as the always_comb block computes it. inputs: { start, loaded, last } (0 or 1). */
export function fsmNext(state, { start, loaded, last }) {
  switch (state) {
    case 'IDLE':
      return start ? 'LOAD' : 'IDLE';
    case 'LOAD':
      return loaded ? 'RUN' : 'LOAD';
    case 'RUN':
      return last ? 'STORE' : 'RUN';
    default:
      return 'IDLE';
  }
}

export function fsmOutputs(state) {
  return { load_en: state === 'LOAD' ? 1 : 0, run_en: state === 'RUN' ? 1 : 0, store_en: state === 'STORE' ? 1 : 0 };
}

// ---------------------------------------------------------------------------------------------
// 4. One parameter, LANES, picks how many multipliers a 64-term dot product uses.

export const DOT_TERMS = 64;
export const ACC_BITS = 26;
export const LANE_OPTIONS = [1, 2, 4, 8, 16, 32, 64];
/** Total cells Yosys printed for dot_lanes (W = 8, ACCW = 26) at each LANES value. */
export const LANES_YOSYS_CELLS = { 1: 820, 2: 1775, 4: 3657, 8: 7450, 16: 14994, 32: 30086, 64: 60269 };

export function lanes(n) {
  const cells = LANES_YOSYS_CELLS[n];
  return {
    lanes: n,
    multipliers: n,
    cycles: DOT_TERMS / n,
    flops: n * ACC_BITS, // Yosys: n × 26 $_SDFFE_PP0P_
    finalAdders: n - 1,
    cells,
    cellCycles: cells * (DOT_TERMS / n),
  };
}

/** Bits a signed accumulator needs for N products of a-bit by b-bit signed numbers. */
export function accBits(a, b, n) {
  // Largest magnitude: (-2^(a-1)) × (-2^(b-1)) × n = 2^(a+b-2) × n, which must fit below 2^(bits-1).
  const maxMag = 2 ** (a + b - 2) * n;
  let bits = 1;
  while (2 ** (bits - 1) - 1 < maxMag) bits++;
  return bits;
}

// ---------------------------------------------------------------------------------------------
// 5. Where to put one pipeline register in a multiply-accumulate datapath.

export const PIPE = { clkq: 0.3, setup: 0.1, mult: 1.8, add: 0.9 };

/**
 * Timing with one register placed `x` ns into the logic (0 = right after the input registers,
 * PIPE.mult = between multiplier and adder). x = null means no pipeline register. x inside the adder
 * puts the register in the accumulate loop, which changes what the circuit computes.
 */
export function pipeTiming(x) {
  const { clkq, setup, mult, add } = PIPE;
  const ov = clkq + setup;
  const single = ov + mult + add;
  if (x === null) {
    return { stages: [single], period: single, mhz: 1000 / single, speedup: 1, inLoop: false, extraCycles: 0, single };
  }
  const inLoop = x > mult + 1e-9;
  const s1 = ov + x;
  const s2 = ov + (mult + add - x);
  const period = Math.max(s1, s2);
  return { stages: [s1, s2], period, mhz: 1000 / period, speedup: single / period, inLoop, extraCycles: 1, single };
}

/** Best place to cut, assuming the multiplier's delay can be split anywhere (illustrative). */
export function bestCut() {
  const { mult, add } = PIPE;
  // Stage 1 = ov + x and stage 2 = ov + mult + add - x are equal at x = (mult + add) / 2.
  return Math.min((mult + add) / 2, mult);
}

// ---------------------------------------------------------------------------------------------
// 6. Reset released through a two-flip-flop reset synchroniser, or straight to two far-apart flops.
// Time is in clock periods; rising edges at t = 1, 2, 3, ...

export const RESET = { assertAt: 0.4, recovery: 0.15, removal: 0.1, skew: 0.3, resolve: 0.45, edges: 8 };

/**
 * One flip-flop leaving reset with D = 1, its reset released at `tr`. Returns the edge at which it
 * first samples (k), whether that edge was inside the recovery/removal window, and the time its
 * output becomes a clean 1. `resolveTo` is what a metastable flop settles to.
 */
export function leaveReset(tr, resolveTo = 1, R = RESET) {
  let k = 1;
  while (k + R.removal <= tr) k++; // first edge at which reset is not still held
  const meta = tr > k - R.recovery + 1e-9;
  const high = meta && !resolveTo ? k + 1 : k;
  return { k, meta, high, settleAt: meta ? k + R.resolve : k };
}

/** Segments for a flip-flop that leaves reset (from leaveReset), as [{ t0, t1, v }], v = 0, 1, X or M (metastable). */
export function leaveSegs(r, assertAt, end, resolveTo, resolveDur) {
  const s = [
    { t0: 0, t1: assertAt, v: 'X' },
    { t0: assertAt, t1: r.k, v: 0 },
  ];
  if (!r.meta) s.push({ t0: r.k, t1: end, v: 1 });
  else {
    s.push({ t0: r.k, t1: r.k + resolveDur, v: 'M' });
    if (resolveTo) s.push({ t0: r.k + resolveDur, t1: end, v: 1 });
    else s.push({ t0: r.k + resolveDur, t1: r.k + 1, v: 0 }, { t0: r.k + 1, t1: end, v: 1 });
  }
  return s;
}

/** Through the synchroniser: ff1 leaves reset like any flop; srst_n follows ff1 one edge later. */
export function resetSync(tr, resolveTo = 1, R = RESET) {
  const ff1 = leaveReset(tr, resolveTo, R);
  return { ff1, srstHigh: ff1.high + 1, cyclesAfterRelease: ff1.high + 1 - tr };
}

/** No synchroniser: flop A sees the release at tr, flop B (far end of the wire) at tr + skew. */
export function resetDirect(tr, resolveA = 1, resolveB = 1, R = RESET) {
  const a = leaveReset(tr, resolveA, R);
  const b = leaveReset(tr + R.skew, resolveB, R);
  return { a, b, split: a.high !== b.high };
}

// ---------------------------------------------------------------------------------------------
// 7. A 4-bit value crossing to clock B: bit by bit, or held still with one synchronised toggle bit.
// Time unit = one clock-B period. Clock A changes the value from 7 (0111) to 8 (1000) at CDC.t0.

export const CDC = {
  t0: 1.0,
  from: 0b0111,
  to: 0b1000,
  arrive: [0.15, 0.35, 0.05, 0.25], // extra delay of bit 0, 1, 2, 3 (different wire lengths)
  toggleDelay: 0.05,
  window: 0.03, // half-width of the metastability window around each edge
  edges: 6,
};

const bit = (v, i) => (v >> i) & 1;

/** What a flip-flop clocked by B captures from bit i at edge time e: 0, 1 or '?' (metastable). */
export function sampleBit(i, e, C = CDC) {
  const t = C.t0 + C.arrive[i];
  if (e < t - C.window) return bit(C.from, i);
  if (e > t + C.window) return bit(C.to, i);
  return '?';
}

/** B edge times for a phase in [0, 1). */
export function bEdges(phase, C = CDC) {
  return Array.from({ length: C.edges }, (_, k) => phase + k);
}

/** Bit-by-bit: the 4 bits captured at each B edge, most significant first, and the value if known. */
export function bitwiseCapture(phase, C = CDC) {
  return bEdges(phase, C).map((e) => {
    const bits = [3, 2, 1, 0].map((i) => sampleBit(i, e, C));
    const known = bits.every((b) => b !== '?');
    const value = known ? bits.reduce((v, b) => v * 2 + b, 0) : null;
    const neverSent = known && value !== C.from && value !== C.to;
    return { e, bits, value, neverSent };
  });
}

/**
 * Held value plus a toggle bit through a two-flop synchroniser. Returns the edge index at which the
 * receiver loads the held value (two edges after the synchroniser's first flop sees the toggle, or
 * one more if that flop went metastable and settled late), and data_b after each edge.
 */
export function toggleCapture(phase, lateIfMeta = true, C = CDC) {
  const edges = bEdges(phase, C);
  const t = C.t0 + C.toggleDelay;
  let k = edges.findIndex((e) => e >= t - C.window);
  if (k < 0) k = edges.length;
  const meta = k < edges.length && edges[k] <= t + C.window;
  const first = meta && lateIfMeta ? k + 1 : k; // edge where the first flop holds the new toggle
  const loadAt = first + 2; // second flop at first + 1, data_b loaded at first + 2
  const data = edges.map((_, j) => (j >= loadAt ? C.to : C.from));
  return { k, meta, loadAt, data };
}
