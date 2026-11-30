// Pure maths and logic for the "Design for test, yield and binning" figures. Every number a learner reads
// in the drawings comes from here, and dftModel.test.js checks it against hand-worked values in the
// chapter.

// ---------- 1. A stuck-at fault in y = (a AND b) OR c ----------

export const NETS = ['a', 'b', 'c', 'n1', 'y'];
export const INPUTS = ['a', 'b', 'c'];

/** All ten single stuck-at faults: each of the five nets stuck at 0 or at 1. */
export const FAULTS = NETS.flatMap((net) => [0, 1].map((v) => ({ id: `${net}/${v}`, net, value: v })));

export const faultName = (f) => (f ? `${f.net} stuck-at-${f.value}` : 'no fault');

/** Values on every net for inputs { a, b, c } (0 or 1), with an optional stuck-at fault forced on one net. */
export function evalCircuit({ a, b, c }, fault = null) {
  const force = (net, v) => (fault && fault.net === net ? fault.value : v);
  const A = force('a', a);
  const B = force('b', b);
  const C = force('c', c);
  const n1 = force('n1', A & B);
  const y = force('y', n1 | C);
  return { a: A, b: B, c: C, n1, y };
}

/** A vector detects a fault when the good and the faulty circuit give different outputs. */
export const detects = (vec, fault) => evalCircuit(vec, null).y !== evalCircuit(vec, fault).y;

export const ALL_VECTORS = Array.from({ length: 8 }, (_, i) => ({ a: (i >> 2) & 1, b: (i >> 1) & 1, c: i & 1 }));
export const vecKey = (v) => `${v.a}${v.b}${v.c}`;

/** Which vectors (as "abc" strings) detect a fault. */
export const detectingVectors = (fault) => ALL_VECTORS.filter((v) => detects(v, fault)).map(vecKey);

/** Faults detected by a set of vectors, and the fault coverage (share of the ten faults). */
export function coverage(vectors) {
  const caught = FAULTS.filter((f) => vectors.some((v) => detects(v, f)));
  return { caught: caught.map((f) => f.id), coverage: caught.length / FAULTS.length };
}

// ---------- 2. A four-flip-flop scan chain ----------

// Chain order: scan_in -> F1 -> F2 -> F3 -> F4 -> scan_out. The logic between the flip-flops is a small
// invented function, so that capture visibly changes the state.
export const SCAN_LOGIC = [
  { label: 'F1 ← F3 AND F4', fn: (q) => q[2] & q[3] },
  { label: 'F2 ← F1 OR F4', fn: (q) => q[0] | q[3] },
  { label: 'F3 ← F1 XOR F2', fn: (q) => q[0] ^ q[1] },
  { label: 'F4 ← NOT F3', fn: (q) => 1 - q[2] },
];

/** What the flip-flops would load from the logic (scan enable = 0). `stuck` optionally forces one logic output. */
export function logicOut(q, stuck = null) {
  return SCAN_LOGIC.map((g, i) => (stuck && stuck.index === i ? stuck.value : g.fn(q)));
}

/**
 * One clock edge. With scan enable = 1 the chain shifts: F1 takes scan_in, each flip-flop takes its left
 * neighbour, and the old F4 leaves on scan_out. With scan enable = 0 every flip-flop captures the logic.
 */
export function scanClock(q, { se, si, stuck = null }) {
  if (se) return { q: [si, q[0], q[1], q[2]], out: q[3] };
  return { q: logicOut(q, stuck), out: null };
}

/** Scan test time in seconds: patterns × (longest chain + capture cycles) ÷ shift clock rate. */
export const scanTestTime = (patterns, chainLength, f, capture = 1) => (patterns * (chainLength + capture)) / f;

// ---------- 3. Fault coverage and escapes (Williams and Brown, 1981) ----------

/** Defect level: the share of shipped chips that are bad, DL = 1 − Y^(1 − T). */
export const defectLevel = (yieldFrac, coverageFrac) => 1 - yieldFrac ** (1 - coverageFrac);
export const ppm = (x) => x * 1e6;

// ---------- 4. Memory BIST: the March C− test ----------

// {⇕(w0); ⇑(r0,w1); ⇑(r1,w0); ⇓(r0,w1); ⇓(r1,w0); ⇕(r0)}: 10 operations per address.
// ⇕ (either order) is run upward here.
export const MARCH_C_MINUS = [
  { dir: 'up', ops: ['w0'], sym: '⇕' },
  { dir: 'up', ops: ['r0', 'w1'], sym: '⇑' },
  { dir: 'up', ops: ['r1', 'w0'], sym: '⇑' },
  { dir: 'down', ops: ['r0', 'w1'], sym: '⇓' },
  { dir: 'down', ops: ['r1', 'w0'], sym: '⇓' },
  { dir: 'up', ops: ['r0'], sym: '⇕' },
];

export const marchOpsPerWord = (march = MARCH_C_MINUS) => march.reduce((n, e) => n + e.ops.length, 0);

/**
 * Runs a march test on an n-word, one-bit-per-word memory with an optional fault and returns every
 * operation in order: { element, addr, op, expect, read, fail, mem }.
 * Faults: { type: 'sa0' | 'sa1', cell } or { type: 'coupling', cell, aggressor } (an inversion coupling
 * fault: when the aggressor cell is written from 0 to 1, the victim cell flips).
 * The memory starts with unknown contents, drawn as null.
 */
export function runMarch(n, fault = null, march = MARCH_C_MINUS) {
  const mem = Array(n).fill(null);
  const stuck = (i) => (fault && fault.cell === i && (fault.type === 'sa0' || fault.type === 'sa1') ? (fault.type === 'sa0' ? 0 : 1) : null);
  for (let i = 0; i < n; i++) if (stuck(i) !== null) mem[i] = stuck(i);
  const steps = [];
  march.forEach((el, e) => {
    const order = el.dir === 'down' ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
    for (const addr of order) {
      for (const op of el.ops) {
        const v = Number(op[1]);
        let read = null;
        let fail = false;
        if (op[0] === 'w') {
          const before = mem[addr];
          mem[addr] = stuck(addr) ?? v;
          if (fault?.type === 'coupling' && fault.aggressor === addr && before === 0 && mem[addr] === 1 && mem[fault.cell] !== null) {
            mem[fault.cell] = 1 - mem[fault.cell];
          }
        } else {
          read = mem[addr];
          fail = read !== v;
        }
        steps.push({ element: e, addr, op, expect: op[0] === 'r' ? v : null, read, fail, mem: [...mem] });
      }
    }
  });
  return steps;
}

/** Index of the first failing read, or -1 when the test passes. */
export const firstFail = (steps) => steps.findIndex((s) => s.fail);

// ---------- 5. Boundary scan between two chips (EXTEST) ----------

/**
 * Chip U1 drives `driven` (one bit per board net) through its boundary cells; chip U2's boundary cells
 * capture what arrives. faults[i] is null, 'open' (a broken solder joint: U2's pin floats and its pull-up
 * reads 1) or 'short' (net i shorted to net i + 1; the pair reads as the AND of both drivers).
 * The pull-up and wired-AND behaviour are illustrative choices; real boards differ.
 */
export function extestCapture(driven, faults) {
  const got = driven.map((d, i) => (faults[i] === 'open' ? 1 : d));
  faults.forEach((f, i) => {
    if (f === 'short' && i + 1 < driven.length) {
      const v = got[i] & got[i + 1];
      got[i] = v;
      got[i + 1] = v;
    }
  });
  return got;
}

// ---------- 6. Yield and dies per wafer ----------

// Areas in mm², defect density D0 in defects per cm², wafer diameter in mm.
export const expectedDefects = (areaMm2, d0) => (areaMm2 / 100) * d0;
export const poissonYield = (areaMm2, d0) => Math.exp(-expectedDefects(areaMm2, d0));
export function murphyYield(areaMm2, d0) {
  const l = expectedDefects(areaMm2, d0);
  return l === 0 ? 1 : ((1 - Math.exp(-l)) / l) ** 2;
}
export const seedsYield = (areaMm2, d0) => 1 / (1 + expectedDefects(areaMm2, d0));
export const negBinomialYield = (areaMm2, d0, alpha) => (1 + expectedDefects(areaMm2, d0) / alpha) ** -alpha;

/** Whole dies per wafer, DPW = π(d/2)²/A − π·d/√(2A): an approximation that ignores scribe lanes. */
export const diesPerWafer = (areaMm2, waferMm = 300) => (Math.PI * (waferMm / 2) ** 2) / areaMm2 - (Math.PI * waferMm) / Math.sqrt(2 * areaMm2);

/** Exact count of square dies of the given area that fit wholly on the wafer, for one grid placement. */
export function countSquareDies(areaMm2, waferMm = 300, offset = [0, 0]) {
  const s = Math.sqrt(areaMm2);
  const r = waferMm / 2;
  const n = Math.ceil(r / s) + 1;
  let count = 0;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x0 = i * s + offset[0] * s;
      const y0 = j * s + offset[1] * s;
      const far = Math.hypot(Math.max(Math.abs(x0), Math.abs(x0 + s)), Math.max(Math.abs(y0), Math.abs(y0 + s)));
      if (far <= r) count++;
    }
  }
  return count;
}

// ---------- 7. Harvesting ----------

/** Binomial probability that at least k of n independent units are good, each good with probability p. */
export function atLeast(n, k, p) {
  if (k <= 0) return 1;
  if (p <= 0) return 0;
  // Walk down from "all n good" so the terms that matter never underflow.
  let total = 0;
  let term = p ** n; // P(n good)
  for (let i = n; i >= k; i--) {
    total += term;
    term = (term * i * (1 - p)) / ((n - i + 1) * p); // P(i - 1 good)
  }
  return total;
}

/**
 * Yield of a die with `units` identical units of `unitMm2` each and `sharedMm2` of logic that must be
 * perfect, when at least `need` units must work (Poisson defects, independent units).
 */
export function harvestYield({ units, unitMm2, sharedMm2, need, d0 }) {
  return poissonYield(sharedMm2, d0) * atLeast(units, need, poissonYield(unitMm2, d0));
}
