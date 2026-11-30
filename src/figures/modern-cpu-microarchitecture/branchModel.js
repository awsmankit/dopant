// Two-bit saturating counter and one-bit (last outcome) branch predictors, as in the chapter
// "Modern CPU microarchitecture". Outcomes are booleans: true = taken.

export const STATES = [
  { value: 0, name: 'Strongly not taken', short: 'strong N', predict: false },
  { value: 1, name: 'Weakly not taken', short: 'weak N', predict: false },
  { value: 2, name: 'Weakly taken', short: 'weak T', predict: true },
  { value: 3, name: 'Strongly taken', short: 'strong T', predict: true },
];

export const predictTwoBit = (state) => state >= 2;
export const nextTwoBit = (state, taken) => (taken ? Math.min(3, state + 1) : Math.max(0, state - 1));

/** Trace a two-bit counter over outcomes: one row per execution. */
export function traceTwoBit(outcomes, start = 2) {
  const rows = [];
  let s = start;
  for (const taken of outcomes) {
    const prediction = predictTwoBit(s);
    const next = nextTwoBit(s, taken);
    rows.push({ state: s, prediction, taken, hit: prediction === taken, next });
    s = next;
  }
  return rows;
}

/** Trace a one-bit predictor (predicts the last outcome). `start` is the initial prediction. */
export function traceOneBit(outcomes, start = true) {
  const rows = [];
  let last = start;
  for (const taken of outcomes) {
    rows.push({ prediction: last, taken, hit: last === taken });
    last = taken;
  }
  return rows;
}

export const misses = (rows) => rows.filter((r) => !r.hit).length;

/** A loop branch that is taken `iterations - 1` times and not taken once at the exit. */
export function loopPattern(iterations = 10) {
  return Array.from({ length: iterations }, (_, i) => i < iterations - 1);
}

export function repeat(pattern, times) {
  return Array.from({ length: times }, () => pattern).flat();
}

/** The figure's default trace: the end of one 10-iteration loop run and the start of the next. */
export const DEFAULT_TRACE = [...loopPattern(10), true, true];

/**
 * A history-based predictor for one branch: a table of 2^bits two-bit counters, indexed by the last
 * `bits` outcomes of the branch. With one branch, gshare's XOR with the address only permutes the
 * table, so this is what gshare does for it. Counters start at `init` (1 = weakly not taken) and the
 * history starts as all not taken. Returns the number of mispredictions.
 */
export function historyMisses(outcomes, bits, init = 1) {
  const size = 2 ** bits;
  const table = new Array(size).fill(init);
  let hist = 0;
  let m = 0;
  for (const taken of outcomes) {
    const i = hist % size;
    if (predictTwoBit(table[i]) !== taken) m++;
    table[i] = nextTwoBit(table[i], taken);
    hist = ((hist * 2) + (taken ? 1 : 0)) % size;
  }
  return m;
}

/** Accuracy as a fraction of predictions that were right. */
export const accuracy = (rows) => (rows.length ? rows.filter((r) => r.hit).length / rows.length : 1);

// ---- What a wrong guess costs ----
// CPI = ideal CPI + (branches per instruction) x (misprediction rate) x (penalty in cycles).
// The chapter's illustrative core: 6-wide (ideal CPI 1/6), 20 % branches, 15-cycle penalty.
export const COST = { width: 6, branchShare: 0.2, penalty: 15 };

export function mispredictCpi(missRate, { width, branchShare, penalty } = COST) {
  const ideal = 1 / width;
  const flush = branchShare * missRate * penalty;
  return { ideal, flush, cpi: ideal + flush, ipc: 1 / (ideal + flush), lostShare: flush / (ideal + flush) };
}
