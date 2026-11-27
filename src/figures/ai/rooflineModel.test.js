import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  A100,
  attainable,
  ridge,
  region,
  linearIntensity,
  tokensForIntensity,
  gemmIntensity,
  KERNELS,
  MODEL,
  weightBytes,
  kvBytesPerSequence,
  decodeStep,
  cacheLimitTokensPerS,
  capacitySequences,
  weightsOnlyComputeBatch,
  CHIPS,
  singleStream,
} from './rooflineModel.js';

const r = (x, d = 0) => Number(x.toFixed(d));

test('A100 ridge points match the chapter table', () => {
  const ridges = Object.fromEntries(A100.roofs.map((f) => [f.id, r(ridge(f.tflops, A100.bandwidthGBs), 1)]));
  assert.deepEqual(ridges, { fp32: 12.5, fp16: 50.2, tf32: 100.3, fp16tc: 200.6 });
  // 108 SMs x 4 Tensor Cores x 256 FMA x 2 x 1.41 GHz
  assert.equal(r((108 * 4 * 256 * 2 * 1.41e9) / 1e12, 1), 311.9);
  // V100 and H100 ridges in the generation table.
  assert.equal(r(ridge(125, 900)), 139);
  assert.equal(r(ridge(989.5, 3350)), 295);
});

test('kernel placement table on the A100 FP16 Tensor Core roof', () => {
  const at = (I) => attainable(I, 312, 1555);
  assert.equal(r(at(0.25), 2), 0.39);
  assert.equal(r((at(0.25) / 312) * 100, 2), 0.12);
  assert.equal(r(at(1), 2), 1.55);
  assert.equal(r(at(8), 1), 12.4);
  assert.equal(r(at(linearIntensity(64)), 1), 96.5);
  assert.equal(r((at(linearIntensity(64)) / 312) * 100, 1), 30.9);
  assert.equal(r(at(linearIntensity(128))), 187);
  assert.equal(at(linearIntensity(256)), 312);
  assert.equal(region(linearIntensity(64), 312, 1555), 'memory');
  assert.equal(region(linearIntensity(256), 312, 1555), 'compute');
  assert.equal(Math.ceil(tokensForIntensity(201)), 223);
  // Square GEMM intensity n / 3 passes the ridge at n = 602.
  assert.equal(Math.ceil(ridge(312, 1555) * 3), 602);
  assert.equal(r(gemmIntensity(4096)), 1365);
});

test('linear layer intensity against tokens (workloads chapter table)', () => {
  assert.deepEqual([1, 8, 64, 256, 2048].map((M) => r(linearIntensity(M), M < 64 ? 1 : 0)), [1.0, 8.0, 62, 228, 1024]);
  // NVIDIA guide example: 4096 outputs, 1024 inputs.
  assert.equal(r(linearIntensity(512, 1024, 4096)), 315);
  assert.equal(r(linearIntensity(1, 1024, 4096), 1), 1.0);
  assert.deepEqual(KERNELS.map((k) => r(k.intensity, 2)), [0.25, 1, 7.97, 62.06, 227.56, 1024, 1365.33]);
});

test('decode throughput against batch reproduces the worked example', () => {
  assert.equal(MODEL.params, 6442450944);
  assert.equal(r(weightBytes(16) / 1e9, 1), 12.9);
  assert.equal(r(kvBytesPerSequence() / 1e9, 2), 1.07);
  const rows = [
    [1, 8.98, 0.045, 111, 121],
    [8, 13.81, 0.36, 579, 965],
    [64, 52.48, 2.86, 1220, 7724],
    [256, 185.06, 11.45, 1383, 24214],
  ];
  for (const [B, mem, comp, tps, free] of rows) {
    const s = decodeStep(B);
    assert.equal(r(s.memoryMs, 2), mem, `memory ms at B=${B}`);
    assert.equal(r(s.computeMs, B === 1 ? 3 : 2), comp, `compute ms at B=${B}`);
    assert.equal(Math.round(s.tokensPerS), tps, `tokens/s at B=${B}`);
    assert.equal(Math.round(decodeStep(B, { withCache: false }).tokensPerS), free, `cache-free tokens/s at B=${B}`);
  }
  assert.equal(r(cacheLimitTokensPerS()), 1448);
  assert.equal(capacitySequences(40), 25);
  assert.equal(capacitySequences(80), 62);
  assert.equal(r(weightsOnlyComputeBatch()), 201);
});

test('memory chapter: single-stream decode by chip and weight format', () => {
  const expected = { a100: [121, 241, 483], h100: [260, 520, 1040], h200: [373, 745, 1490] };
  const ms = { a100: [8.29, 4.14, 2.07], h100: [3.85, 1.92, 0.96], h200: [2.68, 1.34, 0.67] };
  for (const chip of CHIPS) {
    const got = [16, 8, 4].map((b) => singleStream(chip.bandwidthGBs, b));
    assert.deepEqual(got.map((g) => Math.round(g.tokensPerS)), expected[chip.id], chip.id);
    assert.deepEqual(got.map((g) => r(g.ms, 2)), ms[chip.id], chip.id);
  }
  assert.deepEqual([16, 8, 4].map((b) => r(weightBytes(b) / 1e9, 2)), [12.88, 6.44, 3.22]);
  // H100 80 GB, 8 KV heads for 32 query heads (kvShare 4): limits of the batching table.
  assert.equal(Math.round(cacheLimitTokensPerS({ bandwidthGBs: 3350 })), 3120);
  assert.equal(r(decodeStep(8, { bandwidthGBs: 3350, tflops: 989.5 }).tokensPerS), 1248);
  assert.equal(r(decodeStep(8, { bandwidthGBs: 3350, tflops: 989.5, kvShare: 4 }).tokensPerS), 1783);
});

test('kernel on a roof: ceiling, headroom and formatting', async () => {
  const { kernelOnRoof, fmt } = await import('./rooflineModel.js');
  const k = kernelOnRoof(1, 0.5);
  assert.equal(k.ceiling, 1.555);
  assert.equal(k.headroom, 2);
  assert.equal(k.region, 'memory');
  assert.equal(kernelOnRoof(1365, 1).ceiling, 312);
  assert.equal(fmt(200.6), '201');
  assert.equal(fmt(200.6, 4), '200.6');
  assert.equal(fmt(0.389), '0.389');
  assert.equal(fmt(24214, 5), '24,214');
});

test('kernel placement points', async () => {
  const { PLACEMENT, decodeInt8Intensity } = await import('./rooflineModel.js');
  assert.deepEqual(PLACEMENT.map((p) => Math.round(p.intensity * 100) / 100), [0.25, 1, 7.97, 62.06, 227.56, 60, 1365.33]);
  assert.equal(Number(decodeInt8Intensity().toFixed(1)), 2.0);
  // Fused attention: 734 µs unfused (1141 MB at 1555 GB/s) against 220 µs fused (compute-bound).
  assert.equal(Math.round((1141e6 / 1555e9) * 1e6), 734);
});

test('attention traffic: unfused against fused', async () => {
  const { attentionCounts } = await import('./rooflineModel.js');
  const a = attentionCounts(2048);
  assert.equal(Math.round(a.scoreBytes / 1e6), 268);
  assert.equal(Number(((4 * a.scoreBytes) / 1e9).toFixed(2)), 1.07);
  assert.equal(Math.round(a.qkvBytes / 1e6), 50);
  assert.equal(Math.round(a.unfusedBytes / 1e6), 1141);
  assert.equal(Math.round(a.fusedBytes / 1e6), 67);
  assert.equal(Math.round(a.unfusedIntensity), 60);
  assert.equal(Math.round(a.fusedIntensity), 1024);
  assert.equal(Number((attentionCounts(32768).scoreBytes / 1e9).toFixed(1)), 68.7);
});
