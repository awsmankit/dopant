import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bandwidthGBs,
  ddrGbps,
  GPUS,
  ridge,
  fractionOfPeak,
  growth,
  FAMILIES,
  familyById,
  system,
  pinsFor,
  params,
  weightBytes,
  kvBytes,
  maxBatch,
  decodeStep,
  cacheCeiling,
  crossoverBatch,
  fmtBW,
} from './memorySystemsModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('bandwidth = width × rate / 8, on every interface the chapter quotes', () => {
  near(ddrGbps(1215), 2.43, 1e-12); // A100: 1215 MHz, two transfers per clock
  near(bandwidthGBs(5120, 2.43), 1555.2, 1e-9); // A100 whitepaper lists 1555 GB/s
  near(bandwidthGBs(1024, 2.43), 311.04, 1e-9); // one HBM2 stack
  near(bandwidthGBs(1024, 6.4), 819.2, 1e-9); // HBM3, JEDEC 2022: 819 GB/s
  near(bandwidthGBs(1024, 9.2), 1177.6, 1e-9); // HBM3E at 9.2 Gb/s: Micron says more than 1.2 TB/s
  near(bandwidthGBs(2048, 8), 2048, 1e-9); // HBM4, JEDEC 2025: up to 2 TB/s
  near(bandwidthGBs(32, 19), 76, 1e-9); // GDDR6X package, Micron 76-96 GB/s
  near(bandwidthGBs(32, 24), 96, 1e-9);
  near(bandwidthGBs(384, 24), 1152, 1e-9); // 12-package system, Micron 912-1152 GB/s
  near(bandwidthGBs(384, 19), 912, 1e-9);
  near(bandwidthGBs(64, 4.8), 38.4, 1e-9); // DDR5 DIMM at 4800 MT/s
  near(bandwidthGBs(64, 8.8), 70.4, 1e-9); // and at 8800 MT/s
  near(bandwidthGBs(16, 10.7), 21.4, 1e-9); // LPDDR5X x16 channel at 10.7 Gb/s
});

test('check question 1: six HBM3E stacks', () => {
  near(6 * bandwidthGBs(1024, 9.2), 7065.6, 1e-9);
  assert.equal(6 * 24, 144);
});

test('check question 5: 8192-bit interface at 4.8 TB/s', () => {
  near(4800 * 8 / 8192, 4.6875, 1e-12);
});

test('why HBM is wide: pins needed for 1555 GB/s', () => {
  near(pinsFor(1555, 24), 518.3, 0.05); // fast GDDR6X-rate pins
  near(pinsFor(1555.2, 2.43), 5120, 1e-9); // A100 rate
});

test('the memory wall: ridge points and growth', () => {
  const [v100, a100, h100] = GPUS;
  near(ridge(v100), 138.9, 0.05);
  near(ridge(a100), 200.6, 0.05);
  near(ridge(h100), 295.4, 0.05);
  const vh = growth(v100, h100);
  near(vh.compute, 7.9, 0.02);
  near(vh.bandwidth, 3.7, 0.03);
  const ah = growth(a100, h100);
  near(ah.compute, 3.2, 0.03);
  near(ah.bandwidth, 2.2, 0.05);
  // A 150 FLOP/byte kernel: full speed on V100, 75% on A100, 51% on H100.
  assert.equal(fractionOfPeak(150, v100), 1);
  near(fractionOfPeak(150, a100), 0.748, 0.001);
  near(fractionOfPeak(150, h100), 0.508, 0.001);
});

test('families: fully fitted systems', () => {
  const g = familyById('gddr6x');
  const s = system(g, 12);
  assert.equal(s.pins, 384);
  near(s.totalGBs, 1152, 1e-9);
  const h = system(familyById('hbm2'), 5);
  assert.equal(h.pins, 5120);
  near(h.totalGBs, 1555.2, 1e-9);
  near(h.perDeviceGBs, 311.04, 1e-9);
  near(system(familyById('ddr5'), 1).totalGBs, 70.4, 1e-9);
  near(system(familyById('lpddr5x'), 4).totalGBs, 85.6, 1e-9);
  assert.equal(system(g, 0).totalGBs, 0);
  assert.equal(FAMILIES.length, 4);
});

test('model sizes: the 6.44 B model and its cache', () => {
  assert.equal(params(), 6_442_450_944);
  assert.equal(weightBytes(16), 12_884_901_888); // 12.9 GB
  assert.equal(weightBytes(8), 6_442_450_944);
  assert.equal(weightBytes(4), 3_221_225_472);
  assert.equal(kvBytes(), 1_073_741_824); // 1.07 GB per 2048-token sequence
  assert.equal(kvBytes({ share: 4 }), 268_435_456);
  // 65 B-shaped model, 4096-token sequence: 10.7 GB, an eighth with 8 KV heads for 64 query heads
  const big = { layers: 80, dModel: 8192, context: 4096 };
  near(params(big) / 1e9, 64.4, 0.05);
  near(kvBytes({ m: big }) / 1e9, 10.74, 0.01);
  near(kvBytes({ m: big, share: 8 }) / 1e9, 1.34, 0.01);
  near(64.4 / 3350 * 1000, 19.2, 0.05); // 8-bit weights on an H100: 19.2 ms per token
});

test('single-stream decode bound on three chips (the decode figure)', () => {
  const t = (bw, bits) => (weightBytes(bits) / (bw * 1e9)) * 1e3;
  near(t(1555, 16), 8.29, 0.01);
  near(1000 / t(1555, 16), 121, 0.5);
  near(1000 / t(3350, 16), 260, 0.5);
  near(1000 / t(4800, 16), 373, 0.5);
  near(1000 / t(3350, 4), 1040, 0.5);
  near(1000 / t(4800, 4), 1490, 0.5);
});

test('KV cache and batching on an 80 GB H100 (the table in the fold)', () => {
  assert.equal(maxBatch(), 62);
  assert.equal(maxBatch({ share: 4 }), 250);
  near(crossoverBatch(), 12, 1e-9);
  const mha = [1, 8, 32, 62].map((B) => Math.round(decodeStep(B).tokensPerS));
  assert.deepEqual(mha, [240, 1248, 2269, 2614]);
  const gqa = [1, 8, 32, 62].map((B) => Math.round(decodeStep(B, { share: 4 }).tokensPerS));
  assert.deepEqual(gqa, [255, 1783, 4992, 7034]);
  near(decodeStep(1).ms, 4.167, 0.001);
  assert.equal(Math.round(cacheCeiling()), 3120);
  assert.equal(Math.round(cacheCeiling({ share: 4 })), 12480);
  assert.equal(decodeStep(62).fits, true);
  assert.equal(decodeStep(63).fits, false);
});

test('check question 2: 13 B parameters at 2 TB/s', () => {
  near(26 / 2000 * 1000, 13, 1e-9); // FP16: 13 ms
  near(1000 / 13, 76.9, 0.05);
  near(1000 / 6.5, 153.8, 0.05);
  near(1000 / ((13 + 1) / 2000 * 1000), 142.9, 0.05);
  near(26 / 14, 1.857, 0.001); // 1.86× instead of 2×, because the cache did not shrink
});

test('check question 3: the 32.5 B LLaMA shape on 80 GB', () => {
  const perToken = 2 * 60 * 6656 * 2;
  assert.equal(perToken, 1_597_440);
  near((perToken * 4096) / 1e9, 6.54, 0.005);
  assert.equal(Math.floor(47.5e9 / (perToken * 4096)), 7);
  assert.equal(Math.floor(47.5e9 / ((perToken * 4096) / 4)), 29);
});

test('formatting', () => {
  assert.equal(fmtBW(1152), '1,152 GB/s');
  assert.equal(fmtBW(70.4), '70.4 GB/s');
  assert.equal(fmtBW(7065.6), '7.07 TB/s');
});
