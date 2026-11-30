import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bufferReads, conv1d, conv2d, deliveryCost, FILTER, INPUT, pesUsing, rowStationary } from './systolicLessonsModel.js';
import { latency, simulateOutputStationary, tiling, tpuPeakTops, utilisation, wsTileUtilisation } from '../ai/systolicModel.js';

test('fetch versus pass: Sze et al. relative energies (MAC = 1, neighbour 2, buffer 6, DRAM 200)', () => {
  assert.deepEqual(deliveryCost(1), { fetch: 6, pass: 6, macs: 1, ratio: 1 });
  const four = deliveryCost(4); // 4 x 6 = 24 against 6 + 3 x 2 = 12
  assert.equal(four.fetch, 24);
  assert.equal(four.pass, 12);
  assert.equal(four.ratio, 2);
  const eightDram = deliveryCost(8, 'dram'); // 8 x 200 = 1600 against 200 + 7 x 2 = 214
  assert.equal(eightDram.fetch, 1600);
  assert.equal(eightDram.pass, 214);
  assert.equal(deliveryCost(7, 'dram').ratio.toFixed(1), '6.6'); // 1400 / 212
  assert.equal(Math.round(deliveryCost(256, 'dram').ratio), 72); // 51200 / 710
  assert.equal(deliveryCost(256).ratio.toFixed(2), '2.98'); // about a third
  // Check question: both operands of one MAC from the buffer cost 12, from the PE's own registers 2.
  assert.equal(2 * 6, 12);
});

test('buffer reads: 2N^3 against 2N^2, a factor of N', () => {
  const r = bufferReads(256);
  assert.equal(r.everyMac / r.once, 256);
  assert.equal(bufferReads(2).everyMac, 16);
});

test('output-stationary timing from the chapter', () => {
  assert.equal(latency(2, 2, 2), 4);
  assert.equal(utilisation(2, 2, 2), 0.5);
  assert.equal(latency(3, 3, 3), 7);
  assert.equal(Math.round(utilisation(3, 3, 3) * 100), 43);
  assert.equal(Math.round(utilisation(3, 3, 12) * 100), 75);
  assert.equal(Math.round(utilisation(3, 3, 192) * 100), 98);
  assert.equal(Math.round(utilisation(256, 256, 256) * 100), 33);
  assert.equal(Math.round(utilisation(256, 256, 16384) * 100), 97);
  // Check question: 4 x 4 array, K = 10.
  assert.equal(latency(4, 4, 10), 16);
  assert.equal(utilisation(4, 4, 10), 0.625);
  const sim = simulateOutputStationary(
    [[1, 2], [3, 4]],
    [[5, 6], [7, 8]],
  );
  assert.deepEqual(sim.result, [[19, 22], [43, 50]]);
  assert.deepEqual(sim.cycles.map((c) => c.pe.flat().map((p) => p.acc)), [
    [5, 0, 0, 0],
    [19, 6, 15, 0],
    [19, 22, 43, 18],
    [19, 22, 43, 50],
  ]);
  const three = simulateOutputStationary(
    [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
    [[1, 0, 2], [0, 1, 0], [3, 0, 1]],
  );
  assert.deepEqual(three.cycles.map((c) => c.busyCount), [1, 3, 6, 7, 6, 3, 1]);
});

test('weight-stationary isolated tile on 256 x 256: m / (m + 510)', () => {
  assert.equal((wsTileUtilisation(1, 256, 256) * 100).toFixed(1), '0.2');
  assert.equal(Math.round(wsTileUtilisation(200, 256, 256) * 100), 28);
  assert.equal(Math.round(wsTileUtilisation(2048, 256, 256) * 100), 80);
});

test('tiling: 600 x 600 on 256 and 512, and the 1000 x 300 check question', () => {
  const a = tiling(600, 600, 256);
  assert.equal(a.passes, 9);
  assert.equal(a.positions, 589_824);
  assert.equal(Math.round(a.utilisation * 100), 61);
  const b = tiling(600, 600, 512);
  assert.equal(b.passes, 4);
  assert.equal(b.positions, 1_048_576);
  assert.equal(Math.round(b.utilisation * 100), 34);
  const q = tiling(1000, 300, 128);
  assert.equal(q.passes, 24);
  assert.equal(q.positions, 393_216);
  assert.equal((q.utilisation * 100).toFixed(1), '76.3');
  assert.equal(q.lastRow, 104);
  assert.equal(q.lastCol, 44);
  assert.equal(Math.round(((104 * 44) / (128 * 128)) * 100), 28);
});

test('first TPU: 65,536 MACs x 2 x 700 MHz = 91.75 TOPS; 256-byte paths at 700 MHz = 179.2 GB/s', () => {
  assert.equal(256 * 256, 65_536);
  assert.equal(tpuPeakTops().toFixed(2), "91.75"); // 91.7504
  assert.equal((256 * 700e6) / 1e9, 179.2);
});

test('row stationary: hand-worked 1-D rows and the 2-D result', () => {
  // Filter row [1, 0, -1] along input row [3, 1, 2, 0, 1]: 3 - 2, 1 - 0, 2 - 1.
  assert.deepEqual(conv1d([1, 0, -1], [3, 1, 2, 0, 1]), [1, 1, 1]);
  assert.deepEqual(conv1d([2, 0, -2], [0, 2, 4, 1, 3]), [-8, 2, 2]);
  const hand = [
    [-9, 1, 4],
    [-6, -6, 2],
    [4, -6, -2],
  ];
  assert.deepEqual(conv2d(FILTER, INPUT), hand);
  const rs = rowStationary();
  assert.deepEqual(rs.output, hand); // column sums of the PE partial sums equal the direct convolution
  assert.equal(rs.pes[2][1].inputRow, 3);
  assert.deepEqual(pesUsing('input', 2), [[0, 2], [1, 1], [2, 0]]); // diagonal
  assert.deepEqual(pesUsing('filter', 1), [[1, 0], [1, 1], [1, 2]]); // across a row
  assert.deepEqual(pesUsing('output', 0), [[0, 0], [1, 0], [2, 0]]); // down a column
  assert.equal(pesUsing('input', 0).length, 1);
});
