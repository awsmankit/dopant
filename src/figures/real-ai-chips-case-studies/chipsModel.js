// Data and maths for the "Case studies: how real AI chips are built" drawings. Pure, so it is unit-tested
// (chipsModel.test.js). Every value restates the chapter (src/content/real-ai-chips-case-studies.md) and
// its primary sources:
//   TPU v1  Jouppi et al., ISCA 2017 (Table 2, Sections 2, 4, 7)
//   TPU v4  Jouppi et al., ISCA 2023 (Table 4)
//   H100    NVIDIA H100 datasheet (2023) for peaks and bandwidth; H100 architecture whitepaper V1.02 (2022)
//           for the organisation (SMs, caches, links), whose throughput figures were preliminary
//   WSE-2   Lie, IEEE Micro 43(3), 2023;  WSE-3  Lie, Hot Chips 2024 slides
// Operation counts treat one multiply-accumulate (MAC) as two operations throughout.

import { NUMBERS } from '../../data/numbers.js';

const n = (key) => NUMBERS[key].value;

// ---------- the four chips ----------

const H100_FP16_DENSE = n('h100.fp16TensorDense') * 1e12; // 989.5 TFLOPS (datasheet 1,979 with sparsity)
const H100_BW = n('h100.memBandwidth') * 1e12; // 3.35 TB/s
const TPU1_PEAK = n('tpuv1.peak') * 1e12; // 92 TOPS, int8
const TPU1_BW = n('tpuv1.weightBandwidth') * 1e9; // 34 GB/s

export const MiB = 2 ** 20;

export const CHIPS = [
  {
    id: 'tpuv1',
    name: 'TPU v1',
    maker: 'Google',
    source: 'Jouppi et al., ISCA 2017',
    year: 'deployed 2015',
    color: '#2a6b43',
    peak: { value: TPU1_PEAK, unit: 'TOPS', cond: '8-bit integer, dense' },
    onChip: { bytes: 28 * MiB, text: '28 MiB', how: '24 MiB unified buffer + 4 MiB accumulators' },
    mainMem: { bw: TPU1_BW, text: '34 GB/s', level: 'off-chip DDR3 (8 GiB)' },
    power: { watts: 75, text: '75 W', basis: 'TDP; 40 W measured when busy' },
    area: { mm2: 331, text: '≤ 331 mm²', basis: 'not published; at most half of a 662 mm² CPU die' },
    bet: 'Cheap, fast inference, shipped in 15 months: one huge 8-bit matrix unit and almost no control logic (about 2 % of the die).',
    cost: 'Memory bandwidth. Four of its six production apps were limited by the 34 GB/s DDR3; the paper estimates GDDR5 would have about tripled achieved speed for about 10 % more die.',
    unknown: 'The exact die area and production volume; compiler internals beyond the driver.',
  },
  {
    id: 'tpuv4',
    name: 'TPU v4',
    maker: 'Google',
    source: 'Jouppi et al., ISCA 2023',
    year: 'deployed 2020',
    color: '#2457b5',
    peak: { value: 275e12, unit: 'TFLOPS', cond: 'BF16 (or int8), dense' },
    onChip: { bytes: 170 * MiB, text: '170 MiB', how: '128 MiB CMEM + 32 MiB vector memory + 10 MiB SparseCore memory' },
    mainMem: { bw: 1200e9, text: '1,200 GB/s', level: 'HBM2 beside the chip (32 GiB)' },
    power: { watts: 170, text: '170 W', basis: 'measured mean, chip plus HBM; TDP not published' },
    area: { mm2: 600, text: '< 600 mm²', basis: 'upper bound as published' },
    bet: 'Train huge models on up to 4,096 chips: the network is part of the design, with optical switches that rewire the 3D torus around failures.',
    cost: 'A custom optical network (under 5 % of system cost, under 3 % of power) and 5 % of the die for SparseCores that only embeddings use.',
    unknown: 'A TDP, the exact die area, the inside of the matrix units, and the compiler’s algorithms.',
  },
  {
    id: 'h100',
    name: 'H100 SXM',
    maker: 'NVIDIA',
    source: 'NVIDIA datasheet 2023; whitepaper 2022',
    year: 'whitepaper 2022',
    color: '#d9621f',
    peak: { value: H100_FP16_DENSE, unit: 'TFLOPS', cond: 'FP16, dense' },
    onChip: { bytes: 116e6, text: '≈ 116 MB', how: '50 MB L2 + 33 MB of registers + 33 MB of L1 and shared memory (computed)' },
    mainMem: { bw: H100_BW, text: '3.35 TB/s', level: 'HBM3 beside the chip (80 GB)' },
    power: { watts: 700, text: '700 W', basis: 'TDP of the module, “up to”' },
    area: { mm2: 814, text: '814 mm²', basis: 'as published' },
    bet: 'Programmability: keep a full GPU, with 16,896 general cores, caches and a thread scheduler, around the tensor cores, so it runs any workload.',
    cost: 'Area and power on machinery a pure matrix engine would not need. For yield, 12 of 144 SMs and one of six HBM stacks are switched off.',
    unknown: 'The tensor-core design, the floorplan, power per block, and HBM3 energy per bit.',
  },
  {
    id: 'wse2',
    name: 'WSE-2',
    maker: 'Cerebras',
    source: 'Lie, IEEE Micro 2023',
    year: 'article 2023',
    color: '#8e1f6b',
    peak: { value: 7.5e15, unit: 'TFLOPS', cond: 'FP16 or BF16, dense' },
    onChip: { bytes: 850_000 * 48e3, text: '40.8 GB', how: '850,000 cores × 48 kB SRAM (computed)' },
    mainMem: { bw: 20e15, text: '20 PB/s', level: 'on-chip SRAM (there is no off-chip memory for compute)' },
    power: { watts: null, text: 'no figure', basis: 'only “30 mW peak” per core is given' },
    area: { mm2: 46_000, text: '46,000 mm²', basis: 'a whole wafer' },
    bet: 'Remove the memory wall: put all working memory on one wafer of silicon, right beside 850,000 small cores.',
    cost: 'SRAM stores far less per mm² than DRAM, so big models stream their weights in from outside, and the wafer needs a purpose-built system (the CS-2).',
    unknown: 'Chip power, yield and spare-core strategy, how the 20 PB/s was derived, and sustained utilisation on real training.',
  },
];

export const CHIP = Object.fromEntries(CHIPS.map((c) => [c.id, c]));

// ---------- the sortable design-bet table ----------

export const METRICS = [
  {
    id: 'peak',
    label: 'Peak compute',
    get: (c) => c.peak.value,
    text: (c) => `${fmtOps(c.peak.value)} ${c.peak.unit}`,
    cond: (c) => c.peak.cond,
    tag: { tpuv1: 'int8, dense', tpuv4: 'BF16, dense', h100: 'FP16, dense', wse2: 'FP16, dense' },
    odd: ['tpuv1'],
    // Only peaks at the same precision and density can be ranked.
    warn: 'TPU v1’s peak is 8-bit integer; the other three are 16-bit floating point. Rank only TPU v4, H100 and WSE-2 against each other.',
  },
  {
    id: 'bandwidth',
    label: 'Memory bandwidth',
    get: (c) => c.mainMem.bw,
    text: (c) => c.mainMem.text,
    cond: (c) => c.mainMem.level,
    tag: { tpuv1: 'DDR3, off chip', tpuv4: 'HBM2, off chip', h100: 'HBM3, off chip', wse2: 'SRAM, on chip' },
    odd: ['wse2'],
    warn: 'WSE-2’s figure is its on-chip SRAM; the others are DRAM outside the chip. Different memory levels, so the bars do not rank the same thing.',
  },
  {
    id: 'onchip',
    label: 'On-chip memory',
    get: (c) => c.onChip.bytes,
    text: (c) => c.onChip.text,
    cond: (c) => c.onChip.how,
    tag: { tpuv1: 'published', tpuv4: 'published', h100: 'computed', wse2: 'computed' },
    odd: [],
    warn: 'The sources mix binary (MiB) and decimal (MB) units, about 5 % apart; the order of magnitude is what matters here.',
  },
  {
    id: 'power',
    label: 'Power',
    get: (c) => c.power.watts,
    text: (c) => c.power.text,
    cond: (c) => c.power.basis,
    tag: { tpuv1: 'TDP', tpuv4: 'measured mean', h100: 'TDP', wse2: 'not published' },
    odd: ['tpuv4', 'wse2'],
    warn: 'A TDP (what the cooler must handle) and a measured mean are different things, and WSE-2 publishes neither.',
  },
  {
    id: 'area',
    label: 'Silicon area',
    get: (c) => c.area.mm2,
    text: (c) => c.area.text,
    cond: (c) => c.area.basis,
    tag: { tpuv1: 'upper bound', tpuv4: 'upper bound', h100: 'published', wse2: 'published' },
    odd: ['tpuv1', 'tpuv4'],
    warn: 'Both TPU figures are upper bounds; Google did not publish exact die sizes.',
  },
];

export const METRIC = Object.fromEntries(METRICS.map((m) => [m.id, m]));

/** Chips sorted by a metric, largest first; chips without a published value go last. */
export function sortChips(metricId, descending = true) {
  const m = METRIC[metricId];
  return [...CHIPS].sort((a, b) => {
    const va = m.get(a);
    const vb = m.get(b);
    if (va == null) return 1;
    if (vb == null) return -1;
    return descending ? vb - va : va - vb;
  });
}

/** Bar length 0..1 on a log scale spanning the metric's published values. */
export function logShare(metricId, value) {
  if (value == null) return 0;
  const vals = CHIPS.map((c) => METRIC[metricId].get(c)).filter((v) => v != null);
  const lo = Math.log10(Math.min(...vals)) - 0.5;
  const hi = Math.log10(Math.max(...vals));
  return (Math.log10(value) - lo) / (hi - lo);
}

// ---------- roofline ----------

export const ridge = (peak, bw) => peak / bw;
export const attainable = (intensity, peak, bw) => Math.min(peak, intensity * bw);

// Matched conditions: every roof in one view uses the same precision and dense peaks.
export const CONDITIONS = {
  fp16: {
    label: '16-bit float, dense',
    decode: 1, // a batch-1 matrix-vector product: 2 FLOPs per 2-byte weight
    roofs: {
      tpuv4: { peak: 275e12, bw: 1200e9, note: 'BF16, HBM2' },
      h100: { peak: H100_FP16_DENSE, bw: H100_BW, note: 'FP16 dense (datasheet), HBM3' },
      wse2: { peak: 7.5e15, bw: 20e15, note: 'FP16 dense, on-chip SRAM' },
    },
    missing: { tpuv1: 'TPU v1 has no floating-point matrix unit' },
  },
  int8: {
    label: '8-bit integer, dense',
    decode: 2, // 2 operations per 1-byte weight
    roofs: {
      tpuv1: { peak: TPU1_PEAK, bw: TPU1_BW, note: 'int8, DDR3' },
      tpuv4: { peak: 275e12, bw: 1200e9, note: 'int8, HBM2' },
      h100: { peak: 1979e12, bw: H100_BW, note: 'INT8 dense: half the datasheet’s 3,958 with sparsity' },
    },
    missing: { wse2: 'WSE-2’s cores do FP16 and BF16 only' },
  },
};

/** One kernel at `intensity` on every chip of a condition: attainable rate and whether memory limits it. */
export function placeKernel(conditionId, intensity) {
  const cond = CONDITIONS[conditionId];
  return Object.entries(cond.roofs).map(([id, r]) => {
    const rate = attainable(intensity, r.peak, r.bw);
    return { id, rate, ridge: ridge(r.peak, r.bw), memoryBound: intensity < ridge(r.peak, r.bw), share: rate / r.peak };
  });
}

// ---------- the H100 spec-to-roofline worksheet ----------

export const H100_DOCS = {
  datasheet: {
    label: 'Datasheet (2023)',
    preliminary: false,
    peaks: { fp16: { dense: H100_FP16_DENSE, sparse: 1979e12 }, fp8: { dense: 1979e12, sparse: 3958e12 } },
    bw: H100_BW,
    bwText: '3.35 TB/s',
  },
  whitepaper: {
    label: 'Whitepaper V1.02 (2022)',
    preliminary: true,
    peaks: { fp16: { dense: 1000e12, sparse: 2000e12 }, fp8: { dense: 2000e12, sparse: 4000e12 } },
    bw: 3000e9,
    bwText: '3,000 GB/s',
  },
};

export function h100Sheet(doc, precision, sparse) {
  const d = H100_DOCS[doc];
  const peak = d.peaks[precision][sparse ? 'sparse' : 'dense'];
  return { peak, bw: d.bw, bwText: d.bwText, ridge: ridge(peak, d.bw), preliminary: d.preliminary };
}

// ---------- the marketing-ratio check (Hot Chips 2024 slide: WSE-3 against H100) ----------

export const RATIOS = [
  {
    id: 'area',
    label: 'Chip size',
    wse3: 46_225,
    wse3Text: '46,225 mm²',
    slide: 57,
    options: [{ value: 814, text: '814 mm², the die', why: 'Like for like: silicon area.' }],
  },
  {
    id: 'cores',
    label: 'Cores',
    wse3: 900_000,
    wse3Text: '900,000 cores',
    slide: 52,
    options: [
      { value: 16_896 + 528, text: '16,896 FP32 cores + 528 tensor cores', why: 'The slide’s count. It sets one wafer core against a GPU lane or a tensor core: unlike things.' },
      { value: 16_896, text: '16,896 FP32 cores only', why: 'Leaving out the tensor cores, which do almost all the AI maths, changes little but shows the count is a choice.' },
    ],
  },
  {
    id: 'onchip',
    label: 'On-chip memory',
    wse3: 44e9,
    wse3Text: '44 GB',
    slide: 880,
    options: [
      { value: 0.05e9, text: '50 MB, the L2 cache only', why: 'The slide’s choice: it leaves out the GPU’s registers and L1.' },
      { value: 116e6, text: '≈ 116 MB, L2 + registers + L1 and shared memory', why: 'Counts every on-chip SRAM level the whitepaper lists.' },
    ],
  },
  {
    id: 'bandwidth',
    label: 'Memory bandwidth',
    wse3: 21e15,
    wse3Text: '21 PB/s',
    slide: 7000,
    options: [
      { value: 3e12, text: '3 TB/s, 2022 whitepaper (preliminary)', why: 'The slide’s 0.003 PB/s. And it sets on-chip SRAM against off-chip HBM.' },
      { value: H100_BW, text: '3.35 TB/s, datasheet', why: 'The final figure, which the same deck uses elsewhere. Still SRAM against HBM.' },
    ],
  },
];

export const USER_SPEEDUP = { low: 5, high: 20 }; // the same slides: 5× the fastest DGX H100, 20× hyperscale clouds (Llama 3.1 70B)

export const ratio = (row, optionIndex) => row.wse3 / row.options[optionIndex].value;

// ---------- the chapter's worked arithmetic ----------

/** TPU v1: the paper's ridge of about 1,350 counts multiply-accumulates; its 92 TOPS counts two ops per MAC. */
export function tpuv1Ridges() {
  const macsPerSecond = n('tpuv1.macs') * n('tpuv1.clock') * 1e6;
  return { ops: TPU1_PEAK / TPU1_BW, macs: macsPerSecond / TPU1_BW, macsPerSecond };
}

/** WSE-2 dense peak from its core: cores × 4 FMAC units × 2 FLOPs × clock. */
export const wse2PeakFromCores = () => 850_000 * 4 * 2 * 1.1e9;

/** Weight streaming: FLOPs each weight must be used in to keep the wafer busy, and the activation vectors needed. */
export function streamingReuse({ ioBytesPerSecond = 1.2e12 / 8, bytesPerWeight = 2, peak = 7.5e15 } = {}) {
  const weightsPerSecond = ioBytesPerSecond / bytesPerWeight;
  const flopsPerWeight = peak / weightsPerSecond;
  return { weightsPerSecond, flopsPerWeight, vectors: flopsPerWeight / 2 };
}

/** Batch-1 decode reads every weight once per token. */
export const weightReadRate = (tokensPerSecond, weightBytes) => tokensPerSecond * weightBytes;

// ---------- formatting ----------

/** 92e12 -> "92", 989.5e12 -> "989.5", 7.5e15 -> "7,500" (in tera-units). */
export function fmtOps(v) {
  const t = v / 1e12;
  return t >= 1000 ? Math.round(t).toLocaleString('en-GB') : String(Number(t.toPrecision(4)));
}

/** Ratios: 56.8, 379, 7,000 */
export function fmtRatio(r) {
  if (r >= 1000) return Math.round(r).toLocaleString('en-GB');
  if (r >= 100) return String(Math.round(r));
  return r.toFixed(1);
}

/** Rates in TFLOPS/TOPS for read-outs: 0.068, 1.2, 3.35, 7,500 */
export function fmtRate(v) {
  const t = v / 1e12;
  if (t >= 1000) return Math.round(t).toLocaleString('en-GB');
  if (t >= 10) return String(Math.round(t * 10) / 10);
  return String(Number(t.toPrecision(3)));
}

/** Ridge points: 0.375, 229, 295, 2,706 */
export function fmtRidge(v) {
  if (v >= 1000) return Math.round(v).toLocaleString('en-GB');
  if (v >= 10) return String(Math.round(v));
  return String(Number(v.toPrecision(3)));
}
