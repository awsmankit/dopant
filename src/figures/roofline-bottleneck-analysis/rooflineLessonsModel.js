// Maths for the roofline chapter's own figures: ridge points across three GPU generations, the first
// TPU against its roofline (and what goes wrong when MACs and operations are mixed), and a
// hierarchical roofline with an on-chip memory roof and a no-Tensor-Core ceiling.
// Units: TFLOPS or TOPS = 1e12 per second, GB/s = 1e9 bytes per second.

import { NUMBERS } from '../../data/numbers.js';

const num = (key) => NUMBERS[key].value;

/** Attainable performance: min(peak, bandwidth x intensity). Peak in T/s, bandwidth in GB/s. */
export const attainable = (intensity, peakT, bandwidthGBs) => Math.min(peakT, (bandwidthGBs * intensity) / 1000);

/** Ridge point (per byte): peak / bandwidth. */
export const ridge = (peakT, bandwidthGBs) => (peakT * 1000) / bandwidthGBs;

// ---------- Three generations (dense FP16 on Tensor Cores) ----------

export const GPUS = [
  { id: 'v100', name: 'V100', doc: 'A100 whitepaper comparison, 2020', peak: 125, bw: 900 },
  { id: 'a100', name: 'A100 40 GB', doc: 'whitepaper, 2020', peak: num('a100.fp16Tensor'), bw: num('a100.memBandwidth') },
  { id: 'h100', name: 'H100 SXM', doc: 'datasheet, 2023', peak: num('h100.fp16TensorDense'), bw: num('h100.memBandwidth') * 1000 },
].map((g) => ({ ...g, ridge: ridge(g.peak, g.bw) }));

// ---------- The first TPU (Jouppi et al., ISCA 2017) ----------

export const TPU = {
  macs: num('tpuv1.macs'),
  clockHz: num('tpuv1.clock') * 1e6,
  bwGBs: num('tpuv1.weightBandwidth'),
  quotedPeakTops: num('tpuv1.peak'), // the paper's rounded figure, counting a MAC as two operations
};

/** MACs per second of the matrix unit. */
export const tpuMacRate = () => TPU.macs * TPU.clockHz;

/** Peak in TOPS counting a MAC as two operations (91.75, which the paper rounds to 92). */
export const tpuPeakOps = () => (2 * tpuMacRate()) / 1e12;

/** Ridge per weight byte: unit 'mac' counts one per MAC (the paper's 1350), 'op' counts two. */
export const tpuRidge = (unit = 'mac', bwGBs = TPU.bwGBs) => ((unit === 'op' ? 2 : 1) * tpuMacRate()) / (bwGBs * 1e9);

/** Bandwidth that gives a ridge of `r` MACs per weight byte (the paper's GDDR5 what-if gives 250). */
export const bandwidthForRidge = (r) => tpuMacRate() / r / 1e9;

// Table 1 ("TPU Ops / Weight Byte", read here as MACs per weight byte) and Table 3 (measured TOPS).
export const TPU_APPS = [
  { id: 'mlp0', name: 'MLP0', kind: 'MLP', I: 200, measured: 12.3, batch: 200 },
  { id: 'mlp1', name: 'MLP1', kind: 'MLP', I: 168, measured: 9.7, batch: 168 },
  { id: 'lstm0', name: 'LSTM0', kind: 'LSTM', I: 64, measured: 3.7, batch: 64 },
  { id: 'lstm1', name: 'LSTM1', kind: 'LSTM', I: 96, measured: 2.8, batch: 96 },
  { id: 'cnn0', name: 'CNN0', kind: 'CNN', I: 2888, measured: 86.0, batch: 8 },
  { id: 'cnn1', name: 'CNN1', kind: 'CNN', I: 1750, measured: 14.1, batch: 32 },
];

/**
 * The TPU roof for an app at I MACs per weight byte, in TOPS (two operations per MAC).
 * mode 'mac': x axis in MACs per byte, slope 2 x bandwidth (consistent).
 * mode 'op':  x axis in operations per byte (2 I), slope bandwidth (consistent, same answer).
 * mode 'mixed': x axis in MACs per byte but slope bandwidth (the mistake: the roof is half as high).
 */
export function tpuBound(I, { mode = 'mac', bwGBs = TPU.bwGBs } = {}) {
  const peak = tpuPeakOps(); // 91.75, so the drawn ridge lands exactly on 65 536 x 700 MHz / bandwidth
  if (mode === 'op') return attainable(2 * I, peak, bwGBs);
  if (mode === 'mixed') return attainable(I, peak, bwGBs);
  return attainable(I, peak, 2 * bwGBs);
}

/** x position of an app and of the ridge in each mode. */
export const tpuX = (I, mode) => (mode === 'op' ? 2 * I : I);
// In 'mixed' mode the wrong roof meets the peak at the operations ridge while the axis is in MACs.
export const tpuRidgeForMode = (mode, bwGBs = TPU.bwGBs) => (mode === 'mac' ? tpuRidge('mac', bwGBs) : tpuRidge('op', bwGBs));

/** Growth from the first to the last generation: compute, bandwidth and ridge factors. */
export function generationGrowth(a = GPUS[0], b = GPUS[GPUS.length - 1]) {
  return { compute: b.peak / a.peak, bandwidth: b.bw / a.bw, ridge: b.ridge / a.ridge };
}

export function tpuApp(app, opts = {}) {
  const bound = tpuBound(app.I, opts);
  return { ...app, bound, ratio: app.measured / bound, aboveRoof: app.measured > bound * 1.0001, region: tpuX(app.I, opts.mode ?? 'mac') < tpuRidgeForMode(opts.mode ?? 'mac', opts.bwGBs) ? 'memory' : 'compute' };
}

/** The same halving for the paper's other two chips: peak (counting an FMA as two) / bandwidth / 2. */
export const halfRidge = (peakT, bwGBs) => ridge(peakT, bwGBs) / 2;

// ---------- Hierarchical roofline on the A100 ----------

export const HIER = {
  peak: num('a100.fp16Tensor'), // FP16 on Tensor Cores
  noTensor: 78, // FP16 on the ordinary cores: a ceiling for a kernel that misses the Tensor Cores
  hbm: num('a100.memBandwidth'), // GB/s
  sram: 19000, // GB/s, FlashAttention's estimate for on-chip SRAM on the A100
};

/**
 * A kernel's bound when it has one intensity against HBM and another against on-chip SRAM.
 * Every byte from HBM also crosses the on-chip memories, so iSram <= iHbm.
 */
export function hierBound(iHbm, iSram, { tensor = true } = {}) {
  const limits = [
    { id: 'compute', label: tensor ? 'Tensor Core peak' : 'no-Tensor-Core ceiling', value: tensor ? HIER.peak : HIER.noTensor },
    { id: 'hbm', label: 'HBM bandwidth', value: (HIER.hbm * iHbm) / 1000 },
    { id: 'sram', label: 'on-chip bandwidth', value: (HIER.sram * iSram) / 1000 },
  ];
  const min = limits.reduce((a, b) => (b.value < a.value ? b : a));
  return { bound: min.value, limiter: min.id, limiterLabel: min.label, limits };
}

/** Bytes that must be in flight to sustain a bandwidth against a latency (Little's law). */
export const bytesInFlight = (bwGBs, latencyNs) => bwGBs * latencyNs;
