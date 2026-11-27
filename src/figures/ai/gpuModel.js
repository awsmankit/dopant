// SIMT models for the gpu-architecture chapter: warp divergence, coalescing and bank conflicts.

export const WARP = 32;

/** Distinct paths a warp must issue, in first-lane order, and the efficiency of the divergent region. */
export function divergence(cases) {
  const order = [];
  const lanes = new Map();
  cases.forEach((c, lane) => {
    if (!lanes.has(c)) {
      lanes.set(c, []);
      order.push(c);
    }
    lanes.get(c).push(lane);
  });
  const paths = order.map((c) => ({ case: c, lanes: lanes.get(c) }));
  // Each lane needs one pass of work; the warp issues one pass per distinct path.
  return { paths, passes: paths.length, efficiency: 1 / paths.length };
}

/** 32-byte sectors touched by a warp reading 4-byte words with a given stride (aligned start). */
export function sectorsTouched(strideWords, wordBytes = 4, sectorBytes = 32) {
  const s = new Set();
  for (let t = 0; t < WARP; t++) s.add(Math.floor((t * strideWords * wordBytes) / sectorBytes));
  const moved = s.size * sectorBytes;
  return { sectors: s.size, bytesMoved: moved, useful: WARP * wordBytes, efficiency: (WARP * wordBytes) / moved, ids: [...s] };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Shared-memory banks hit when thread t reads word t * stride; degree of conflict = max hits on one bank. */
export function bankAccess(strideWords, banks = 32) {
  const hits = Array(banks).fill(0);
  const bankOf = [];
  for (let t = 0; t < WARP; t++) {
    const b = (t * strideWords) % banks;
    hits[b] += 1;
    bankOf.push(b);
  }
  return { bankOf, hits, degree: Math.max(...hits), gcd: gcd(strideWords, banks) };
}

/** A100 per-SM limits (compute capability 8.0): threads, blocks, warps. */
export const A100_SM = { threads: 2048, blocks: 32, warps: 64, threadsPerBlock: 1024 };

/** Blocks of a given size that can be resident on one SM at once (thread and block limits only). */
export const blocksPerSM = (blockThreads, sm = A100_SM) => Math.min(sm.blocks, Math.floor(sm.threads / blockThreads));

/** Greedy assignment of a grid's blocks to SMs in order; blocks beyond capacity wait. */
export function scheduleBlocks(nBlocks, nSMs, blockThreads) {
  const cap = blocksPerSM(blockThreads);
  return Array.from({ length: nBlocks }, (_, b) => {
    const sm = b % nSMs;
    const slot = Math.floor(b / nSMs);
    return slot < cap ? sm : null;
  });
}

/** One A100 SM sub-partition (whitepaper Figure 7); an SM has four. */
export const PARTITION_UNITS = [
  { id: 'int32', label: 'INT32', count: 16, unit: 'units', note: 'integer and address arithmetic' },
  { id: 'fp32', label: 'FP32', count: 16, unit: 'units', note: 'one FP32 fused multiply-add per clock each' },
  { id: 'fp64', label: 'FP64', count: 8, unit: 'units', note: 'double precision' },
  { id: 'tensor', label: 'Tensor Core', count: 1, unit: 'core', note: '256 FP16 FMA per clock' },
  { id: 'ldst', label: 'LD/ST', count: 8, unit: 'units', note: 'load and store addresses to memory' },
  { id: 'sfu', label: 'SFU', count: 1, unit: 'unit', note: 'special functions: sin, exp, reciprocal' },
  { id: 'regs', label: 'Register file', count: 16384, unit: '32-bit registers (64 KB)', note: 'state of every resident thread' },
  { id: 'sched', label: 'Warp scheduler + dispatch', count: 1, unit: 'each (32 thread/clk)', note: 'issues one warp instruction per clock' },
];
export const PARTITIONS = 4;
export const A100_SMS = 108;
export const BOOST_GHZ = 1.41;

export function unitTotals(id) {
  const u = PARTITION_UNITS.find((p) => p.id === id);
  const perSM = u.count * PARTITIONS;
  return { perSM, chip: perSM * A100_SMS };
}
/** Peak FP32 TFLOPS from the parts: SMs x FP32 units x 2 FLOP x clock. */
export const peakFp32Tflops = () => (A100_SMS * unitTotals('fp32').perSM * 2 * BOOST_GHZ) / 1000;
/** Peak FP16 Tensor TFLOPS: SMs x 4 tensor cores x 256 FMA x 2 x clock. */
export const peakTensorTflops = () => (A100_SMS * unitTotals('tensor').perSM * 256 * 2 * BOOST_GHZ) / 1000;
