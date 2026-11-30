// Data and maths for the caches chapter that are not address splitting (cacheModel.js), the small
// lookup simulator (cacheSim.js) or tiling (tiledModel.js): the measured latency staircase, write-policy
// traffic, AMAT, and a fast LRU simulator for checking the chapter's big access-pattern numbers.

// ---- The latency staircase -------------------------------------------------------------------------
// Pointer-chasing measurements from the chapter (one laptop-class machine, 2026): buffer size in KiB and
// time per dependent load in ns. The chapter's table gives "about 1 ns" for 4 KiB to 64 KiB.
export const LATENCY = [
  { kib: 4, ns: 1 },
  { kib: 16, ns: 1 },
  { kib: 64, ns: 1 },
  { kib: 256, ns: 4 },
  { kib: 1024, ns: 6 },
  { kib: 4096, ns: 8 },
  { kib: 16384, ns: 32 },
  { kib: 65536, ns: 102 },
  { kib: 262144, ns: 120 },
];

/** Where a buffer of `kib` lives on that machine, read from the steps of the measured curve. */
export function latencyZone(kib) {
  if (kib <= 64) return { key: 'l1', name: 'the fastest cache', short: 'fastest cache' };
  if (kib <= 4096) return { key: 'mid', name: 'the larger, slower caches', short: 'larger caches' };
  if (kib <= 16384) return { key: 'edge', name: 'past the last cache, partly in DRAM', short: 'leaving the caches' };
  return { key: 'dram', name: 'main memory (DRAM)', short: 'DRAM' };
}

export const latencyRatio = (ns) => ns / LATENCY[0].ns;

export const formatKiB = (kib) => (kib >= 1024 ? `${kib / 1024} MiB` : `${kib} KiB`);

// Documented Skylake client parameters from the Intel Optimization Reference Manual (January 2024).
export const SKYLAKE = [
  { level: 'L1 data', size: '32 KB', ways: '8-way', cycles: 4 },
  { level: 'L2', size: '256 KB', ways: '4-way', cycles: 12 },
  { level: 'L3', size: 'up to 2 MB per core', ways: 'up to 16-way', cycles: 44 },
];

// ---- Write policies --------------------------------------------------------------------------------
// One cache line, one CPU. `store` writes a word in line A; `evict` reads an address in line B that maps
// to the same place, which pushes line A out. Counts memory reads (line fills) and memory writes.
export const POLICIES = {
  'wt-nwa': { name: 'Write-through, no-write-allocate', through: true, allocate: false },
  'wt-wa': { name: 'Write-through, write-allocate', through: true, allocate: true },
  'wb-wa': { name: 'Write-back, write-allocate', through: false, allocate: true },
};

export const initialWrite = () => ({ line: null, dirty: false, reads: 0, writes: 0, stores: 0, last: null });

export function writeStep(state, policyKey, action) {
  const p = POLICIES[policyKey];
  const s = { ...state };
  if (action === 'store') {
    s.stores += 1;
    const hit = s.line === 'A';
    if (!hit && p.allocate) {
      // A dirty victim would be written back first; line B is never dirty here.
      if (s.line && s.dirty) s.writes += 1;
      s.line = 'A';
      s.dirty = false;
      s.reads += 1;
    }
    if (p.through) s.writes += 1;
    else if (s.line === 'A') s.dirty = true;
    s.last = { action, hit, fill: !hit && p.allocate, toMemory: p.through, wroteBack: false };
    return s;
  }
  // evict: read line B
  const wroteBack = s.line === 'A' && s.dirty;
  if (wroteBack) s.writes += 1;
  s.line = 'B';
  s.dirty = false;
  s.reads += 1;
  s.last = { action, hit: false, fill: true, toMemory: false, wroteBack };
  return s;
}

/** Traffic for `stores` stores to one word followed by one evicting read. */
export function writeTraffic(policyKey, stores) {
  let s = initialWrite();
  for (let i = 0; i < stores; i++) s = writeStep(s, policyKey, 'store');
  s = writeStep(s, policyKey, 'evict');
  return { reads: s.reads, writes: s.writes };
}

// ---- Average memory access time --------------------------------------------------------------------
/**
 * AMAT for a chain of cache levels in front of memory. `levels` = [{ hit, miss }] from L1 outward, where
 * `miss` is the LOCAL miss rate (misses / accesses that reach that level). Returns the AMAT and each
 * level's share of it (hit time weighted by the fraction of accesses that reach the level).
 */
export function amat(levels, memory) {
  let reach = 1;
  const parts = [];
  for (const l of levels) {
    parts.push({ hit: l.hit, reach, share: reach * l.hit });
    reach *= l.miss;
  }
  parts.push({ hit: memory, reach, share: reach * memory, memory: true });
  return { amat: parts.reduce((n, p) => n + p.share, 0), parts, globalMiss: reach };
}

export const AMAT_EXAMPLE = { l1: { hit: 4, miss: 0.05 }, l2: { hit: 14, miss: 0.2 }, memory: 200 };

/** CPI with cache stalls: base + fetch misses (every instruction) + data misses (memory instructions). */
export function cpiWithMisses({ base, iMiss, dMiss, memFrac, penalty }) {
  const fetch = iMiss * penalty;
  const data = memFrac * dMiss * penalty;
  return { fetch, data, cpi: base + fetch + data };
}

// ---- A fast mutable LRU simulator (for checking the chapter's large tables) -----------------------
export function lruMisses({ capacity, line, ways }, addresses) {
  const sets = capacity / (line * ways);
  const tags = Array.from({ length: sets }, () => []); // most recent last
  let misses = 0;
  let n = 0;
  for (const a of addresses) {
    n++;
    const block = Math.floor(a / line);
    const set = block % sets;
    const tag = Math.floor(block / sets);
    const row = tags[set];
    const i = row.indexOf(tag);
    if (i >= 0) row.splice(i, 1);
    else {
      misses++;
      if (row.length === ways) row.shift();
    }
    row.push(tag);
  }
  return { accesses: n, misses };
}

/** Addresses of a row-order or column-order sum over an n x n matrix of 4-byte ints, row width `w`. */
export function* matrixWalk(n, order, w = n, base = 0) {
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) yield base + 4 * (order === 'row' ? a * w + b : b * w + a);
}

/** Transpose B[j][i] = A[i][j] as a stream of read A, write B addresses, optionally tiled t x t. */
export function* transposeWalk(n, t = 0, w = n) {
  const A = 0;
  const B = n * w * 4;
  const one = function* (i, j) {
    yield A + 4 * (i * w + j);
    yield B + 4 * (j * w + i);
  };
  if (!t) {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) yield* one(i, j);
    return;
  }
  for (let ii = 0; ii < n; ii += t)
    for (let jj = 0; jj < n; jj += t)
      for (let i = ii; i < ii + t; i++) for (let j = jj; j < jj + t; j++) yield* one(i, j);
}
