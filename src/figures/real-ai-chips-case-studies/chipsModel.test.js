import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHIP,
  CHIPS,
  CONDITIONS,
  RATIOS,
  attainable,
  fmtOps,
  fmtRatio,
  fmtRidge,
  h100Sheet,
  logShare,
  placeKernel,
  ratio,
  ridge,
  sortChips,
  streamingReuse,
  tpuv1Ridges,
  weightReadRate,
  wse2PeakFromCores,
} from './chipsModel.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} is not within ${tol * 100} % of ${b}`);

test('ridge points from the chapter, by hand', () => {
  // TPU v1: 92e12 / 34e9 = 2,705.9 ops per byte
  near(ridge(92e12, 34e9), 2705.9, 0.001);
  // TPU v4: 275e12 / 1,200e9 = 229.2
  near(ridge(275e12, 1200e9), 229.17, 0.001);
  // H100 datasheet: 989.5e12 / 3.35e12 = 295.4; whitepaper 1,000e12 / 3,000e9 = 333.3
  near(ridge(989.5e12, 3.35e12), 295.37, 0.001);
  near(h100Sheet('whitepaper', 'fp16', false).ridge, 333.33, 0.001);
  near(h100Sheet('datasheet', 'fp16', false).ridge, 295.37, 0.001);
  near(h100Sheet('datasheet', 'fp8', false).ridge, 590.75, 0.001); // 1,979 / 3.35
  near(h100Sheet('whitepaper', 'fp8', false).ridge, 666.67, 0.001);
  near(h100Sheet('datasheet', 'fp16', true).ridge, 590.75, 0.001); // sparsity doubles the peak, not the bandwidth
  assert.equal(h100Sheet('whitepaper', 'fp16', false).preliminary, true);
  // WSE-2 against its on-chip SRAM: 7.5e15 / 20e15 = 0.375
  near(ridge(7.5e15, 20e15), 0.375, 1e-9);
});

test('TPU v1: the paper’s 1,350 counts MACs, its 92 TOPS counts two ops per MAC', () => {
  const r = tpuv1Ridges();
  near(r.macsPerSecond, 45.8752e12, 1e-9); // 65,536 × 700 MHz
  near(r.macs, 1349.3, 0.001); // the paper's "~1350"
  near(r.ops / r.macs, 2, 0.01); // 92 is 91.75 rounded, so the ratio is 2.005
});

test('batch-1 decode on each chip (16-bit weights, 1 FLOP per byte)', () => {
  const at1 = Object.fromEntries(placeKernel('fp16', 1).map((k) => [k.id, k]));
  near(at1.tpuv4.rate, 1.2e12, 1e-9);
  near(at1.h100.rate, 3.35e12, 1e-9);
  assert.equal(at1.wse2.rate, 7.5e15); // compute-bound: 20 PB/s × 1 > 7.5 PFLOPS
  assert.equal(at1.h100.memoryBound, true);
  assert.equal(at1.wse2.memoryBound, false);
  near(at1.h100.share, 3.35 / 989.5, 1e-6); // 0.34 % of peak
  assert.equal(attainable(1000, 275e12, 1200e9), 275e12);
});

test('matched conditions only: each view has three chips at one precision', () => {
  assert.deepEqual(Object.keys(CONDITIONS.fp16.roofs).sort(), ['h100', 'tpuv4', 'wse2']);
  assert.deepEqual(Object.keys(CONDITIONS.int8.roofs).sort(), ['h100', 'tpuv1', 'tpuv4']);
  near(CONDITIONS.int8.roofs.h100.peak, 3958e12 / 2, 1e-9);
  const int8 = Object.fromEntries(placeKernel('int8', 2).map((k) => [k.id, k]));
  near(int8.tpuv1.rate, 68e9, 1e-9); // 2 ops/B × 34 GB/s
});

test('on-chip memory totals', () => {
  assert.equal(CHIP.tpuv1.onChip.bytes, (24 + 4) * 2 ** 20);
  assert.equal(CHIP.tpuv4.onChip.bytes, (128 + 32 + 10) * 2 ** 20);
  near(CHIP.wse2.onChip.bytes, 40.8e9, 1e-9); // 850,000 × 48 kB
  // H100: 50 MB L2 + 132 × 256 KB registers + 132 × 256 KB L1/shared, in the units as published
  near(50 + (2 * 132 * 256) / 1024, 116, 0.001);
});

test('sorting the design-bet table', () => {
  assert.deepEqual(sortChips('peak').map((c) => c.id), ['wse2', 'h100', 'tpuv4', 'tpuv1']);
  assert.deepEqual(sortChips('bandwidth').map((c) => c.id), ['wse2', 'h100', 'tpuv4', 'tpuv1']);
  assert.deepEqual(sortChips('power').map((c) => c.id), ['h100', 'tpuv4', 'tpuv1', 'wse2']); // unpublished last
  assert.deepEqual(sortChips('area', false).map((c) => c.id), ['tpuv1', 'tpuv4', 'h100', 'wse2']);
  for (const c of CHIPS) {
    const s = logShare('peak', c.peak.value);
    assert.ok(s > 0 && s <= 1, c.id);
  }
  assert.equal(logShare('power', null), 0);
});

test('the Hot Chips 2024 ratios, recomputed', () => {
  const row = Object.fromEntries(RATIOS.map((r) => [r.id, r]));
  near(ratio(row.area, 0), 56.8, 0.001); // slide: 57×
  near(ratio(row.cores, 0), 51.65, 0.001); // 900,000 / 17,424; slide: 52×
  near(ratio(row.cores, 1), 53.27, 0.001); // 900,000 / 16,896
  near(ratio(row.onchip, 0), 880, 1e-9); // slide: 880×
  near(ratio(row.onchip, 1), 379.3, 0.001); // 44 GB / 116 MB
  near(ratio(row.bandwidth, 0), 7000, 1e-9); // slide: 7,000×
  near(ratio(row.bandwidth, 1), 6268.7, 0.001); // 21 PB/s / 3.35 TB/s
  for (const r of RATIOS) near(ratio(r, 0), r.slide, 0.03);
});

test('worked examples kept in the folds', () => {
  near(wse2PeakFromCores(), 7.48e15, 0.001);
  const s = streamingReuse();
  near(s.weightsPerSecond, 75e9, 1e-9);
  near(s.flopsPerWeight, 100_000, 1e-9);
  near(s.vectors, 50_000, 1e-9);
  near(weightReadRate(1800, 16e9), 28.8e12, 1e-9);
  near(weightReadRate(1800, 16e9) / 21e15, 0.00137, 0.01);
  near(3.35e12 / 140e9, 23.9, 0.01); // H100 bandwidth-only bound for a 140 GB model
});

test('formatting', () => {
  assert.equal(fmtOps(989.5e12), '989.5');
  assert.equal(fmtOps(92e12), '92');
  assert.equal(fmtOps(7.5e15), '7,500');
  assert.equal(fmtRatio(56.79), '56.8');
  assert.equal(fmtRatio(379.3), '379');
  assert.equal(fmtRatio(6268.7), '6,269');
  assert.equal(fmtRidge(0.375), '0.375');
  assert.equal(fmtRidge(2705.9), '2,706');
});

test('block diagrams: one largest memory each, and only the wafer keeps it on the chip', async () => {
  const { DIAGRAMS, VIEW, largestMemory } = await import('./diagramData.js');
  for (const id of Object.keys(CHIP)) {
    const d = DIAGRAMS[id];
    assert.equal(d.blocks.filter((b) => b.largest).length, 1, id);
    for (const b of d.blocks) {
      assert.ok(b.x >= 0 && b.x + b.w <= VIEW.w && b.y + b.h <= VIEW.h, `${id}/${b.id} inside the view`);
      const inside = b.x + b.w <= VIEW.chipRight;
      assert.ok(inside || b.x >= VIEW.outsideX, `${id}/${b.id} is either on or off the chip`);
    }
    assert.equal(largestMemory(id).onChip, id === 'wse2', id);
  }
});
