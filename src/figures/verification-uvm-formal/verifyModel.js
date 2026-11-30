// Data and maths for the figures of "Verification: testbenches, coverage, assertions and formal".
// Every number a learner reads in these figures comes from here (tested in verifyModel.test.js).

// ---------- 1. Why you cannot simulate every case ----------

const SECONDS_PER_YEAR = 365.25 * 24 * 3600;

/**
 * How many input-and-state combinations n bits have, and how long visiting each one once would take
 * at `rate` combinations per second. Returned as base-10 logarithms so 256 bits does not overflow.
 */
export function exhaustive(n, rate = 1e9) {
  const log10Combos = n * Math.log10(2);
  const log10Seconds = log10Combos - Math.log10(rate);
  return { log10Combos, log10Seconds, log10Years: log10Seconds - Math.log10(SECONDS_PER_YEAR) };
}

/** 1.8 × 10^19 style text for a base-10 logarithm; plain digits below a million. */
export function sci(log10, digits = 2) {
  if (log10 < 6) return Math.round(10 ** log10).toLocaleString('en-US');
  let e = Math.floor(log10);
  let m = 10 ** (log10 - e);
  if (Number(m.toPrecision(digits)) >= 10) {
    m /= 10;
    e += 1;
  }
  return `${m.toPrecision(digits)} × 10^${e}`;
}

/** A duration given as log10(seconds), in the largest sensible unit. */
export function durationText(log10Seconds) {
  const s = 10 ** log10Seconds;
  if (log10Seconds < -6) return 'under a microsecond';
  if (s < 1) return `${(s * 1000).toPrecision(2)} ms`;
  if (s < 120) return `${s.toPrecision(2)} s`;
  if (s < 7200) return `${(s / 60).toPrecision(2)} minutes`;
  if (s < 3 * 86400) return `${(s / 3600).toPrecision(2)} hours`;
  if (s < SECONDS_PER_YEAR) return `${(s / 86400).toPrecision(2)} days`;
  const ly = log10Seconds - Math.log10(SECONDS_PER_YEAR);
  return ly < 6 ? `${Math.round(10 ** ly).toLocaleString('en-US')} years` : `${sci(ly)} years`;
}

export const BIT_MARKS = [
  { n: 8, label: 'an 8-bit counter' },
  { n: 64, label: 'a 32-bit adder (two inputs)' },
  { n: 128, label: '128 bits of state' },
];

// Share of a design engineer's time, 2024 Wilson Research Group IC/ASIC study (Siemens EDA).
export const DESIGNER_TIME_2024 = { design: 51, verification: 49 };

// ---------- 2. A scoreboard checks a narrowing unit against a reference model ----------
// The unit divides a 32-bit accumulator by 4 and rounds: the RTL computes (acc + 2) >>> 2, an
// arithmetic shift, which rounds halves upward.

const floorDiv4 = (v) => Math.floor(v / 4); // an arithmetic right shift by 2

export const DUT_VARIANTS = {
  ok: { label: 'as specified', code: '(acc + 2) >>> 2', f: (acc) => floorDiv4(acc + 2) },
  bug: { label: 'bug: forgot + 2', code: 'acc >>> 2', f: (acc) => floorDiv4(acc) },
};

/** Python's round(): halves go to the even neighbour. */
export function roundHalfEven(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

export const MODEL_VARIANTS = {
  exact: { label: 'same integer maths', code: '(acc + 2) >> 2', f: (acc) => floorDiv4(acc + 2) },
  python: { label: 'Python round()', code: 'round(acc / 4)', f: (acc) => roundHalfEven(acc / 4) },
};

// Transactions the stimulus sends: a mix of ties (remainder 2 mod 4) and non-ties.
export const SCORE_STIMULUS = [9, -6, 2, 14, -3, 6, 21, -2];

/** The scoreboard's rows: input, the model's prediction, the DUT's output, and whether they match. */
export function scoreboard(dutKey, modelKey, stimulus = SCORE_STIMULUS) {
  const dut = DUT_VARIANTS[dutKey].f;
  const model = MODEL_VARIANTS[modelKey].f;
  const rows = stimulus.map((acc) => {
    const expected = model(acc);
    const actual = dut(acc);
    return { acc, expected, actual, ok: expected === actual, tie: ((acc % 4) + 4) % 4 === 2 };
  });
  return { rows, mismatches: rows.filter((r) => !r.ok).length };
}

// ---------- 3. Constrained-random tests fill a coverage map ----------

/** A small seeded random generator (mulberry32), so a run can be replayed from its seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ARRAY = 16; // a 16 × 16 array: the leftover rows and columns of a layer decide the partial tile
export const SHAPE_MAX = 64; // the constraint: each dimension from 1 to 64

/** One constrained-random layer shape, and the coverage bin it lands in. */
export function randomShape(next) {
  const M = 1 + Math.floor(next() * SHAPE_MAX);
  const N = 1 + Math.floor(next() * SHAPE_MAX);
  return { M, N, bin: (M % ARRAY) * ARRAY + (N % ARRAY) };
}

export function harmonic(n) {
  let h = 0;
  for (let k = 1; k <= n; k++) h += 1 / k;
  return h;
}

/** Expected number of random tests to hit all B equally likely bins at least once (coupon collector). */
export const expectedToFill = (B) => B * harmonic(B);

/** Chance that a bin with probability p per test is hit at least once in n tests. */
export const chanceHit = (p, n) => 1 - (1 - p) ** n;

/** Tests needed to hit a bin of probability p with the given confidence. */
export const testsForConfidence = (p, conf) => Math.log(1 - conf) / Math.log(1 - p);

// ---------- 4. A coverage report, in Verilator's annotated format ----------
// An illustrative FIFO write/read block. Counts are invented to show the format; markers follow the
// Verilator manual: ' ' all points on the line at or above the minimum, '%' all below, '~' some below.

export const ANNOTATE_MIN = 10; // verilator_coverage --annotate-min default

export const REPORT_LINES = [
  { code: 'always_ff @(posedge clk) begin', points: null },
  { code: '  if (wr_en && !full) begin', points: [{ type: 'branch', comment: 'if', count: 4210 }, { type: 'branch', comment: 'else', count: 3890 }] },
  { code: '    mem[wptr] <= wdata;', points: [{ type: 'line', comment: 'block', count: 4210 }] },
  { code: '    wptr <= wptr + 1;', points: null },
  { code: '  end', points: null },
  { code: '  if (rd_en && !empty)', points: [{ type: 'branch', comment: 'if', count: 3975 }, { type: 'branch', comment: 'else', count: 4125 }] },
  { code: '    rptr <= rptr + 1;', points: [{ type: 'line', comment: 'block', count: 3975 }] },
  { code: '  if (rd_en && empty)', points: [{ type: 'branch', comment: 'if', count: 3 }, { type: 'branch', comment: 'else', count: 8097 }] },
  { code: "    underflow <= 1'b1;", points: [{ type: 'line', comment: 'block', count: 3 }] },
  { code: '  if (wr_en && full)', points: [{ type: 'branch', comment: 'if', count: 0 }, { type: 'branch', comment: 'else', count: 8100 }] },
  { code: "    overflow <= 1'b1;", points: [{ type: 'line', comment: 'block', count: 0 }] },
  { code: 'end', points: null },
];

/** The marker Verilator prints before a line: ' ', '%' or '~'; null for a line with no points. */
export function lineMarker(points, min = ANNOTATE_MIN) {
  if (!points) return null;
  const above = points.filter((p) => p.count >= min).length;
  if (above === points.length) return ' ';
  if (above === 0) return '%';
  return '~';
}

/** The count Verilator prints: the smallest count among the line's points, six digits. */
export const lineCount = (points) => String(Math.min(...points.map((p) => p.count))).padStart(6, '0');

export function codeCoverage(lines = REPORT_LINES, min = ANNOTATE_MIN) {
  const pts = lines.flatMap((l) => l.points ?? []);
  const hit = pts.filter((p) => p.count >= min).length;
  return { hit, total: pts.length, pct: Math.round((100 * hit) / pts.length) };
}

// Functional coverage written from the plan: FIFO fill level when a write is attempted.
export const FILL_BINS = ['empty', '1 to 3', '4 to 7', 'full'];
export const OPS = ['write', 'read', 'write + read'];
// Hits per [op][fill bin]; zeros are holes.
export const CROSS_HITS = [
  [812, 2140, 1258, 0],
  [3, 1702, 2273, 641],
  [0, 980, 1630, 0],
];

export function functionalCoverage(hits = CROSS_HITS) {
  const cells = hits.flat();
  const hit = cells.filter((c) => c > 0).length;
  return { hit, total: cells.length, pct: Math.round((100 * hit) / cells.length) };
}

// ---------- 6. A concurrent assertion over a waveform ----------
// a_hold: out_valid && !out_ready |=> out_valid && $stable(out_data)
// Each column is one rising clock edge: the values the assertion samples there.

export const WAVE_START = {
  valid: [0, 1, 1, 0, 1, 1, 1, 0],
  ready: [0, 0, 0, 1, 0, 1, 1, 0],
  data: [null, 0, 0, null, 1, 1, 2, null],
};

export const DATA_NAMES = ['D0', 'D1', 'D2', 'D3'];

/**
 * Evaluates a_hold at every edge. 'idle': the left side did not hold at the edge before (nothing to
 * check); 'pass' or 'fail' otherwise, with the reason. Also counts c_stall (a stall, then a transfer).
 */
export function evalHold({ valid, ready, data }) {
  const status = valid.map((v, t) => {
    if (t === 0 || !(valid[t - 1] && !ready[t - 1])) return { s: 'idle' };
    if (!v) return { s: 'fail', why: 'out_valid fell while the offer was still waiting' };
    if (data[t] !== data[t - 1]) return { s: 'fail', why: 'out_data changed while the offer was still waiting' };
    return { s: 'pass' };
  });
  const covers = valid.map((v, t) => t > 0 && valid[t - 1] && !ready[t - 1] && v && ready[t]);
  return { status, firstFail: status.findIndex((x) => x.s === 'fail'), covers: covers.filter(Boolean).length };
}

// ---------- 7. Bounded model checking of the one-entry pipeline stage ----------
// State: out_valid (ov) and out_data (od). Inputs each cycle: in_valid, in_data (1 or 2), out_ready.
// Cycle 1 is reset. a_hold is checked on every transition after reset.

export const FORMAL_DESIGNS = {
  ok: { label: 'in_ready = !out_valid || out_ready', inReady: (s, i) => !s.ov || i.or },
  bug: { label: 'in_ready = 1 (always accepts)', inReady: () => true },
};

export const INPUTS = [];
for (const iv of [1, 0]) for (const id of [1, 2]) for (const or of [0, 1]) INPUTS.push({ iv, id, or });

const key = (s) => `${s.ov}${s.od}`;

export function stepStage(design, s, i) {
  if (!FORMAL_DESIGNS[design].inReady(s, i)) return s;
  return { ov: i.iv, od: i.iv ? i.id : s.od };
}

/** Does the transition s --i--> n break a_hold? */
export const breaksHold = (s, i, n) => s.ov === 1 && i.or === 0 && !(n.ov === 1 && n.od === s.od);

/**
 * Breadth-first search over every input sequence, cycle by cycle, up to `maxDepth` cycles.
 * Returns the shortest counterexample (as a per-cycle trace) if one exists, and the cycle at which the
 * reachable states stop growing (after which no deeper cycle can show anything new: a proof).
 */
export function modelCheck(design, maxDepth = 12) {
  const init = { ov: 0, od: 0 };
  // Cycle 1 is reset; cycle 2 starts from the reset state.
  const parent = new Map([[key(init), null]]);
  const seen = new Set([key(init)]);
  let layer = [init];
  const reachedByCycle = [0, 1, 1];
  for (let cycle = 2; cycle < maxDepth; cycle++) {
    const nextLayer = [];
    for (const s of layer) {
      for (const i of INPUTS) {
        const n = stepStage(design, s, i);
        if (breaksHold(s, i, n)) {
          return { counterexample: buildTrace(parent, s, i, n, cycle + 1), failCycle: cycle + 1, reachedByCycle, fixpoint: null };
        }
        if (!seen.has(key(n))) {
          seen.add(key(n));
          parent.set(key(n), { s, i, cycle });
          nextLayer.push(n);
        }
      }
    }
    reachedByCycle.push(seen.size);
    if (!nextLayer.length) return { counterexample: null, failCycle: null, reachedByCycle, fixpoint: cycle + 1, states: seen.size };
    layer = nextLayer;
  }
  return { counterexample: null, failCycle: null, reachedByCycle, fixpoint: null, states: seen.size };
}

function buildTrace(parent, s, i, n, failCycle) {
  // Walk back from the state before the failure to the reset state.
  const chain = [{ state: s, input: i }];
  let p = parent.get(key(s));
  while (p) {
    chain.unshift({ state: p.s, input: p.i });
    p = parent.get(key(p.s));
  }
  // chain[0] is the reset state at cycle 2; cycle 1 is the reset cycle itself.
  const cycles = [{ cycle: 1, rst: 1, ov: 0, od: 0, iv: 0, id: null, or: 0 }];
  chain.forEach((c, k) => cycles.push({ cycle: k + 2, rst: 0, ov: c.state.ov, od: c.state.od, iv: c.input.iv, id: c.input.iv ? c.input.id : null, or: c.input.or }));
  cycles.push({ cycle: failCycle, rst: 0, ov: n.ov, od: n.od, iv: null, id: null, or: null, fail: true });
  return cycles;
}

/** The verdict of a bounded check to depth k (cycles), from a full model-check result. */
export function boundedVerdict(result, k) {
  if (result.failCycle !== null && result.failCycle <= k) return { kind: 'fail', cycle: result.failCycle };
  if (result.fixpoint !== null && k >= result.fixpoint) return { kind: 'proved', states: result.states };
  return { kind: 'bounded' };
}

/** Input sequences a depth-k check covers: 8 input choices per cycle after reset that can affect a check. */
export const sequencesCovered = (k) => INPUTS.length ** Math.max(0, k - 2);

/** Expected number of distinct bins hit after n random tests, with B equally likely bins. */
export const expectedBinsHit = (B, n) => B * (1 - (1 - 1 / B) ** n);
