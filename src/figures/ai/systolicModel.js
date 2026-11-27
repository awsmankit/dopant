// Systolic-array models for the systolic-arrays-dataflow chapter. Everything a learner reads in those
// figures (accumulators, busy counts, utilisation, tile passes) comes from here and is tested against
// the chapter's printed values in systolicModel.test.js.

export const A2 = [
  [1, 2],
  [3, 4],
];
export const B2 = [
  [5, 6],
  [7, 8],
];

export function matmul(A, B) {
  const M = A.length;
  const K = B.length;
  const N = B[0].length;
  return Array.from({ length: M }, (_, i) =>
    Array.from({ length: N }, (_, j) => {
      let s = 0;
      for (let k = 0; k < K; k++) s += A[i][k] * B[k][j];
      return s;
    }),
  );
}

/**
 * Register-level simulation of an output-stationary M x N array computing A (M x K) times B (K x N).
 * Row i of A enters the left edge delayed by i cycles; column j of B enters the top delayed by j.
 * Each PE adds a_in * b_in to its accumulator and passes a right and b down through registers.
 *
 * Returns one record per cycle 0 .. T-1 with, for every PE, the operands it used that cycle (null for
 * an empty slot, which carries 0), the product, and the accumulator after the cycle.
 */
export function simulateOutputStationary(A, B) {
  const M = A.length;
  const K = B.length;
  const N = B[0].length;
  const T = K + M + N - 2;
  const acc = Array.from({ length: M }, () => Array(N).fill(0));
  let aReg = Array.from({ length: M }, () => Array(N).fill(null)); // value each PE passed right last cycle
  let bReg = Array.from({ length: M }, () => Array(N).fill(null)); // value each PE passed down last cycle
  const cycles = [];
  for (let c = 0; c < T; c++) {
    const aEdge = Array.from({ length: M }, (_, i) => {
      const k = c - i;
      return k >= 0 && k < K ? A[i][k] : null;
    });
    const bEdge = Array.from({ length: N }, (_, j) => {
      const k = c - j;
      return k >= 0 && k < K ? B[k][j] : null;
    });
    const pe = [];
    const nextA = Array.from({ length: M }, () => Array(N).fill(null));
    const nextB = Array.from({ length: M }, () => Array(N).fill(null));
    for (let i = 0; i < M; i++) {
      const row = [];
      for (let j = 0; j < N; j++) {
        const a = j === 0 ? aEdge[i] : aReg[i][j - 1];
        const b = i === 0 ? bEdge[j] : bReg[i - 1][j];
        const product = (a ?? 0) * (b ?? 0);
        acc[i][j] += product;
        const busy = a !== null && b !== null;
        row.push({ a, b, product, busy, acc: acc[i][j] });
        nextA[i][j] = a;
        nextB[i][j] = b;
      }
      pe.push(row);
    }
    aReg = nextA;
    bReg = nextB;
    cycles.push({ cycle: c, aEdge, bEdge, pe, busyCount: pe.flat().filter((p) => p.busy).length });
  }
  return { M, K, N, T, cycles, result: acc.map((r) => r.slice()) };
}

/** The cycle (0-based) in which PE(i, j) does its last MAC and its output is complete. */
export const doneCycle = (i, j, K) => i + j + K - 1;

/** Output-stationary latency in cycles for an M x N array and dot-product length K. */
export const latency = (M, N, K) => K + M + N - 2;

/** Fraction of PE-cycles that do a useful MAC. */
export const utilisation = (M, N, K) => K / latency(M, N, K);

/** Number of PEs busy in cycle c: PE(i, j) is busy from cycle i + j to i + j + K - 1. */
export function busyCount(M, N, K, c) {
  let n = 0;
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) if (c >= i + j && c <= i + j + K - 1) n++;
  return n;
}

export const isBusy = (i, j, K, c) => c >= i + j && c <= i + j + K - 1;

/** Weight-stationary utilisation of one isolated R x C tile used by m input rows: m / (m + R + C - 2). */
export const wsTileUtilisation = (m, R, C) => m / (m + R + C - 2);

/** Tile passes and utilisation for a K x N weight matrix on an R x C array. */
export function tiling(K, N, R, C = R) {
  const rows = Math.ceil(K / R);
  const cols = Math.ceil(N / C);
  const passes = rows * cols;
  const positions = passes * R * C;
  const weights = K * N;
  return { rows, cols, passes, positions, weights, utilisation: weights / positions, lastRow: K - (rows - 1) * R, lastCol: N - (cols - 1) * C };
}

/**
 * Buffer traffic per dataflow for C = A (M x K) x B (K x N) run on a K x N (WS), M x N (OS) or
 * M x K (IS) array that holds one operand still. Counts element reads from the global buffer:
 * the stationary matrix is read once; the other two stream past the array once per tile pass and are
 * reused inside it by being passed from PE to PE.
 */
export const DATAFLOWS = [
  {
    id: 'ws',
    name: 'Weight stationary',
    still: 'B',
    stillName: 'weights B',
    flowIn: 'A',
    flowOut: 'C',
    inEdge: 'left',
    outEdge: 'bottom',
    note: 'Each weight is loaded once and used by every input row that streams past. Partial sums flow down and leave the bottom.',
  },
  {
    id: 'os',
    name: 'Output stationary',
    still: 'C',
    stillName: 'outputs C',
    flowIn: 'A',
    flowIn2: 'B',
    inEdge: 'left',
    inEdge2: 'top',
    note: 'Each partial sum stays in its PE until it is finished, so it is never read back or rewritten. A streams right, B streams down.',
  },
  {
    id: 'is',
    name: 'Input stationary',
    still: 'A',
    stillName: 'inputs A',
    flowIn: 'B',
    flowOut: 'C',
    inEdge: 'top',
    outEdge: 'right',
    note: 'Each input value is loaded once and reused for every weight column that streams past. Partial sums flow right and leave the edge.',
  },
];

/** Plain-language account of one cycle of an output-stationary simulation (used as step captions). */
export function describeCycle(sim, c) {
  const cy = sim.cycles[c];
  const parts = [];
  cy.pe.forEach((row, i) =>
    row.forEach((p, j) => {
      if (!p.busy) return;
      const before = p.acc - p.product;
      const done = doneCycle(i, j, sim.K) === c ? ` C[${i}][${j}] is finished.` : '';
      parts.push(`PE(${i},${j}) ${before} + ${p.a} × ${p.b} = ${p.acc}.${done}`);
    }),
  );
  const idle = cy.pe.length * cy.pe[0].length - cy.busyCount;
  return `Cycle ${c}: ${parts.join(' ')}${idle ? ` ${idle} of ${cy.pe.length * cy.pe[0].length} PEs idle.` : ' Every PE is busy.'}`;
}

/** Total MACs completed up to and including cycle c. */
export const macsSoFar = (sim, c) => sim.cycles.slice(0, c + 1).reduce((s, cy) => s + cy.busyCount, 0);

/** MACs done and PE-cycles available in one output-stationary pass. */
export const passCounts = (M, N, K) => ({ macs: M * N * K, peCycles: M * N * latency(M, N, K) });

// ---------- Tiled matrix multiply on a GPU (gpu-architecture chapter) ----------

/**
 * Steps of the shared-memory tiled kernel for one output tile (bi, bj) of an N x N product with
 * TILE x TILE blocks. Per K-step t: load A(bi, t) and B(t, bj) into shared memory, barrier, multiply-
 * accumulate, barrier. Counts are global-memory element reads and multiply-adds for this block.
 */
export function tiledPlan(N = 8, T = 4) {
  const steps = [{ phase: 'start', t: null, reads: 0, macs: 0 }];
  let reads = 0;
  let macs = 0;
  for (let t = 0; t < N / T; t++) {
    reads += 2 * T * T;
    steps.push({ phase: 'load', t, reads, macs });
    steps.push({ phase: 'sync1', t, reads, macs });
    macs += T * T * T;
    steps.push({ phase: 'mac', t, reads, macs });
    steps.push({ phase: 'sync2', t, reads, macs });
  }
  steps.push({ phase: 'write', t: null, reads, macs });
  return steps;
}

/** Global reads for one TILE x TILE output block: tiled (2 T^2 per step) and naive (2N per output). */
export const tileReads = (N = 8, T = 4) => ({ tiled: (N / T) * 2 * T * T, naive: T * T * 2 * N, macs: T * T * N });

// ---------- First-generation TPU matrix unit (Jouppi et al., 2017) ----------
export const TPU = { R: 256, C: 256, clockMHz: 700, ubMiB: 24, accMiB: 4, accSets: 4096, weightGiB: 8, ddrGBs: 34, fifoTiles: 4, pathBytes: 256 };
/** Bytes per second along one 256-byte-wide path at the TPU clock, in GB/s. */
export const tpuPathGBs = (t = TPU) => (t.pathBytes * t.clockMHz * 1e6) / 1e9;
/** Peak TOPS counting a MAC as two operations. */
export const tpuPeakTops = (t = TPU) => (t.R * t.C * 2 * t.clockMHz * 1e6) / 1e12;
/** Weight-stationary timing: the first input row's partial sum for column n leaves the bottom at R - 1 + n. */
export const wsOutputCycle = (n, t = TPU) => t.R - 1 + n;
