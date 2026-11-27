import { test } from 'node:test';
import assert from 'node:assert/strict';
import { divergence, sectorsTouched, bankAccess } from './gpuModel.js';

test('warp divergence efficiencies from the chapter', () => {
  assert.equal(divergence(Array(32).fill(0)).efficiency, 1);
  const half = divergence(Array.from({ length: 32 }, (_, i) => (i < 16 ? 0 : 1)));
  assert.equal(half.passes, 2);
  assert.equal(half.efficiency, 0.5);
  assert.deepEqual(half.paths[1].lanes, Array.from({ length: 16 }, (_, i) => i + 16));
  assert.equal(divergence(Array.from({ length: 32 }, (_, i) => i)).efficiency, 1 / 32);
});

test('coalescing table: sectors per warp for strides 1, 2, 4, 32', () => {
  const rows = [1, 2, 4, 32].map((s) => sectorsTouched(s));
  assert.deepEqual(rows.map((r) => r.sectors), [4, 8, 16, 32]);
  assert.deepEqual(rows.map((r) => r.bytesMoved), [128, 256, 512, 1024]);
  assert.deepEqual(rows.map((r) => r.efficiency), [1, 0.5, 0.25, 0.125]);
});

test('bank conflicts: degree = gcd(stride, 32)', () => {
  assert.deepEqual([1, 2, 3, 4, 32, 33].map((s) => bankAccess(s).degree), [1, 2, 1, 4, 32, 1]);
  for (const s of [1, 2, 3, 4, 8, 32, 33]) assert.equal(bankAccess(s).degree, bankAccess(s).gcd);
});

test('blocks per SM on the A100', async () => {
  const { blocksPerSM, scheduleBlocks } = await import('./gpuModel.js');
  assert.equal(blocksPerSM(256), 8);
  assert.equal(blocksPerSM(1024), 2);
  assert.equal(blocksPerSM(32), 32); // block limit, not thread limit
  const s = scheduleBlocks(12, 4, 1024);
  assert.equal(s.filter((x) => x === null).length, 4);
  assert.equal(scheduleBlocks(12, 4, 256).filter((x) => x === null).length, 0);
});

test('A100 SM totals', async () => {
  const { unitTotals, peakFp32Tflops, peakTensorTflops } = await import('./gpuModel.js');
  assert.equal(unitTotals('fp32').perSM, 64);
  assert.equal(unitTotals('int32').perSM, 64);
  assert.equal(unitTotals('fp64').perSM, 32);
  assert.equal(unitTotals('tensor').perSM, 4);
  assert.equal((unitTotals('regs').perSM * 4) / 1024, 256);
  assert.equal(unitTotals('fp32').chip, 6912);
  assert.equal((unitTotals('regs').chip * 4) / 1024, 27648);
  assert.equal(Number(peakFp32Tflops().toFixed(2)), 19.49);
  assert.equal(Number(peakTensorTflops().toFixed(1)), 311.9);
});
