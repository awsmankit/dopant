import { test } from 'node:test';
import assert from 'node:assert/strict';
import { A2, B2, matmul, simulateOutputStationary, latency, utilisation, busyCount, wsTileUtilisation, tiling, doneCycle } from './systolicModel.js';

const pct = (x, d = 0) => Number((x * 100).toFixed(d));

test('2 x 2 trace reproduces the chapter table cycle by cycle', () => {
  const sim = simulateOutputStationary(A2, B2);
  assert.equal(sim.T, 4);
  assert.deepEqual(sim.result, [
    [19, 22],
    [43, 50],
  ]);
  assert.deepEqual(sim.result, matmul(A2, B2));
  // Chapter table: edge inputs (0 = empty) and accumulators after each cycle.
  const table = [
    { a: [1, 0], b: [5, 0], acc: [5, 0, 0, 0] },
    { a: [2, 3], b: [7, 6], acc: [19, 6, 15, 0] },
    { a: [0, 4], b: [0, 8], acc: [19, 22, 43, 18] },
    { a: [0, 0], b: [0, 0], acc: [19, 22, 43, 50] },
  ];
  table.forEach((row, c) => {
    const cy = sim.cycles[c];
    assert.deepEqual(cy.aEdge.map((v) => v ?? 0), row.a, `A edge, cycle ${c}`);
    assert.deepEqual(cy.bEdge.map((v) => v ?? 0), row.b, `B edge, cycle ${c}`);
    assert.deepEqual(cy.pe.flat().map((p) => p.acc), row.acc, `acc, cycle ${c}`);
  });
  // The narrative: at cycle 1 PE(0,0) receives 2 and 7; PE(0,1) receives the 1 passed on and a new 6;
  // PE(1,0) receives 3 and the 5 passed down.
  assert.deepEqual([sim.cycles[1].pe[0][0].a, sim.cycles[1].pe[0][0].b], [2, 7]);
  assert.deepEqual([sim.cycles[1].pe[0][1].a, sim.cycles[1].pe[0][1].b], [1, 6]);
  assert.deepEqual([sim.cycles[1].pe[1][0].a, sim.cycles[1].pe[1][0].b], [3, 5]);
  // 8 MACs on 4 PEs over 4 cycles: 50 %.
  assert.equal(sim.cycles.reduce((s, c) => s + c.busyCount, 0), 8);
  assert.equal(utilisation(2, 2, 2), 0.5);
  assert.equal(doneCycle(0, 0, 2), 1);
  assert.equal(doneCycle(1, 1, 2), 3);
});

test('3 x 3 busy counts, latency and utilisation match the chapter', () => {
  const A = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ];
  const sim = simulateOutputStationary(A, A);
  assert.equal(sim.T, 7);
  assert.deepEqual(sim.cycles.map((c) => c.busyCount), [1, 3, 6, 7, 6, 3, 1]);
  assert.deepEqual(Array.from({ length: 7 }, (_, c) => busyCount(3, 3, 3, c)), [1, 3, 6, 7, 6, 3, 1]);
  assert.deepEqual(sim.result, matmul(A, A));
  assert.equal(latency(3, 3, 3), 7);
  assert.equal(pct(utilisation(3, 3, 3)), 43);
  assert.equal(pct(utilisation(3, 3, 12)), 75);
  assert.equal(pct(utilisation(3, 3, 192)), 98);
  assert.equal(pct(utilisation(256, 256, 256)), 33);
  assert.equal(pct(utilisation(256, 256, 16384)), 97);
  // Check-yourself 1: 4 x 4 array, K = 10.
  assert.equal(latency(4, 4, 10), 16);
  assert.equal(utilisation(4, 4, 10), 0.625);
});

test('weight-stationary single-tile utilisation', () => {
  assert.equal(pct(wsTileUtilisation(1, 256, 256), 1), 0.2);
  assert.equal(pct(wsTileUtilisation(200, 256, 256)), 28);
  assert.equal(pct(wsTileUtilisation(2048, 256, 256)), 80);
});

test('tiling a 600 x 600 matrix on 256 and 512 arrays', () => {
  const t256 = tiling(600, 600, 256);
  assert.equal(t256.passes, 9);
  assert.equal(t256.positions, 589824);
  assert.equal(t256.weights, 360000);
  assert.equal(pct(t256.utilisation), 61);
  assert.equal(t256.lastRow, 88);
  const t512 = tiling(600, 600, 512);
  assert.equal(t512.passes, 4);
  assert.equal(t512.positions, 1048576);
  assert.equal(pct(t512.utilisation), 34);
  // Check-yourself 2.
  const q = tiling(1000, 300, 128);
  assert.equal(q.passes, 24);
  assert.equal(pct(q.utilisation, 1), 76.3);
  assert.equal(q.lastRow, 104);
  assert.equal(q.lastCol, 44);
});

test('cycle captions use the simulated values', async () => {
  const { describeCycle, macsSoFar } = await import('./systolicModel.js');
  const sim = simulateOutputStationary(A2, B2);
  assert.equal(describeCycle(sim, 0), 'Cycle 0: PE(0,0) 0 + 1 × 5 = 5. 3 of 4 PEs idle.');
  assert.equal(describeCycle(sim, 1), 'Cycle 1: PE(0,0) 5 + 2 × 7 = 19. C[0][0] is finished. PE(0,1) 0 + 1 × 6 = 6. PE(1,0) 0 + 3 × 5 = 15. 1 of 4 PEs idle.');
  assert.equal(macsSoFar(sim, 3), 8);
});

test('tiled matmul plan for N = 8, TILE = 4', async () => {
  const { tiledPlan, tileReads } = await import('./systolicModel.js');
  const s = tiledPlan(8, 4);
  assert.equal(s.length, 10);
  const load0 = s.find((x) => x.phase === 'load' && x.t === 0);
  assert.equal(load0.reads, 32); // 2 x 4 x 4 per step
  const mac0 = s.find((x) => x.phase === 'mac' && x.t === 0);
  assert.equal(mac0.macs, 64); // 4 x 4 x 4 per step
  const r = tileReads(8, 4);
  assert.deepEqual(r, { tiled: 64, naive: 256, macs: 128 });
  assert.equal(r.naive / r.tiled, 4); // reuse factor TILE
  // Chapter worked example: T = 32 cuts global reads 2N^3 x 4 bytes by 32: 549.8 GB -> 17.2 GB.
  const N = 4096;
  assert.equal(Number(((2 * N ** 3 * 4) / 1e9).toFixed(1)), 549.8);
  assert.equal(Number(((2 * N ** 3 * 4) / 32 / 1e9).toFixed(1)), 17.2);
});

test('TPU matrix unit numbers', async () => {
  const { TPU, tpuPathGBs, tpuPeakTops, wsOutputCycle } = await import('./systolicModel.js');
  assert.equal(tpuPathGBs(), 179.2);
  assert.equal(tpuPeakTops(), 91.7504);
  assert.equal((TPU.R * TPU.C) / 1024, 64); // 64 KiB weight tile
  assert.equal((TPU.accSets * TPU.C * 4) / 2 ** 20, 4); // 4 MiB of 32-bit accumulators
  assert.equal(wsOutputCycle(0), 255);
  assert.equal(wsOutputCycle(255), 510);
});
