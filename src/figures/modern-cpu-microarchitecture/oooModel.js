// Scheduling model for the chapter's six-instruction example (modern CPU microarchitecture): each cycle,
// issue the oldest ready instructions up to the width. An instruction issued in cycle c with latency L
// completes in cycle c + L - 1 and its dependants may issue from cycle c + L. Retirement (not given in
// the chapter, an assumption of this figure) is in program order, from the cycle after completion, up
// to `width` per cycle.

export const LATENCY = { load: 4, add: 1, mul: 3 };
export const MISS_LATENCY = 12; // illustrative: a load that misses the first-level cache

export const PROGRAM = [
  { text: 'lw x1, 0(x10)', op: 'load', dest: 'x1', srcs: ['x10'], deps: [] },
  { text: 'add x2, x1, x3', op: 'add', dest: 'x2', srcs: ['x1', 'x3'], deps: [0] },
  { text: 'lw x4, 0(x11)', op: 'load', dest: 'x4', srcs: ['x11'], deps: [] },
  { text: 'add x5, x4, x6', op: 'add', dest: 'x5', srcs: ['x4', 'x6'], deps: [2] },
  { text: 'mul x7, x2, x5', op: 'mul', dest: 'x7', srcs: ['x2', 'x5'], deps: [1, 3] },
  { text: 'add x8, x9, x9', op: 'add', dest: 'x8', srcs: ['x9', 'x9'], deps: [] },
];

export function latencies(program = PROGRAM, misses = []) {
  return program.map((ins, i) => (ins.op === 'load' && misses.includes(i) ? MISS_LATENCY : LATENCY[ins.op]));
}

/** Issue cycle of every instruction (cycles start at 1). */
export function schedule({ width = 2, outOfOrder = true, misses = [], program = PROGRAM } = {}) {
  const lat = latencies(program, misses);
  const issue = program.map(() => null);
  const readyAt = (i) => Math.max(1, ...program[i].deps.map((d) => (issue[d] === null ? Infinity : issue[d] + lat[d])));
  for (let c = 1; issue.includes(null) && c < 1000; c++) {
    let n = 0;
    for (let i = 0; i < program.length && n < width; i++) {
      if (issue[i] !== null) continue;
      if (readyAt(i) <= c) {
        issue[i] = c;
        n++;
      } else if (!outOfOrder) break; // in order: a stalled instruction blocks every younger one
    }
  }
  return issue;
}

/** Full timeline: issue, complete and retire cycles, plus the cycle the last result is ready. */
export function timeline(opts = {}) {
  const { width = 2, misses = [], program = PROGRAM } = opts;
  const lat = latencies(program, misses);
  const issue = schedule(opts);
  const complete = issue.map((c, i) => c + lat[i] - 1);
  const retire = [];
  const perCycle = {};
  complete.forEach((done, i) => {
    let r = Math.max(done + 1, i ? retire[i - 1] : 0);
    while ((perCycle[r] ?? 0) >= width) r++;
    perCycle[r] = (perCycle[r] ?? 0) + 1;
    retire.push(r);
  });
  return { issue, complete, retire, lat, lastResult: Math.max(...complete), lastRetire: Math.max(...retire) };
}

/** Where instruction i is in cycle c: 'waiting' (in the scheduler), 'executing', 'done' (in the ROB) or 'retired'. */
export function status(t, i, c) {
  if (c < t.issue[i]) return 'waiting';
  if (c <= t.complete[i]) return 'executing';
  if (c < t.retire[i]) return 'done';
  return 'retired';
}

/** Source operands of instruction i that have been produced by cycle c (true = ready). */
export function operandsReady(t, i, c, program = PROGRAM) {
  return program[i].deps.map((d) => t.complete[d] < c);
}

/** Illustrative renaming: each destination gets the next free physical register, from p32 up. */
export function rename(program = PROGRAM) {
  const map = {};
  return program.map((ins, i) => {
    const srcs = ins.srcs.map((s) => map[s] ?? s.replace('x', 'p'));
    const dest = `p${32 + i}`;
    map[ins.dest] = dest;
    return { dest, srcs };
  });
}

// ---- Register renaming ----
// A short program that reuses x1 for a second load. Without renaming, the second load may not write x1
// until the first add has read it (write after read) and the first load has written it (write after
// write). This model treats every such false dependence like a true one: the later instruction waits
// until the earlier one has finished (an assumption of the figure, stated in its note).
export const REUSE_PROGRAM = [
  { text: 'lw x1, 0(x10)', op: 'load', dest: 'x1', srcs: ['x10'] },
  { text: 'add x2, x1, x3', op: 'add', dest: 'x2', srcs: ['x1', 'x3'] },
  { text: 'lw x1, 0(x11)', op: 'load', dest: 'x1', srcs: ['x11'] },
  { text: 'add x4, x1, x5', op: 'add', dest: 'x4', srcs: ['x1', 'x5'] },
];

/**
 * Dependence edges { from, to, kind } with kind 'RAW' (true: needs the value), 'WAR' or 'WAW' (false:
 * only the name is shared). With renaming, every write has its own physical register, so only RAW
 * edges remain.
 */
export function dependences(program = REUSE_PROGRAM, renamed = false) {
  const edges = [];
  program.forEach((ins, j) => {
    // RAW: the nearest older writer of each source
    for (const s of new Set(ins.srcs)) {
      for (let i = j - 1; i >= 0; i--) {
        if (program[i].dest === s) {
          edges.push({ from: i, to: j, kind: 'RAW', reg: s });
          break;
        }
      }
    }
    if (renamed) return;
    for (let i = j - 1; i >= 0; i--) {
      if (program[i].srcs.includes(ins.dest)) edges.push({ from: i, to: j, kind: 'WAR', reg: ins.dest });
      if (program[i].dest === ins.dest) {
        edges.push({ from: i, to: j, kind: 'WAW', reg: ins.dest });
        break;
      }
    }
  });
  return edges;
}

/** Physical names after renaming: each destination gets the next free register from p32 up. */
export function renameNames(program = REUSE_PROGRAM) {
  const map = {};
  return program.map((ins, i) => {
    const srcs = ins.srcs.map((s) => map[s] ?? s);
    const dest = `p${32 + i}`;
    map[ins.dest] = dest;
    return { dest, srcs };
  });
}

/** Out-of-order, `width`-wide schedule where every edge means "wait until that instruction finishes". */
export function scheduleEdges(program, edges, width = 2) {
  const lat = program.map((ins) => LATENCY[ins.op]);
  const issue = program.map(() => null);
  const preds = program.map((_, j) => edges.filter((e) => e.to === j).map((e) => e.from));
  for (let c = 1; issue.includes(null) && c < 1000; c++) {
    let n = 0;
    for (let i = 0; i < program.length && n < width; i++) {
      if (issue[i] !== null) continue;
      const ready = preds[i].every((p) => issue[p] !== null && issue[p] + lat[p] <= c);
      if (ready) {
        issue[i] = c;
        n++;
      }
    }
  }
  const complete = issue.map((c, i) => c + lat[i] - 1);
  return { issue, complete, lat, lastResult: Math.max(...complete) };
}
