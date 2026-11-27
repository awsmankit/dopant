// Roofline, workload and decode models for the roofline, workloads and memory chapters. All quantities
// are in SI units unless the name says otherwise (TFLOPS = 1e12 FLOP/s, GB/s = 1e9 B/s).

/** A100 40 GB, 2020 whitepaper: one memory system, several compute roofs. */
export const A100 = {
  name: 'A100 40 GB',
  bandwidthGBs: 1555,
  capacityGB: 40,
  roofs: [
    { id: 'fp32', label: 'FP32', long: 'FP32, ordinary cores', tflops: 19.5 },
    { id: 'fp16', label: 'FP16 (non-tensor)', long: 'FP16, ordinary cores', tflops: 78 },
    { id: 'tf32', label: 'TF32 tensor', long: 'TF32 on Tensor Cores', tflops: 156 },
    { id: 'fp16tc', label: 'FP16/BF16 tensor', long: 'FP16 or BF16 on Tensor Cores', tflops: 312 },
  ],
};

/** Attainable performance in TFLOPS: min(peak, bandwidth x intensity). */
export const attainable = (intensity, peakTflops, bandwidthGBs) => Math.min(peakTflops, (bandwidthGBs * intensity) / 1000);

/** Ridge point in FLOP per byte: peak / bandwidth. */
export const ridge = (peakTflops, bandwidthGBs) => (peakTflops * 1000) / bandwidthGBs;

export const region = (intensity, peakTflops, bandwidthGBs) => (intensity < ridge(peakTflops, bandwidthGBs) ? 'memory' : 'compute');

/** Linear layer of K x N weights applied to M tokens, b bytes per element: minimum-traffic intensity. */
export function linearIntensity(M, K = 4096, N = 4096, b = 2) {
  return (2 * M * K * N) / ((M * K + K * N + M * N) * b);
}

/** Smallest token count whose linear-layer intensity reaches `target` (continuous solution). */
export function tokensForIntensity(target, K = 4096, N = 4096, b = 2) {
  // 2MKN = target b (MK + KN + MN)  ->  M (2KN - target b (K + N)) = target b K N
  return (target * b * K * N) / (2 * K * N - target * b * (K + N));
}

/** Square GEMM n x n x n with b-byte operands: 2n^3 / (3 n^2 b). */
export const gemmIntensity = (n, b = 2) => (2 * n ** 3) / (3 * n * n * b);

/** Kernels of the previous chapter, with the intensities the roofline chapter places on the A100. */
export const KERNELS = [
  { id: 'relu', label: 'Element-wise (ReLU)', short: 'element-wise', intensity: 0.25 },
  { id: 'decode', label: 'Decode linear layer, 1 token', short: 'decode, 1 token', intensity: linearIntensity(1) },
  { id: 'lin8', label: 'Linear layer, 8 tokens', short: '8 tokens', intensity: linearIntensity(8) },
  { id: 'lin64', label: 'Linear layer, 64 tokens', short: '64 tokens', intensity: linearIntensity(64) },
  { id: 'lin256', label: 'Linear layer, 256 tokens', short: '256 tokens', intensity: linearIntensity(256) },
  { id: 'attnFused', label: 'Fused attention, 2048-token prefill', short: 'fused attention', intensity: 1024 },
  { id: 'gemm', label: 'Square GEMM 4096 x 4096 x 4096', short: '4096³ GEMM', intensity: gemmIntensity(4096) },
];

// ---------- The 32-layer, d_model = 4096 model used across the chapters ----------

export const MODEL = {
  layers: 32,
  dModel: 4096,
  context: 2048,
  get params() {
    return 12 * this.layers * this.dModel ** 2;
  },
};

/** Weight bytes for `bitsPerWeight`-bit weights. */
export const weightBytes = (bitsPerWeight = 16, params = MODEL.params) => (params * bitsPerWeight) / 8;

/** FP16 K and V for every layer and token of one sequence, divided by the sharing factor of grouped-query attention. */
export const kvBytesPerSequence = ({ layers = MODEL.layers, dModel = MODEL.dModel, context = MODEL.context, bytes = 2, kvShare = 1 } = {}) =>
  (2 * layers * dModel * context * bytes) / kvShare;

/** FLOPs per decoded token: 2N for the weights plus 4 x context x d_model x layers for attention. */
export const flopsPerToken = ({ withAttention = true } = {}) =>
  2 * MODEL.params + (withAttention ? 4 * MODEL.context * MODEL.dModel * MODEL.layers : 0);

/**
 * One decode step for a batch of B sequences on a chip with `tflops` and `bandwidthGBs`.
 * withCache = false is the chapter's "if the cache were free" column: weights only, 2N FLOPs per token.
 */
export function decodeStep(B, { tflops = 312, bandwidthGBs = 1555, withCache = true, kvShare = 1, bitsPerWeight = 16 } = {}) {
  const bytes = weightBytes(bitsPerWeight) + (withCache ? B * kvBytesPerSequence({ kvShare }) : 0);
  const memoryS = bytes / (bandwidthGBs * 1e9);
  const computeS = (B * flopsPerToken({ withAttention: withCache })) / (tflops * 1e12);
  const stepS = Math.max(memoryS, computeS);
  return { B, bytes, memoryMs: memoryS * 1e3, computeMs: computeS * 1e3, stepMs: stepS * 1e3, tokensPerS: B / stepS, bound: memoryS >= computeS ? 'memory' : 'compute' };
}

/** Throughput limit as B grows when every sequence brings its own cache: bandwidth / cache bytes. */
export const cacheLimitTokensPerS = ({ bandwidthGBs = 1555, kvShare = 1 } = {}) => (bandwidthGBs * 1e9) / kvBytesPerSequence({ kvShare });

/** Sequences that fit next to the weights. */
export const capacitySequences = (capacityGB, { kvShare = 1, bitsPerWeight = 16 } = {}) =>
  Math.floor((capacityGB * 1e9 - weightBytes(bitsPerWeight)) / kvBytesPerSequence({ kvShare }));

/** Batch at which weights-only decode meets the compute roof. */
export const weightsOnlyComputeBatch = ({ tflops = 312, bandwidthGBs = 1555 } = {}) =>
  ((tflops * 1e12) / (bandwidthGBs * 1e9)) * (weightBytes(16) / flopsPerToken({ withAttention: false }));

// ---------- Decode speed by chip (memory chapter) ----------

export const CHIPS = [
  { id: 'a100', name: 'A100 40 GB', source: 'whitepaper, 2020', bandwidthGBs: 1555 },
  { id: 'h100', name: 'H100 SXM', source: 'datasheet, 2023', bandwidthGBs: 3350 },
  { id: 'h200', name: 'H200', source: 'NVIDIA page', bandwidthGBs: 4800 },
];

export const WEIGHT_FORMATS = [
  { id: 'fp16', label: 'FP16', bits: 16 },
  { id: 'int8', label: '8-bit', bits: 8 },
  { id: 'int4', label: '4-bit', bits: 4 },
];

/** Single-stream, weights-only decode bound. */
export function singleStream(bandwidthGBs, bits) {
  const bytes = weightBytes(bits);
  const ms = (bytes / (bandwidthGBs * 1e9)) * 1e3;
  return { bytes, ms, tokensPerS: 1000 / ms };
}

/**
 * A kernel on a single roof: its ceiling at intensity I, a measured performance that is `fraction` of
 * that ceiling, and the headroom (how many times faster tuning could make it at most).
 */
export function kernelOnRoof(intensity, fraction, peakTflops = 312, bandwidthGBs = 1555) {
  const ceiling = attainable(intensity, peakTflops, bandwidthGBs);
  const measured = ceiling * fraction;
  return { ceiling, measured, headroom: ceiling / measured, region: region(intensity, peakTflops, bandwidthGBs), percentOfPeak: (ceiling / peakTflops) * 100 };
}

/** Number formatting shared by the AI figures: 3 significant figures, no exponent below 1e6. */
export function fmt(x, sig = 3) {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-3) return x.toExponential(sig - 1).replace('e+', 'e');
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
  return Number(x.toFixed(digits)).toLocaleString('en-US', { maximumFractionDigits: digits });
}

/** Ridge points are quoted to one decimal in the chapter (12.5, 50.2, 100.3, 200.6). */
export const ridgeLabel = (r) => r.toFixed(1);

/** Whole numbers with thousands separators (token rates). */
export const fmtInt = (x) => Math.round(x).toLocaleString('en-US');

/** FLOPs and minimum bytes of a K x N linear layer on M tokens (b bytes per element). */
export const linearCounts = (M, K = 4096, N = 4096, b = 2) => ({ flops: 2 * M * K * N, weightBytes: K * N * b, activationBytes: (M * K + M * N) * b });

/** Points the roofline chapter places on the A100 FP16 Tensor Core roof (intensities in FLOP/byte). */
export const PLACEMENT = [
  { id: 'relu', label: 'element-wise', intensity: 0.25 },
  { id: 'decode', label: 'decode linear + attention', intensity: linearIntensity(1) },
  { id: 'lin8', label: 'linear, 8 tokens', intensity: linearIntensity(8) },
  { id: 'lin64', label: 'linear, 64 tokens', intensity: linearIntensity(64) },
  { id: 'lin256', label: 'linear, 256 tokens', intensity: linearIntensity(256) },
  { id: 'attn', label: 'attention, 2048-token prefill', intensity: 60, moved: 1024, move: 'fuse' },
  { id: 'gemm', label: '4096³ GEMM', intensity: gemmIntensity(4096) },
];
/** Decode linear layer with 8-bit weights: half the bytes, twice the intensity. */
export const decodeInt8Intensity = () => linearIntensity(1, 4096, 4096, 1);

/**
 * One attention layer for a sequence of N tokens (all heads; FP16). Unfused: Q, K, V and O once plus the
 * score matrix written, read, probabilities written and read (4 x S). Fused: Q, K, V and O only.
 */
export function attentionCounts(N, { dModel = 4096, heads = 32, b = 2 } = {}) {
  const dh = dModel / heads;
  const scoreBytes = heads * N * N * b;
  const qkvoBytes = 4 * N * dModel * b;
  const flops = 4 * N * N * dModel;
  const unfused = qkvoBytes + 4 * scoreBytes;
  return { dh, scoreBytes, qkvBytes: 3 * N * dModel * b, flops, flopsPerHeadMatmul: 2 * N * N * dh, unfusedBytes: unfused, fusedBytes: qkvoBytes, unfusedIntensity: flops / unfused, fusedIntensity: flops / qkvoBytes };
}
