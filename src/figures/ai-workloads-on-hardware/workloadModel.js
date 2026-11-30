// Counting model for "What neural networks ask of hardware". Pure, so it is unit-tested against the
// hand-worked values printed in src/content/ai-workloads-on-hardware.md (workloadModel.test.js).
//
// Conventions (the chapter's): one multiply-accumulate = 2 FLOPs; "bytes" are the minimum traffic, every
// input read once and every output written once; FP16 = 2 bytes per value.

export const FP16 = 2;

/** C = A × B with A of M × K, B of K × N, C of M × N, b bytes per value. */
export function gemm(M, N, K, b = FP16) {
  const flops = 2 * M * N * K;
  const bytesA = M * K * b;
  const bytesB = K * N * b;
  const bytesC = M * N * b;
  const bytes = bytesA + bytesB + bytesC;
  return { M, N, K, flops, bytesA, bytesB, bytesC, bytes, intensity: flops / bytes };
}

/** A linear layer: M tokens (rows of A) times a K × N weight matrix (B). */
export const linear = (tokens, inWidth, outWidth, b = FP16) => gemm(tokens, outWidth, inWidth, b);

/**
 * A 2-D convolution written as a GEMM (im2col): M = batch × output positions, K = C_in × R × S, N = C_out.
 * `ideal` reads the input and the weights once and writes the output once; `im2col` also writes the
 * unrolled patch matrix to memory and reads it back.
 */
export function convAsGemm({ batch = 1, H = 56, W = 56, cin = 64, cout = 64, R = 3, S = 3, b = FP16 } = {}) {
  const M = batch * H * W;
  const K = cin * R * S;
  const N = cout;
  const flops = 2 * M * N * K;
  const input = batch * H * W * cin * b;
  const weights = K * N * b;
  const output = M * N * b;
  const patches = M * K * b;
  const ideal = input + weights + output;
  const im2col = ideal + 2 * patches;
  return { M, K, N, flops, input, weights, output, patches, ideal, im2col, intensityIdeal: flops / ideal, intensityIm2col: flops / im2col };
}

// ---------- The example model: the shape of the smallest model in Table 2 of the LLaMA paper ----------
// 32 layers, d_model = 4096, 32 heads of 128, d_ff = 4 × d_model, ordinary multi-head attention, FP16.

export const MODEL = { layers: 32, dModel: 4096, heads: 32, headDim: 128, dff: 16384, b: FP16 };

/** Non-embedding parameters of a standard decoder: 4 d² for attention plus 8 d² for the MLP, per layer. */
export const transformerParams = (layers = MODEL.layers, d = MODEL.dModel) => 12 * layers * d * d;

/** Forward pass: one MAC (2 FLOPs) per parameter per token. Training adds two backward GEMMs: 6N. */
export const forwardFlopsPerToken = (params) => 2 * params;
export const trainingFlopsPerToken = (params) => 6 * params;

/** Bytes per parameter in mixed-precision Adam (ZeRO paper): FP16 weight and gradient, FP32 master, momentum, variance. */
export const TRAINING_BYTES = [
  { id: 'weight', label: 'FP16 weights', bytes: 2 },
  { id: 'grad', label: 'FP16 gradients', bytes: 2 },
  { id: 'master', label: 'FP32 master copy', bytes: 4 },
  { id: 'momentum', label: 'FP32 momentum', bytes: 4 },
  { id: 'variance', label: 'FP32 variance', bytes: 4 },
];
export const TRAINING_BYTES_PER_PARAM = TRAINING_BYTES.reduce((s, r) => s + r.bytes, 0);
export const INFERENCE_BYTES_PER_PARAM = 2;

/** Memory before activations, in bytes. */
export const trainingMemory = (params) => params * TRAINING_BYTES_PER_PARAM;
export const inferenceMemory = (params) => params * INFERENCE_BYTES_PER_PARAM;

/** Attention for one sequence of N tokens, one layer, all heads: QKᵀ and PV, no causal discount. */
export function attentionLayer(N, { dModel = MODEL.dModel, heads = MODEL.heads, b = FP16 } = {}) {
  const flops = 4 * N * N * dModel;
  const scoreBytes = heads * N * N * b;
  const qkvBytes = 3 * N * dModel * b;
  return { flops, scoreBytes, qkvBytes, extraUnfusedBytes: 4 * scoreBytes };
}

/**
 * KV cache: one key and one value vector per layer, per key-value head, per token, per sequence.
 * bytes = 2 × layers × kvHeads × headDim × tokens × sequences × b.
 */
export function kvCacheBytes({ layers = MODEL.layers, kvHeads = MODEL.heads, headDim = MODEL.headDim, tokens = 1, sequences = 1, b = FP16 } = {}) {
  return 2 * layers * kvHeads * headDim * tokens * sequences * b;
}

export const MiB = 2 ** 20;
export const GiB = 2 ** 30;

// ---------- One decoder layer, operation by operation ----------

export const OPS = [
  { id: 'qkv', label: 'QKV projection', short: 'QKV' },
  { id: 'attn', label: 'Attention (QKᵀ and PV)', short: 'Attn' },
  { id: 'out', label: 'Output projection', short: 'Out' },
  { id: 'up', label: 'MLP up', short: 'Up' },
  { id: 'down', label: 'MLP down', short: 'Down' },
];

/**
 * FLOPs and minimum bytes of each operation in one layer.
 * prefill: one sequence of `tokens` tokens processed together.
 * decode: `batch` sequences each add one token, attending to `context` cached tokens.
 * Attention bytes assume the fused form: read Q, K and V (or the cache), write the output; no score matrix.
 */
export function layerOps({ mode = 'prefill', tokens = 2048, batch = 1, context = 2048, dModel = MODEL.dModel, dff = MODEL.dff, b = FP16 } = {}) {
  const d = dModel;
  const M = mode === 'prefill' ? tokens : batch;
  const lin = {
    qkv: linear(M, d, 3 * d, b),
    out: linear(M, d, d, b),
    up: linear(M, d, dff, b),
    down: linear(M, dff, d, b),
  };
  let attn;
  if (mode === 'prefill') {
    attn = { flops: 4 * tokens * tokens * d, bytes: 4 * tokens * d * b };
  } else {
    // per sequence: q and o (2 × d values) plus the cached K and V (2 × context × d values)
    attn = { flops: batch * 4 * context * d, bytes: batch * (2 * context * d + 2 * d) * b };
  }
  const rows = OPS.map((op) => {
    const r = op.id === 'attn' ? attn : lin[op.id];
    return { ...op, flops: r.flops, bytes: r.bytes, intensity: r.flops / r.bytes };
  });
  const flops = rows.reduce((s, r) => s + r.flops, 0);
  const bytes = rows.reduce((s, r) => s + r.bytes, 0);
  const weightBytes = ['qkv', 'out', 'up', 'down'].reduce((s, id) => s + lin[id].bytesB, 0);
  return { mode, rows, flops, bytes, intensity: flops / bytes, weightBytes };
}

/**
 * A modelled profile (not a measurement): each operation takes the longer of its compute time and its
 * memory time on a chip with `peakFlops` FLOP/s and `bandwidth` bytes/s.
 */
export function modelProfile(ops, { peakFlops, bandwidth }) {
  const ridge = peakFlops / bandwidth;
  const rows = ops.rows.map((r) => {
    const computeS = r.flops / peakFlops;
    const memoryS = r.bytes / bandwidth;
    const timeS = Math.max(computeS, memoryS);
    return { ...r, computeS, memoryS, timeS, bound: memoryS >= computeS ? 'memory' : 'compute', achieved: r.flops / timeS };
  });
  const totalS = rows.reduce((s, r) => s + r.timeS, 0);
  for (const r of rows) r.share = r.timeS / totalS;
  const achieved = ops.flops / totalS;
  return { rows, totalS, ridge, achieved, fractionOfPeak: achieved / peakFlops };
}

// ---------- Formatting shared by this chapter's figures ----------

/** 3 significant figures without exponent for everyday sizes. */
export function sig(x, n = 3) {
  if (!Number.isFinite(x)) return String(x);
  if (x === 0) return '0';
  const digits = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
  return Number(x.toFixed(digits)).toLocaleString('en-US', { maximumFractionDigits: digits });
}

/** Large counts with an SI word: 2.1 billion, 33.6 million, 576 thousand. */
export function count(x) {
  const a = Math.abs(x);
  if (a >= 1e12) return `${sig(x / 1e12)} trillion`;
  if (a >= 1e9) return `${sig(x / 1e9)} billion`;
  if (a >= 1e6) return `${sig(x / 1e6)} million`;
  if (a >= 1e3) return `${sig(x / 1e3)} thousand`;
  return sig(x);
}

/** Decimal byte sizes: kB, MB, GB. */
export function bytes(x) {
  const a = Math.abs(x);
  if (a >= 1e9) return `${sig(x / 1e9)} GB`;
  if (a >= 1e6) return `${sig(x / 1e6)} MB`;
  if (a >= 1e3) return `${sig(x / 1e3)} kB`;
  return `${sig(x)} B`;
}

/** Intensity as the chapter prints it: one decimal below 20, whole numbers above. */
export const perByte = (i) => (i < 0.95 ? i.toFixed(2) : i < 20 ? i.toFixed(1) : String(Math.round(i)));

/** Megabytes as the chapter's tables print them: one decimal below 1000, whole numbers above. */
export const mb = (b) => (b >= 1e9 ? Math.round(b / 1e6).toLocaleString('en-US') : (b / 1e6).toFixed(1));
