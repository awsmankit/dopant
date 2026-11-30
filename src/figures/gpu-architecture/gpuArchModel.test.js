import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesInFlight,
  compareChips,
  feeds,
  finishTimes,
  GPU_TOY,
  matmulFmas,
  occupancy,
  peakTflops,
  race,
  scheduleWarps,
  SM_RATES,
  steadyUtilisation,
  TC_FMA_PER_CLOCK,
  warpsNeeded,
} from './gpuArchModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('toy CPU against toy GPU: the CPU wins small jobs, the GPU wins many', () => {
  const one = compareChips(1);
  assert.equal(one.cpu.all, 1); // one fast core, 1 time unit
  assert.equal(one.gpu.all, 20); // one slow lane, 20 time units
  assert.equal(one.winner, 'CPU');
  const tie = compareChips(160); // CPU: 160 / 8 = 20 waves; GPU: one wave of 20
  assert.equal(tie.cpu.all, 20);
  assert.equal(tie.gpu.all, 20);
  assert.equal(tie.winner, 'tie');
  const many = compareChips(100_000); // CPU 12,500; GPU ceil(100000 / 4096) = 25 waves × 20 = 500
  assert.equal(many.cpu.all, 12_500);
  assert.equal(many.gpu.all, 500);
  assert.equal(many.ratio, 25);
  assert.equal(finishTimes(10, GPU_TOY).busyLanes, 10);
  near(finishTimes(1024, GPU_TOY).busyShare, 0.25, 1e-12);
});

test('warp scheduler: 4 cycles of work, 20 cycles of wait', () => {
  assert.equal(warpsNeeded(), 6); // (4 + 20) / 4
  const one = scheduleWarps(1);
  assert.equal(one.busy, 8); // issues at 0-3 and 24-27 in 48 cycles
  near(one.utilisation, 1 / 6, 1e-12);
  assert.deepEqual(one.slot.slice(0, 5), [0, 0, 0, 0, -1]);
  assert.equal(one.rows[0][4], 'wait');
  assert.equal(one.rows[0][24], 'issue');
  const three = scheduleWarps(3);
  assert.equal(three.utilisation, 0.5); // 24 of 48
  assert.deepEqual(three.slot.slice(0, 12), [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
  const six = scheduleWarps(6);
  assert.equal(six.utilisation, 1);
  assert.equal(six.slot[24], 0); // warp 0 is back just in time
  const eight = scheduleWarps(8);
  assert.equal(eight.utilisation, 1);
  assert.ok(eight.rows[0].includes('ready')); // extra warps sometimes queue
  for (let n = 1; n <= 8; n++) near(scheduleWarps(n).utilisation, steadyUtilisation(n), 1e-12);
});

test("Little's law: the chapter's A100 example with an assumed 500 ns latency", () => {
  near(bytesInFlight(1555, 500), 777_500, 1e-6); // 1555 GB/s × 500 ns
  near(bytesInFlight(1555, 500) / 108, 7199, 1); // about 7,200 bytes per SM
  near(bytesInFlight(1555, 500) / 108 / 4, 1800, 1); // about 1,800 four-byte loads per SM
});

test('occupancy table for 256-thread blocks on an A100 SM', () => {
  assert.deepEqual(occupancy({ regsPerThread: 32, blockThreads: 256 }).blocks, 8);
  assert.equal(occupancy({ regsPerThread: 32, blockThreads: 256 }).occupancy, 1);
  assert.equal(occupancy({ regsPerThread: 64, blockThreads: 256 }).occupancy, 0.5);
  assert.equal(occupancy({ regsPerThread: 128, blockThreads: 256 }).occupancy, 0.25);
  assert.equal(occupancy({ regsPerThread: 255, blockThreads: 256 }).occupancy, 0.125);
  const smem = occupancy({ regsPerThread: 32, blockThreads: 256, sharedKBPerBlock: 48 });
  assert.equal(smem.blocks, 3);
  assert.equal(smem.occupancy, 0.375);
  assert.deepEqual(smem.limitedBy, ['shared']);
  // check question: 96 registers, 128-thread blocks
  const q = occupancy({ regsPerThread: 96, blockThreads: 128 });
  assert.equal(q.blocks, 5);
  assert.equal(q.threads, 640);
  near(q.occupancy, 0.3125, 1e-12);
});

test('tensor cores: 8 × 4 × 8 per clock, 16 times the FP32 lanes', () => {
  assert.equal(TC_FMA_PER_CLOCK, 256);
  assert.equal(SM_RATES.tensor.fmaPerClock, 1024);
  assert.equal(SM_RATES.tensor.fmaPerClock / SM_RATES.fp32.fmaPerClock, 16);
  const fmas = matmulFmas(64, 64, 64);
  assert.equal(fmas, 262_144);
  const r = race(fmas, 256);
  assert.equal(r.fp32.clocks, 4096);
  assert.equal(r.tensor.clocks, 256);
  assert.equal(r.tensor.done, 1);
  assert.equal(r.fp32.done, 1 / 16);
  assert.equal(feeds(2, 5).fmas, 4);
  assert.deepEqual(feeds(2, 5).b[3], [3, 5]);
});

test('A100 peaks from the parts match the whitepaper', () => {
  near(peakTflops(108, 64, 1.41), 19.49, 0.01); // published 19.5
  near(peakTflops(108, 1024, 1.41), 311.9, 0.1); // published 312
  near(peakTflops(80, 128, 1.6), 32.8, 0.05); // check question
  near(peakTflops(80, 512, 1.6), 131.1, 0.05);
});
