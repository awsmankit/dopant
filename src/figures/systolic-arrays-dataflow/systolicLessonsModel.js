// Models for the new figures of the systolic-arrays-dataflow chapter. The shared systolic figures
// (2 x 2 trace, fill and drain, dataflows, tiling, TPU) use ../ai/systolicModel.js.

// ---------- Fetch once, then pass it on ----------

/**
 * Energy of one access at each level of an accelerator's memory hierarchy, relative to one
 * multiply-add (MAC = 1). Sze, Chen, Yang and Emer (2017), Fig. 22, from the Eyeriss work.
 */
export const LEVELS = [
  { id: 'rf', name: 'own register', size: '0.5–1 kB', rel: 1 },
  { id: 'pe', name: 'neighbour PE', size: 'next cell', rel: 2 },
  { id: 'buffer', name: 'on-chip buffer', size: '100–500 kB', rel: 6 },
  { id: 'dram', name: 'DRAM', size: 'off chip', rel: 200 },
];
export const levelCost = (id) => LEVELS.find((l) => l.id === id).rel;

/**
 * Energy to deliver one operand to n PEs that all need it, read from `source` ('buffer' or 'dram').
 * fetch: every PE reads its own copy from the source. pass: one read, then n - 1 hops PE to PE.
 * macs: the n multiply-adds themselves, for scale. Units: one MAC.
 */
export function deliveryCost(n, source = 'buffer') {
  const src = levelCost(source);
  const hop = levelCost('pe');
  return { fetch: n * src, pass: src + (n - 1) * hop, macs: n, ratio: (n * src) / (src + (n - 1) * hop) };
}

/** Buffer reads for C = A x B with N x N matrices: fetching both operands for every MAC, or once each. */
export const bufferReads = (N) => ({ everyMac: 2 * N ** 3, once: 2 * N ** 2 });

/** Han et al. (2015), Fig. 1: energy per 32-bit operation in a 45 nm CMOS process, in picojoules. */
export const HAN_45NM = [
  { op: '32-bit integer add', pJ: 0.1 },
  { op: '32-bit float add', pJ: 0.9 },
  { op: '32-bit register file read', pJ: 1 },
  { op: '32-bit integer multiply', pJ: 3.1 },
  { op: '32-bit float multiply', pJ: 3.7 },
  { op: '32-bit SRAM read', pJ: 5 },
  { op: '32-bit DRAM read', pJ: 640 },
];

// ---------- Row stationary: a 3 x 3 filter over a 5 x 5 input on a 3 x 3 PE set ----------

export const FILTER = [
  [1, 0, -1],
  [2, 0, -2],
  [1, 0, -1],
];
export const INPUT = [
  [3, 1, 2, 0, 1],
  [0, 2, 4, 1, 3],
  [1, 0, 3, 2, 2],
  [2, 1, 0, 4, 1],
  [3, 2, 1, 0, 2],
];

/** One-dimensional sliding dot product of a filter row along an input row (no padding, stride 1). */
export function conv1d(f, row) {
  return Array.from({ length: row.length - f.length + 1 }, (_, x) => f.reduce((s, w, k) => s + w * row[x + k], 0));
}

/** Direct 2-D convolution as neural-network layers compute it (no flip, no padding, stride 1). */
export function conv2d(F, I) {
  const R = F.length;
  const S = F[0].length;
  return Array.from({ length: I.length - R + 1 }, (_, y) =>
    Array.from({ length: I[0].length - S + 1 }, (_, x) => {
      let s = 0;
      for (let r = 0; r < R; r++) for (let k = 0; k < S; k++) s += F[r][k] * I[y + r][x + k];
      return s;
    }),
  );
}

/**
 * Row-stationary mapping (Sze et al. 2017, Fig. 28). PE(r, c) keeps filter row r, slides it along
 * input row r + c, and produces partial-sum row psum. The partial sums of column c are added
 * vertically into output row c. Filter rows are shared along a PE row, input rows along a diagonal
 * (r + c constant), and output rows down a PE column.
 */
export function rowStationary(F = FILTER, I = INPUT) {
  const R = F.length;
  const E = I.length - R + 1; // output rows = PE columns
  const pes = [];
  for (let r = 0; r < R; r++) {
    const row = [];
    for (let c = 0; c < E; c++) row.push({ r, c, filterRow: r, inputRow: r + c, outputRow: c, psum: conv1d(F[r], I[r + c]) });
    pes.push(row);
  }
  const output = Array.from({ length: E }, (_, c) => pes.reduce((acc, row) => acc.map((v, x) => v + row[c].psum[x]), Array(I[0].length - F[0].length + 1).fill(0)));
  return { R, E, pes, output };
}

/** Which PEs touch a given filter row, input row or output row, as [r, c] pairs. */
export function pesUsing(kind, idx, R = 3, E = 3) {
  const out = [];
  for (let r = 0; r < R; r++)
    for (let c = 0; c < E; c++) {
      if ((kind === 'filter' && r === idx) || (kind === 'input' && r + c === idx) || (kind === 'output' && c === idx)) out.push([r, c]);
    }
  return out;
}
