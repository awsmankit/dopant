import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attentionLayer,
  bytes,
  convAsGemm,
  count,
  forwardFlopsPerToken,
  gemm,
  GiB,
  inferenceMemory,
  kvCacheBytes,
  layerOps,
  linear,
  MiB,
  modelProfile,
  perByte,
  trainingFlopsPerToken,
  trainingMemory,
  TRAINING_BYTES_PER_PARAM,
  transformerParams,
} from './workloadModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('a tiny GEMM counted by hand', () => {
  // A 2 × 3, B 3 × 4: C has 2 × 4 = 8 outputs, each a dot product of length 3 = 3 MACs = 6 FLOPs.
  const g = gemm(2, 4, 3, 2);
  assert.equal(g.flops, 48);
  assert.equal(g.bytesA, 12); // 6 values × 2 bytes
  assert.equal(g.bytesB, 24); // 12 values
  assert.equal(g.bytesC, 16); // 8 values
  assert.equal(g.bytes, 52);
  near(g.intensity, 48 / 52, 1e-12);
});

test('square FP16 GEMM: intensity n / 3, the chapter table', () => {
  const rows = { 64: [5.2e5, 2.5e4, 21], 256: [3.4e7, 3.9e5, 85], 1024: [2.1e9, 6.3e6, 341], 4096: [1.4e11, 1.0e8, 1365] };
  for (const [n, [f, by, i]] of Object.entries(rows)) {
    const g = gemm(+n, +n, +n);
    near(g.intensity, n / 3, 1e-9);
    near(g.flops / f, 1, 0.03, `flops n=${n}`);
    near(g.bytes / by, 1, 0.03, `bytes n=${n}`);
    assert.equal(Math.round(g.intensity), i);
  }
  assert.equal(gemm(4096, 4096, 4096).flops, 2 * 4096 ** 3); // 137,438,953,472
});

test('linear layer 4096 × 4096 in FP16: intensity ≈ token count while weights dominate', () => {
  const expected = { 1: 1.0, 8: 8.0, 64: 62, 256: 228, 2048: 1024 };
  for (const [m, v] of Object.entries(expected)) {
    const r = linear(+m, 4096, 4096);
    near(r.intensity, v, v < 10 ? 0.05 : 0.6, `M=${m}`);
  }
  // M = 1 by hand: 2 × 4096 × 4096 = 33,554,432 FLOPs; (4096 + 16,777,216 + 4096) × 2 = 33,570,816 bytes.
  const one = linear(1, 4096, 4096);
  assert.equal(one.flops, 33_554_432);
  assert.equal(one.bytes, 33_570_816);
});

test("NVIDIA's guide: 1024 inputs, 4096 outputs, batch 512 and batch 1", () => {
  const big = linear(512, 1024, 4096);
  near(big.flops, 4.29e9, 0.01e9);
  near(big.bytes, 13.6e6, 0.05e6);
  assert.equal(Math.round(big.intensity), 315);
  const one = linear(1, 1024, 4096);
  near(one.flops, 8.39e6, 0.01e6);
  near(one.bytes, 8.40e6, 0.01e6);
  near(one.intensity, 1.0, 0.01);
});

test('check question 1: 8192 → 28672 on 16 tokens', () => {
  const r = linear(16, 8192, 28672);
  near(r.flops, 7.52e9, 0.005e9);
  near(r.bytes, 470.9e6, 0.05e6); // 470,941,696 bytes (the old text rounded it to 471.0)
  near(r.intensity, 15.96, 0.005);
  near(r.bytesB / r.bytes, 0.9975, 0.0001); // 99.7 % (the old text said 99.8)
});

test('3 × 3 convolution as a GEMM, 56 × 56 × 64 → 64', () => {
  const c = convAsGemm();
  assert.deepEqual([c.M, c.K, c.N], [3136, 576, 64]);
  assert.equal(c.flops, 2 * 3136 * 64 * 576); // 231,211,008
  // direct formula: 2 × Nb × Ho × Wo × Cout × Cin × R × S
  assert.equal(c.flops, 2 * 1 * 56 * 56 * 64 * 64 * 3 * 3);
  near(c.patches, 3.61e6, 0.005e6);
  near(c.input, 0.40e6, 0.005e6);
  near(c.patches / c.input, 9, 1e-9);
  near(c.ideal, 0.88e6, 0.005e6);
  assert.equal(Math.round(c.intensityIdeal), 264);
  near(c.im2col, 8.1e6, 0.05e6);
  assert.equal(Math.round(c.intensityIm2col), 29);
});

test('attention: 4 N² d FLOPs and an N² score matrix', () => {
  const a = attentionLayer(2048);
  assert.equal(a.flops, 4 * 2048 * 2048 * 4096); // 68.7 GFLOP
  near(a.flops, 68.7e9, 0.05e9);
  near(a.scoreBytes, 268e6, 0.5e6); // 32 × 2048² × 2
  near(a.extraUnfusedBytes, 1.07e9, 0.005e9);
  near(a.qkvBytes, 50e6, 0.5e6);
  near(attentionLayer(32768).scoreBytes, 68.7e9, 0.05e9);
  // doubling N multiplies FLOPs and the score matrix by four
  assert.equal(attentionLayer(4096).flops / a.flops, 4);
  assert.equal(attentionLayer(4096).scoreBytes / a.scoreBytes, 4);
});

test('parameters, FLOPs per token and training memory of the example model', () => {
  const N = transformerParams(32, 4096);
  assert.equal(N, 6_442_450_944); // 12 × 32 × 4096²
  near(forwardFlopsPerToken(N), 12.9e9, 0.05e9);
  assert.equal(trainingFlopsPerToken(N), 3 * forwardFlopsPerToken(N));
  assert.equal(TRAINING_BYTES_PER_PARAM, 16); // 2 + 2 + 4 + 4 + 4
  near(trainingMemory(N), 103e9, 0.1e9);
  near(inferenceMemory(N), 12.9e9, 0.05e9);
  near(trainingMemory(13e9), 208e9, 1); // check question 4
});

test('KV cache = 2 × layers × heads × head_dim × tokens × bytes', () => {
  // example model: 2 × 32 × 32 × 128 × 2 = 524,288 bytes = 0.5 MiB per token
  assert.equal(kvCacheBytes({ tokens: 1 }), 524_288);
  assert.equal(kvCacheBytes({ tokens: 1 }) / MiB, 0.5);
  assert.equal(kvCacheBytes({ tokens: 4096 }) / GiB, 2);
  // 65 B shape: 80 layers, 64 heads of 128 (d_model 8192)
  const big = { layers: 80, kvHeads: 64, headDim: 128 };
  assert.equal(kvCacheBytes({ ...big, tokens: 1 }) / MiB, 2.5);
  assert.equal(kvCacheBytes({ ...big, tokens: 4096 }) / GiB, 10);
  assert.equal(kvCacheBytes({ ...big, kvHeads: 8, tokens: 1 }) / MiB, 0.3125);
  // check question 3: 40 layers, 40 heads of 128 (d_model 5120), 8 sequences × 4096 tokens
  const q3 = { layers: 40, kvHeads: 40, headDim: 128, tokens: 4096, sequences: 8 };
  assert.equal(kvCacheBytes({ ...q3, tokens: 1, sequences: 1 }), 819_200);
  assert.equal(kvCacheBytes(q3) / GiB, 25);
  assert.equal(kvCacheBytes({ ...q3, kvHeads: 8 }) / GiB, 5);
});

test('prefill of 2048 tokens, one layer (worked example table)', () => {
  const p = layerOps({ mode: 'prefill', tokens: 2048 });
  const want = { qkv: [206.2, 167.8, 1229], attn: [68.7, 67.1, 1024], out: [68.7, 67.1, 1024], up: [274.9, 218.1, 1260], down: [274.9, 218.1, 1260] };
  for (const r of p.rows) {
    const [gf, mb, i] = want[r.id];
    near(r.flops / 1e9, gf, 0.05, r.id);
    near(r.bytes / 1e6, mb, 0.05, r.id);
    assert.equal(Math.round(r.intensity), i, r.id);
  }
  near(p.flops / 1e9, 893.4, 0.05);
  near(p.bytes / 1e6, 738.2, 0.05);
  assert.equal(Math.round(p.intensity), 1210);
  near(p.weightBytes / 1e6, 402.7, 0.05); // 12 × 4096² × 2
});

test('decode, batch 1 and batch 64, 2048 cached tokens', () => {
  const d1 = layerOps({ mode: 'decode', batch: 1, context: 2048 });
  const want = { qkv: [0.101, 100.7], attn: [0.034, 33.6], out: [0.034, 33.6], up: [0.134, 134.3], down: [0.134, 134.3] };
  for (const r of d1.rows) {
    near(r.flops / 1e9, want[r.id][0], 0.0005, r.id);
    near(r.bytes / 1e6, want[r.id][1], 0.05, r.id);
    near(r.intensity, 1.0, 0.01, r.id);
  }
  near(d1.flops / 1e9, 0.436, 0.0005);
  near(d1.bytes / 1e6, 436.4, 0.05);
  near(d1.bytes / layerOps().bytes, 0.59, 0.005); // 59 % of the prefill bytes
  const d64 = layerOps({ mode: 'decode', batch: 64, context: 2048 });
  const attn = d64.rows.find((r) => r.id === 'attn');
  near(attn.bytes / 1e6, 2149, 1);
  near(attn.intensity, 1.0, 0.01); // batching leaves attention at 1 FLOP per byte
  const linearRows = d64.rows.filter((r) => r.id !== 'attn');
  const linFlops = linearRows.reduce((s, r) => s + r.flops, 0);
  const linBytes = linearRows.reduce((s, r) => s + r.bytes, 0);
  near(linFlops / linBytes, 62.7, 0.05); // the weight-bound operations reach about 63
  near(d64.flops / 1e9, 27.9, 0.05);
  near(d64.bytes / 1e6, 2560, 1);
  near(d64.intensity, 10.9, 0.05);
  near(attn.bytes / d64.bytes, 0.84, 0.005);
  // 32 layers: prefill 28.6 TFLOP for the prompt, a batch-1 decode step 14.0 GFLOP
  near((32 * layerOps().flops) / 1e12, 28.6, 0.05);
  near((32 * d1.flops) / 1e9, 14.0, 0.05);
});

test('modelled profile of batch-64 decode on an A100 (312 TFLOPS, 1555 GB/s)', () => {
  const p = modelProfile(layerOps({ mode: 'decode', batch: 64, context: 2048 }), { peakFlops: 312e12, bandwidth: 1555e9 });
  near(p.ridge, 200.6, 0.05);
  const attn = p.rows.find((r) => r.id === 'attn');
  near(attn.share, 0.84, 0.005);
  for (const r of p.rows) assert.equal(r.bound, 'memory', r.id);
  // attention by hand: 2148.5 MB ÷ 1555 GB/s = 1.382 ms
  near(attn.timeS * 1e3, 1.382, 0.001);
  near(p.achieved / 1e12, 17.0, 0.1);
  near(p.fractionOfPeak, 0.054, 0.001);
});

test('formatting helpers', () => {
  assert.equal(count(2_147_483_648), '2.15 billion');
  assert.equal(bytes(402_653_184), '403 MB');
  assert.equal(perByte(1.0), '1.0');
  assert.equal(perByte(0.25), '0.25');
  assert.equal(perByte(1229.4), '1229');
  assert.equal(perByte(10.91), '10.9');
  assert.equal(perByte(0.9995), '1.0');
});
