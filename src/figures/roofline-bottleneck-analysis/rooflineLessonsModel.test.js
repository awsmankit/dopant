import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attainable,
  ridge,
  GPUS,
  TPU,
  generationGrowth,
  tpuMacRate,
  tpuPeakOps,
  tpuRidge,
  bandwidthForRidge,
  TPU_APPS,
  tpuBound,
  tpuApp,
  halfRidge,
  HIER,
  hierBound,
  bytesInFlight,
} from './rooflineLessonsModel.js';

const r = (x, d = 0) => Number(x.toFixed(d));

test('the roofline bound, worked by hand', () => {
  // check question 1: 400 TFLOPS, 2 TB/s, I = 50 -> 100 TFLOPS, ridge 200
  assert.equal(attainable(50, 400, 2000), 100);
  assert.equal(ridge(400, 2000), 200);
  assert.equal(attainable(500, 400, 2000), 400);
});

test('ridge points of three generations (dense FP16 Tensor)', () => {
  const byId = Object.fromEntries(GPUS.map((g) => [g.id, g]));
  assert.equal(r(byId.v100.ridge), 139); // 125 000 / 900
  assert.equal(r(byId.a100.ridge, 1), 200.6); // 312 000 / 1555
  assert.equal(byId.h100.peak, 989.5); // datasheet: 1979 with sparsity, halved
  assert.equal(byId.h100.bw, 3350);
  assert.equal(r(byId.h100.ridge), 295); // 989 500 / 3350
  const g = generationGrowth();
  assert.equal(r(g.compute, 1), 7.9); // 989.5 / 125
  assert.equal(r(g.bandwidth, 1), 3.7); // 3350 / 900
  assert.equal(r(g.ridge, 1), 2.1); // 295 / 139
});

test('TPU v1: the ridge of about 1350 counts MACs, not operations', () => {
  assert.equal(TPU.macs, 65536);
  assert.equal(TPU.quotedPeakTops, 92);
  assert.equal(tpuMacRate(), 65536 * 700e6);
  assert.equal(r(tpuPeakOps(), 2), 91.75); // 2 x 65 536 x 700 MHz, rounded to 92 in the paper
  assert.equal(r(tpuRidge('mac')), 1349); // 45.9 T MAC/s / 34 GB/s
  assert.equal(r(tpuRidge('op')), 2699); // counted as operations: twice that
  assert.equal(r((92e12 / 34e9)), 2706); // the headline numbers divided naively
  assert.equal(r(bandwidthForRidge(250), 1), 183.5); // the paper's GDDR5 what-if
  // the same halving gives the paper's ridges for Haswell (13) and the K80 die (9)
  assert.equal(r(halfRidge(1.3, 51), 1), 12.7);
  assert.equal(r(halfRidge(2.8, 160), 2), 8.75);
});

test('TPU apps against the roof (Table 1 intensities, Table 3 measurements)', () => {
  const rows = Object.fromEntries(TPU_APPS.map((a) => [a.id, tpuApp(a)]));
  assert.equal(r(rows.mlp0.bound, 1), 13.6); // 2 x 34 GB/s x 200
  assert.equal(r(rows.mlp1.bound, 1), 11.4);
  assert.equal(r(rows.lstm0.bound, 1), 4.4);
  assert.equal(r(rows.lstm1.bound, 1), 6.5);
  assert.equal(r(rows.cnn0.bound, 2), 91.75);
  assert.equal(r(rows.cnn1.bound, 2), 91.75);
  assert.deepEqual(
    TPU_APPS.map((a) => r(tpuApp(a).ratio * 100)),
    [90, 85, 85, 43, 94, 15],
  );
  for (const id of ['mlp0', 'mlp1', 'lstm0', 'lstm1']) assert.equal(rows[id].region, 'memory', id);
  for (const id of ['cnn0', 'cnn1']) assert.equal(rows[id].region, 'compute', id);
  // for the MLPs, MACs per weight byte equal the batch size (8-bit weights, each used once per example)
  for (const a of TPU_APPS.filter((x) => x.kind === 'MLP')) assert.equal(a.I, a.batch);
});

test('counting operations on both axes gives the same bounds; mixing the units does not', () => {
  for (const a of TPU_APPS) assert.ok(Math.abs(tpuBound(a.I, { mode: 'op' }) - tpuBound(a.I)) < 1e-9, a.id);
  const mixed = tpuApp(TPU_APPS[0], { mode: 'mixed' });
  assert.equal(r(mixed.bound, 1), 6.8); // 34 GB/s x 200
  assert.equal(mixed.aboveRoof, true); // 12.3 TOPS measured: impossible, so the units are mixed
  assert.equal(tpuApp(TPU_APPS[0]).aboveRoof, false);
  for (const a of TPU_APPS) assert.equal(tpuApp(a).aboveRoof, false, a.id);
});

test('hierarchical roofline on the A100', () => {
  assert.equal(r(ridge(HIER.peak, HIER.sram), 1), 16.4); // 312 / 19 TB/s
  const gemm = hierBound(400, 64);
  assert.equal(gemm.limiter, 'compute');
  assert.equal(gemm.bound, 312);
  const decode = hierBound(1, 1);
  assert.equal(decode.limiter, 'hbm');
  assert.equal(r(decode.bound, 3), 1.555);
  const smem = hierBound(400, 8); // fine against HBM, rereads on-chip memory too often
  assert.equal(smem.limiter, 'sram');
  assert.equal(smem.bound, 152);
  const noTc = hierBound(400, 64, { tensor: false });
  assert.equal(noTc.limiter, 'compute');
  assert.equal(noTc.bound, 78); // 4 times below the Tensor roof
});

test("Little's law: bytes in flight on the A100 at an assumed 600 ns", () => {
  assert.equal(bytesInFlight(1555, 600), 933000);
});
