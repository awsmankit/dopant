// Data and maths for "Memory systems for AI". Units: GB = 1e9 bytes, TB = 1e12 bytes, Gb/s per pin,
// TFLOPS = 1e12 FLOP/s. Every number comes from the chapter's sources (see the comments).

/** Bandwidth in GB/s of `pins` data wires at `gbpsPerPin` Gb/s each: width × rate / 8. */
export const bandwidthGBs = (pins, gbpsPerPin) => (pins * gbpsPerPin) / 8;

/** Per-pin rate in Gb/s of a double-data-rate interface clocked at `mhz` (two transfers per clock). */
export const ddrGbps = (mhz) => (2 * mhz) / 1000;

// ---------- Lesson 1: the memory wall ----------
// FP16 Tensor Core peak (dense) and memory bandwidth. V100 and A100 from the A100 whitepaper (2020),
// H100 SXM from the H100 datasheet (2023; 1,979 TFLOPS "with sparsity" halved).
export const GPUS = [
  { id: 'v100', name: 'V100', year: 2017, doc: 'A100 whitepaper table, 2020', tflops: 125, bandwidthGBs: 900 },
  { id: 'a100', name: 'A100 40 GB', year: 2020, doc: 'A100 whitepaper, 2020', tflops: 312, bandwidthGBs: 1555 },
  { id: 'h100', name: 'H100 SXM', year: 2022, doc: 'H100 datasheet, 2023', tflops: 989.5, bandwidthGBs: 3350 },
];

/** Ridge point in FLOP per byte: the intensity at which memory stops being the limit. */
export const ridge = (g) => (g.tflops * 1000) / g.bandwidthGBs;

/** Fraction of peak a kernel of `intensity` FLOP per byte can reach on chip `g` (roofline). */
export const fractionOfPeak = (intensity, g) => Math.min(1, intensity / ridge(g));

/** Growth of compute and bandwidth from chip a to chip b. */
export const growth = (a, b) => ({ compute: b.tflops / a.tflops, bandwidth: b.bandwidthGBs / a.bandwidthGBs });

// ---------- Lesson 3: four ways to wire DRAM to a processor ----------
// pins = data wires per device; gbps = rate per pin; sites = devices the drawing offers.
//  DDR5: Micron DDR5 page (2026) lists 4800-8800 MT/s and "dual independent channels per DIMM"; its
//        BL16 row says one subchannel fetches a 64-byte line, so a subchannel is 64 B / 16 = 4 B = 32 bits
//        and a DIMM is 2 × 32 = 64 data bits (ECC bits not counted).
//  LPDDR5X: Micron LPDDR5X page (2026): JEDEC x16 one-channel device, top speed grade 10.7 Gb/s.
//  GDDR6X: Micron GDDR6X page: 32 I/O per package, 19-24 Gb/s, example system of 12 packages (384 I/O).
//  HBM2: A100 whitepaper (2020): five 1024-bit stacks at 1215 MHz DDR = 2.43 Gb/s.
export const FAMILIES = [
  {
    id: 'ddr5',
    name: 'DDR5',
    device: 'DIMM (memory stick)',
    unit: 'DIMM',
    pins: 64,
    gbps: 8.8,
    sites: 8,
    where: 'board',
    note: 'Plug-in modules on the board, a long way from the processor. Cheap capacity, few wires, so modest bandwidth.',
  },
  {
    id: 'lpddr5x',
    name: 'LPDDR5X',
    device: '16-bit channel',
    unit: 'channel',
    pins: 16,
    gbps: 10.7,
    sites: 8,
    where: 'board',
    note: 'Low-power memory soldered right beside the processor, as in phones. Narrow 16-bit channels at a fast rate.',
  },
  {
    id: 'gddr6x',
    name: 'GDDR6X',
    device: 'package',
    unit: 'package',
    pins: 32,
    gbps: 24,
    sites: 12,
    where: 'board',
    note: 'Graphics memory soldered in a ring round the processor. Few wires, each pushed very fast.',
  },
  {
    id: 'hbm2',
    name: 'HBM2 (A100)',
    device: 'stack',
    unit: 'stack',
    pins: 1024,
    gbps: ddrGbps(1215),
    sites: 5,
    where: 'package',
    note: 'Stacks of DRAM dies inside the processor’s package, on a silicon interposer. Thousands of short wires, each slow.',
  },
];

export const familyById = (id) => FAMILIES.find((f) => f.id === id);

/** Data wires and bandwidth when `n` devices of family `f` are fitted. */
export function system(f, n) {
  const pins = n * f.pins;
  return { n, pins, perDeviceGBs: bandwidthGBs(f.pins, f.gbps), totalGBs: bandwidthGBs(pins, f.gbps) };
}

/** Data wires needed to reach `targetGBs` at `gbps` per pin. */
export const pinsFor = (targetGBs, gbps) => (targetGBs * 8) / gbps;

// ---------- Lesson 7: the KV cache fills the memory ----------
// The 32-layer, d_model = 4096 model used across the AI chapters (12 × layers × d_model² parameters),
// FP16 weights and FP16 KV cache, 2048-token context, on an 80 GB H100 SXM at 3.35 TB/s (datasheet).
export const MODEL = { layers: 32, dModel: 4096, context: 2048 };
export const params = (m = MODEL) => 12 * m.layers * m.dModel ** 2;
export const weightBytes = (bits = 16, m = MODEL) => (params(m) * bits) / 8;

/** K and V for every layer and token of one sequence, FP16, divided by the KV-head sharing factor. */
export const kvBytes = ({ m = MODEL, context = m.context, bytes = 2, share = 1 } = {}) =>
  (2 * m.layers * m.dModel * context * bytes) / share;

export const H100 = { name: 'H100 SXM', capacityGB: 80, bandwidthGBs: 3350 };

// Attention variants: full multi-head (every query head has its own K and V) and 8 KV heads shared by
// 32 query heads (grouped-query attention), which makes the cache 4× smaller.
export const ATTENTION = [
  { id: 'mha', label: 'Multi-head', long: 'multi-head attention', share: 1 },
  { id: 'gqa', label: '8 KV heads', long: '8 key-value heads for 32 query heads', share: 4 },
];

/** Sequences whose caches fit next to the weights. */
export const maxBatch = ({ chip = H100, share = 1, bits = 16 } = {}) =>
  Math.floor((chip.capacityGB * 1e9 - weightBytes(bits)) / kvBytes({ share }));

/**
 * One decode step for B sequences, memory time only: every weight once plus each sequence's cache.
 * t ≥ (W + B × K) / bandwidth, tokens per second = B / t.
 */
export function decodeStep(B, { chip = H100, share = 1, bits = 16 } = {}) {
  const W = weightBytes(bits);
  const K = kvBytes({ share });
  const bytes = W + B * K;
  const s = bytes / (chip.bandwidthGBs * 1e9);
  return { B, W, K, bytes, ms: s * 1e3, tokensPerS: B / s, usedGB: bytes / 1e9, fits: bytes <= chip.capacityGB * 1e9 };
}

/** The limit as B grows: bandwidth / cache bytes per sequence. */
export const cacheCeiling = ({ chip = H100, share = 1 } = {}) => (chip.bandwidthGBs * 1e9) / kvBytes({ share });

/** Batch at which the cache traffic equals the weight traffic. */
export const crossoverBatch = ({ share = 1, bits = 16 } = {}) => weightBytes(bits) / kvBytes({ share });

/** Plain formatting: thousands separators, `d` decimals. */
export const fmt = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/** GB/s below 2000, TB/s above. */
export const fmtBW = (g) => (g >= 2000 ? `${trim(g / 1000, 2)} TB/s` : `${trim(g, g < 100 ? 1 : 0)} GB/s`);

/** Like fmt, but drops trailing zeros: 24 -> "24", 2.43 -> "2.43", 8.8 -> "8.8". */
export function trim(x, d = 2) {
  return x.toLocaleString('en-US', { maximumFractionDigits: d });
}
