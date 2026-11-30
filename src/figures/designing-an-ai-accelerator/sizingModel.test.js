import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  achievable,
  areaBound,
  attainable,
  bandwidthNeeded,
  busPeak,
  chunkBuffers,
  decodeBound,
  decodePower,
  decodeStep,
  DEFAULT_DESIGN,
  evaluate,
  gpuDecode,
  junctionTemp,
  MAC_UM2_28NM,
  macsNeeded,
  maxChunk,
  maxPower,
  minChunk,
  params,
  peakOps,
  prefillOps,
  prefillTime,
  ridge,
  SRAM_MM2_PER_MIB_28NM,
  SRAM_MM2_PER_MIB_7NM,
  TOOLS,
} from './sizingModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b}, got ${a}`);

test('step 1, the workload: 1.208 billion parameters, 2.82 GOP and 1.409 GB per token', () => {
  assert.equal(params(), 12 * 2048 * 2048 * 24); // 1,207,959,552
  const s = decodeStep();
  assert.equal(s.kvBytes, 98_304 * 2048); // 201.3 MB of KV cache
  assert.equal(s.attentionOps, 4 * 24 * 2048 * 2048); // 0.403 GOP
  near(s.ops / 1e9, 2.82, 0.005, 'GOP per token');
  near(s.bytes / 1e9, 1.409, 0.0005, 'GB per token');
  near(s.intensity, 2.0, 0.01, 'ops per byte');
  near(prefillOps() / 1e12, 1.263, 0.0005, 'prefill of 512 tokens, TOP');
  // Attention adds 2 ops per KV byte, so the intensity stays about 2 at any context length.
  near(decodeStep({ context: 8192 }).intensity, 2.0, 0.01);
});

test('step 3, memory: 68.3 GB/s peak, 47.8 achievable, 33.9 tokens/s, 28.2 GB/s needed', () => {
  near(busPeak(64) / 1e9, 68.26, 0.01);
  near(achievable(64) / 1e9, 47.78, 0.01);
  const s = decodeStep();
  near(decodeBound(achievable(64), s.bytes), 33.9, 0.01);
  near(bandwidthNeeded(s.bytes, 20) / 1e9, 28.2, 0.02);
  near(bandwidthNeeded(s.bytes, 20) / busPeak(64), 0.41, 0.005, 'share of peak');
  const int4 = decodeStep({ weightBits: 4 });
  near(int4.bytes / 1e9, 0.805, 0.001);
  near(decodeBound(achievable(64), int4.bytes), 59.3, 0.05);
});

test('step 4, the array: 658 MACs needed, 32 × 32 gives 1.64 TOPS and 1.28 s', () => {
  near(macsNeeded(prefillOps(), 2), 658, 0.5);
  near(peakOps(1024) / 1e12, 1.638, 0.001);
  const table = { 256: 5.14, 512: 2.57, 1024: 1.28, 2048: 0.64, 4096: 0.32 };
  for (const [macs, t] of Object.entries(table)) near(prefillTime(Number(macs)), t, 0.006, `${macs} MACs`);
});

test('ridge point 34 op/B; at least 18 tokens per weight fetch; batch-1 decode uses 5.8 %', () => {
  const peak = peakOps(1024);
  const bw = achievable(64);
  near(ridge(peak, bw), 34.3, 0.02);
  assert.equal(minChunk(peak, bw), 18); // 34.3 ÷ 2 = 17.1, rounded up
  const s = decodeStep();
  near(attainable(s.intensity, peak, bw) / 1e9, 95.6, 0.05);
  near(attainable(s.intensity, peak, bw) / peak, 0.058, 0.0005);
  assert.equal(attainable(128, peak, bw), peak); // chunks of 64 tokens sit on the flat roof
});

test('step 5, SRAM for a 64-token chunk: 512 + 384 + 256 + 16 = 1,168 KiB, so 2 MiB', () => {
  const b = chunkBuffers(64);
  assert.equal(b.ffHidden, 512 * 1024);
  assert.equal(b.vectors, 384 * 1024);
  assert.equal(b.weights, 256 * 1024);
  assert.equal(b.scores, 16 * 1024);
  assert.equal(b.totalKiB, 1168);
  assert.equal(maxChunk(2 * 1024 * 1024), 64); // 128 tokens would need 2,112 KiB
  assert.equal(maxChunk(1024 * 1024), 32);
  assert.equal(maxChunk(512 * 1024), 16);
  assert.equal(maxChunk(256 * 1024), 0); // the weight buffers alone fill it
});

test('step 6, area: at most 1,263 µm² per MAC and 4.6 mm² per MiB at 28 nm; 0.41 mm² per MiB at 7 nm', () => {
  near(MAC_UM2_28NM, 1263, 0.5);
  near(SRAM_MM2_PER_MIB_28NM, 4.6, 0.005);
  near(SRAM_MM2_PER_MIB_7NM, 0.405, 0.001);
  const a = areaBound(1024, 2);
  near(a.mac, 1.29, 0.01);
  near(a.sram, 9.19, 0.01);
  near(a.total, 10.5, 0.02);
  near(areaBound(1024, 2, SRAM_MM2_PER_MIB_7NM).sram, 0.81, 0.005);
});

test('step 7, power at 20 tokens/s: 1.04 W to 3.87 W, DRAM is 86 % of the low case', () => {
  const lo = decodePower(20, 'low');
  const hi = decodePower(20, 'high');
  near(lo.mac * 1000, 8.5, 0.05, 'mW of MACs');
  near(lo.sram, 0.14, 0.005);
  near(hi.sram, 0.70, 0.005);
  near(lo.dram, 0.90, 0.005);
  near(hi.dram, 3.16, 0.005);
  near(lo.total, 1.04, 0.005);
  near(hi.total, 3.87, 0.005);
  near(lo.dram / lo.total, 0.86, 0.005);
  near(hi.dram / hi.total, 0.82, 0.005);
  near(lo.total / 20, 0.052, 0.0005, 'J per token');
  near(hi.total / 20, 0.19, 0.005, 'J per token');
});

test('heat, with the assumed 35 °C air, 95 °C limit and 10 K/W', () => {
  assert.equal(junctionTemp(5), 85);
  assert.equal(maxPower(), 6);
});

test('the worksheet reproduces the chosen design', () => {
  const r = evaluate(DEFAULT_DESIGN);
  assert.equal(r.macs, 1024);
  assert.equal(r.chunk, 64);
  near(r.prefillSeconds, 1.28, 0.006);
  near(r.decodeMax, 33.9, 0.01);
  assert.equal(r.decodeRate, 20);
  near(r.decodeBusy, 0.058, 0.0005);
  assert.equal(r.power.phase, 'decode');
  near(r.power.total, 1.04, 0.005);
  // Prefill flat out: 983 GOPS, weights fetched once per 64 tokens -> 7.68 GB/s from DRAM.
  near(r.pPrefill.mac, 0.147, 0.001);
  near(r.pPrefill.dram, 0.244, 0.001);
  near(r.tj, 35 + 1.0446 * 10, 0.01);
  assert.deepEqual(r.checks, { decode: true, prefill: true, power: true, area: true, heat: true });
});

test('the worksheet catches a narrow bus, and a big fast array with costly DRAM', () => {
  const narrow = evaluate({ ...DEFAULT_DESIGN, busBits: 32 });
  near(narrow.decodeMax, 16.95, 0.01);
  assert.equal(narrow.checks.decode, false);
  const big = evaluate({ ...DEFAULT_DESIGN, rows: 64, cols: 64, clock: 1.2e9, bound: 'high' });
  assert.equal(big.power.phase, 'prefill');
  near(big.prefillSeconds, 0.214, 0.001);
  assert.equal(big.checks.power, false);
  assert.equal(big.checks.heat, false);
  // A small array misses the prompt target.
  assert.equal(evaluate({ ...DEFAULT_DESIGN, rows: 16 }).checks.prefill, false);
});

test('fair GPU comparison with the H100 datasheet: 3.35 TB/s and up to 700 W', () => {
  const b1 = gpuDecode(1);
  near(b1.seconds * 1000, 0.421, 0.001);
  near(b1.joulesPerToken, 0.29, 0.005);
  const b8 = gpuDecode(8);
  near(b8.perUser, 1189, 1);
  near(b8.joulesPerToken, 0.074, 0.0005);
  const b64 = gpuDecode(64);
  near(b64.bytes / 1e9, 14.09, 0.005);
  near(b64.seconds * 1000, 4.21, 0.005);
  near(b64.total, 15213, 1);
  near(b64.perUser, 238, 0.5);
  near(b64.joulesPerToken, 0.046, 0.0005);
});

test('tools are ordered and complete', () => {
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, TOOLS.length);
  for (const t of TOOLS) assert.ok(t.name && t.what && t.io && t.check, t.id);
});
