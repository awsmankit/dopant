// Maths and data for the "Measuring performance" chapter. Every number a figure shows comes from here,
// and perfModel.test.js checks each one against values worked by hand in the chapter.

// ---- The iron law -------------------------------------------------------------------------------

/** Clock cycles a run takes: instructions × CPI. */
export function cycles(instructions, cpi) {
  return instructions * cpi;
}

/** Run time in seconds: instructions × CPI × clock period = instructions × CPI ÷ clock frequency. */
export function execTime(instructions, cpi, clockHz) {
  return (instructions * cpi) / clockHz;
}

/** MIPS (millions of instructions per second) = instructions ÷ (time × 10^6). */
export function mips(instructions, seconds) {
  return instructions / (seconds * 1e6);
}

/** The chapter's two machines: 10^9 instructions of the same program. */
export const MACHINES = {
  A: { name: 'Machine A', instructions: 1e9, cpi: 1.2, clockHz: 3e9 },
  B: { name: 'Machine B', instructions: 1e9, cpi: 0.9, clockHz: 2.5e9 },
};

// ---- Weighted CPI -------------------------------------------------------------------------------

/**
 * CPI of a program from its instruction mix: the average of each kind's cycles, weighted by how often
 * that kind runs. `mix`: [{ name, share, cycles }]; shares need not add to 1 (they are normalised).
 */
export function weightedCpi(mix) {
  const total = mix.reduce((n, k) => n + k.share, 0);
  return mix.reduce((n, k) => n + k.share * k.cycles, 0) / total;
}

/** Each kind's contribution to CPI: share × cycles (the area of its column in the drawing). */
export function cpiContributions(mix) {
  const total = mix.reduce((n, k) => n + k.share, 0);
  return mix.map((k) => ({ name: k.name, part: (k.share * k.cycles) / total }));
}

/** The example mix from Wikipedia's "Cycles per instruction" article (a simple multi-cycle processor). */
export const EXAMPLE_MIX = [
  { name: 'load', share: 0.5, cycles: 5 },
  { name: 'store', share: 0.25, cycles: 4 },
  { name: 'arithmetic', share: 0.15, cycles: 4 },
  { name: 'branch', share: 0.08, cycles: 3 },
  { name: 'jump', share: 0.02, cycles: 3 },
];

// ---- Amdahl and Gustafson -----------------------------------------------------------------------

/** Fixed-size speedup when a fraction p of the time is made n times faster: 1 / ((1 - p) + p / n). */
export function amdahl(p, n) {
  return 1 / (1 - p + p / n);
}

/** Amdahl's ceiling as n grows without limit: 1 / (1 - p). */
export function amdahlLimit(p) {
  return 1 / (1 - p);
}

/** Gustafson's scaled speedup, s = serial share of the run on the n-processor machine: n + (1 - n) s. */
export function gustafson(s, n) {
  return n + (1 - n) * s;
}

/** Time of the fixed job on n processors, with one processor's time = 1. */
export function fixedJobTime(p, n) {
  return { serial: 1 - p, parallel: p / n, total: 1 - p + p / n };
}

/**
 * Offloading part of a run to an accelerator. `total` seconds originally, of which a fraction p is the
 * kernel; the accelerator runs the kernel `factor` times faster and moving data costs `transfer` s.
 */
export function offloadRun({ total, p, factor, transfer = 0 }) {
  const serial = total * (1 - p);
  const kernel = (total * p) / factor;
  const time = serial + kernel + transfer;
  // ceiling: Amdahl's limit 1 / (1 - p); best: the limit once the transfer time is counted too.
  return { serial, kernel, transfer, time, speedup: total / time, ceiling: amdahlLimit(p), best: total / (serial + transfer) };
}

// ---- Wall-clock time and CPU time ---------------------------------------------------------------

/**
 * An illustrative program: `serial` s of work on one thread, then `wait` s waiting for a disk or an
 * accelerator, then `parallel` s of work shared evenly by `threads` threads. CPU time adds up every
 * thread's busy time; wall-clock time is start to finish.
 */
export function wallAndCpu({ serial, wait, parallel, threads }) {
  const wall = serial + wait + parallel / threads;
  const cpu = serial + parallel;
  return { wall, cpu, parallelWall: parallel / threads };
}

// ---- Repeated runs ------------------------------------------------------------------------------

/** The chapter's twelve invented run times in seconds; run 1 is the cold (warm-up) run. */
export const RUNS = [10.8, 10.1, 10.2, 10.0, 10.3, 10.1, 10.2, 10.4, 10.1, 10.2, 10.0, 10.3];

/** Two-sided 95 % Student t values by degrees of freedom (1 to 30). */
const T95 = [NaN, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];

export function tValue95(df) {
  if (df < 1 || df >= T95.length) throw new RangeError(`no t value for ${df} degrees of freedom`);
  return T95[df];
}

export function mean(xs) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Sample standard deviation (divides by n - 1). */
export function sampleSd(xs) {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((n, x) => n + (x - m) ** 2, 0) / (xs.length - 1));
}

/** Mean, median, sample standard deviation and the half-width of the 95 % confidence interval of the mean. */
export function runStats(xs) {
  const n = xs.length;
  if (n < 2) return { n, mean: n ? xs[0] : NaN, median: n ? xs[0] : NaN, sd: NaN, ci: NaN };
  const sd = sampleSd(xs);
  return { n, mean: mean(xs), median: median(xs), sd, ci: (tValue95(n - 1) * sd) / Math.sqrt(n) };
}

/** Nearest-rank percentile: the value at rank ceil(q × n) of the sorted list. */
export function nearestRank(xs, q) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(1, Math.ceil(q * s.length)) - 1];
}

/** Chance that a request waiting on n servers meets at least one slow one, if each is slow with chance q. */
export function fanOutSlow(q, n) {
  return 1 - (1 - q) ** n;
}

export function harmonicMean(xs) {
  return xs.length / xs.reduce((n, x) => n + 1 / x, 0);
}

export function geometricMean(xs) {
  return Math.exp(xs.reduce((n, x) => n + Math.log(x), 0) / xs.length);
}

/** Energy per task (J), energy-delay product (J·s) and ED²P (J·s²) for a design drawing `watts` for `seconds`. */
export function energyMetrics(watts, seconds) {
  const e = watts * seconds;
  return { energy: e, edp: e * seconds, ed2p: e * seconds * seconds };
}

// ---- A profile ----------------------------------------------------------------------------------

/**
 * The chapter's invented profile of one training step on a CPU, as a call tree. `share` is the fraction
 * of samples in which the function was on the stack (its width in a flame graph).
 */
export const PROFILE = {
  name: 'main',
  share: 1,
  children: [
    {
      name: 'train_step',
      share: 0.95,
      children: [
        { name: 'forward', share: 0.5, children: [
          { name: 'matmul', share: 0.35, children: [{ name: 'gemm_kernel', share: 0.33, children: [] }] },
          { name: 'layernorm', share: 0.08, children: [] },
          { name: 'gelu', share: 0.07, children: [] },
        ] },
        { name: 'backward', share: 0.4, children: [] },
        { name: 'optimizer', share: 0.05, children: [] },
      ],
    },
  ],
};

/**
 * Lays a call tree out as a flame graph: depth counts up from the root, children are sorted
 * alphabetically (the x axis is not time) and packed from the left edge of their parent.
 * Returns boxes { name, depth, x0, share, self } with x0 and share as fractions of the whole width.
 */
export function layoutFlame(root) {
  const boxes = [];
  const walk = (node, depth, x0) => {
    const kids = [...node.children].sort((a, b) => a.name.localeCompare(b.name));
    const childTotal = kids.reduce((n, k) => n + k.share, 0);
    boxes.push({ name: node.name, depth, x0, share: node.share, self: node.share - childTotal });
    let x = x0;
    for (const k of kids) {
      walk(k, depth + 1, x);
      x += k.share;
    }
  };
  walk(root, 0, 0);
  return boxes;
}
