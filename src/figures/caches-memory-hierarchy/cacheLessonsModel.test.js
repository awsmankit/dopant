import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LATENCY,
  latencyZone,
  latencyRatio,
  formatKiB,
  writeTraffic,
  writeStep,
  initialWrite,
  amat,
  AMAT_EXAMPLE,
  cpiWithMisses,
  lruMisses,
  matrixWalk,
  transposeWalk,
} from './cacheLessonsModel.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('latency staircase: the chapter table, 4 KiB to 256 MiB in steps of 4', () => {
  assert.equal(LATENCY.length, 9);
  LATENCY.forEach((p, i) => assert.equal(p.kib, 4 * 4 ** i));
  assert.deepEqual(LATENCY.map((p) => p.ns), [1, 1, 1, 4, 6, 8, 32, 102, 120]);
  assert.equal(latencyRatio(120), 120); // about two orders of magnitude from L1 to DRAM
  assert.equal(latencyZone(64).key, 'l1');
  assert.equal(latencyZone(256).key, 'mid');
  assert.equal(latencyZone(262144).key, 'dram');
  assert.equal(formatKiB(262144), '256 MiB');
  assert.equal(formatKiB(16), '16 KiB');
});

test('write policies: 100 stores then an evicting read (chapter table)', () => {
  assert.deepEqual(writeTraffic('wt-nwa', 100), { reads: 1, writes: 100 });
  assert.deepEqual(writeTraffic('wt-wa', 100), { reads: 2, writes: 100 });
  assert.deepEqual(writeTraffic('wb-wa', 100), { reads: 2, writes: 1 });
});

test('check-yourself: 1,000 count++ (a load then a store each time)', () => {
  // The first load misses and fills the line under either policy; then 1,000 stores hit.
  for (const [p, expect] of [['wt-nwa', { reads: 1, writes: 1000 }], ['wb-wa', { reads: 1, writes: 1 }]]) {
    let s = { ...initialWrite(), line: 'A', reads: 1 };
    for (let i = 0; i < 1000; i++) s = writeStep(s, p, 'store');
    // evicting read: count only the write-back, not the new line's fill
    const after = writeStep(s, p, 'evict');
    assert.deepEqual({ reads: s.reads, writes: after.writes }, expect);
  }
});

test('write-back: the first store fills, later stores only set the dirty bit', () => {
  let s = writeStep(initialWrite(), 'wb-wa', 'store');
  assert.deepEqual([s.reads, s.writes, s.dirty, s.last.fill], [1, 0, true, true]);
  s = writeStep(s, 'wb-wa', 'store');
  assert.deepEqual([s.reads, s.writes, s.last.hit], [1, 0, true]);
  s = writeStep(s, 'wb-wa', 'evict');
  assert.deepEqual([s.reads, s.writes, s.last.wroteBack], [2, 1, true]);
});

test('AMAT: 14.0 cycles with L1 only, 6.7 with an L2, global miss 1 %', () => {
  const { l1, l2, memory } = AMAT_EXAMPLE;
  close(amat([l1], memory).amat, 14);
  const two = amat([l1, l2], memory);
  close(two.amat, 6.7);
  close(two.globalMiss, 0.01);
  // the parts are 4 + 0.05 x 14 + 0.05 x 0.2 x 200
  assert.deepEqual(two.parts.map((p) => Number(p.share.toFixed(6))), [4, 0.7, 2]);
});

test('AMAT: Skylake latencies 7.48 cycles; check-yourself 7.2 cycles and 2 %', () => {
  close(amat([{ hit: 4, miss: 0.05 }, { hit: 12, miss: 0.4 }, { hit: 44, miss: 0.5 }], 200).amat, 7.48);
  const q = amat([{ hit: 3, miss: 0.08 }, { hit: 15, miss: 0.25 }], 150);
  close(q.amat, 7.2);
  close(q.globalMiss, 0.02);
});

test('CPI with cache misses: 1.32 + 0.40 + 0.30 = 2.02', () => {
  const r = cpiWithMisses({ base: 1.32, iMiss: 0.02, dMiss: 0.05, memFrac: 0.3, penalty: 20 });
  close(r.fetch, 0.4);
  close(r.data, 0.3);
  close(r.cpi, 2.02);
  assert.equal((r.cpi / 1.32).toFixed(2), '1.53');
});

const L1D = { capacity: 32768, line: 64, ways: 8 };

test('row order misses 6.25 %, column order 100 % (1024 x 1024 ints, 32 KiB 8-way 64 B)', () => {
  assert.deepEqual(lruMisses(L1D, matrixWalk(1024, 'row')), { accesses: 1048576, misses: 65536 });
  assert.deepEqual(lruMisses(L1D, matrixWalk(1024, 'col')), { accesses: 1048576, misses: 1048576 });
});

test('transpose: naive and 16 x 16 tiles 1,114,112 misses; padded rows reach 131,072', () => {
  assert.deepEqual(lruMisses(L1D, transposeWalk(1024)), { accesses: 2097152, misses: 1114112 });
  assert.equal(lruMisses(L1D, transposeWalk(1024, 16)).misses, 1114112);
  assert.equal(lruMisses(L1D, transposeWalk(1024, 16, 1040)).misses, 131072);
});

test('a 2,048-byte stride uses only 2 of the 64 sets', () => {
  const sets = new Set();
  for (let a = 0; a < 2048 * 100; a += 2048) sets.add(Math.floor(a / 64) % 64);
  assert.deepEqual([...sets].sort((x, y) => x - y), [0, 32]);
});
