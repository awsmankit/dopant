// A small set-associative cache simulator with LRU replacement and three-Cs miss classification.
// State is immutable: access() returns a new cache and a record of what the lookup saw.

const log2 = (n) => Math.log2(n);

export function createCache({ sets, ways, line }) {
  return {
    sets,
    ways,
    line,
    time: 0,
    lines: Array.from({ length: sets }, () => Array.from({ length: ways }, () => ({ valid: false, tag: 0, lastUse: -1 }))),
    seen: new Set(), // block numbers ever fetched (for compulsory misses)
    shadow: [], // fully associative LRU of the same capacity, most recent last (for capacity vs conflict)
  };
}

export function fields(cache, addr) {
  const offsetBits = log2(cache.line);
  const indexBits = log2(cache.sets);
  const block = Math.floor(addr / cache.line);
  return {
    offset: addr % cache.line,
    set: block % cache.sets,
    tag: Math.floor(block / cache.sets),
    block,
    offsetBits,
    indexBits,
  };
}

/** The way that would be filled next in `set`: the lowest invalid way, else the least recently used. */
export function victimWay(cache, set) {
  const row = cache.lines[set];
  const empty = row.findIndex((l) => !l.valid);
  if (empty >= 0) return empty;
  let v = 0;
  for (let w = 1; w < row.length; w++) if (row[w].lastUse < row[v].lastUse) v = w;
  return v;
}

/** Ways of a set ordered from most to least recently used (valid lines only). */
export function recency(cache, set) {
  return cache.lines[set]
    .map((l, w) => ({ ...l, w }))
    .filter((l) => l.valid)
    .sort((a, b) => b.lastUse - a.lastUse)
    .map((l) => l.w);
}

/**
 * Look up `addr`. Returns { cache, result } where result has: addr, tag, set, offset, word,
 * compares (per way: valid, storedTag, tagEqual, hit), hit, hitWay, fillWay, evicted (tag or null),
 * kind: 'hit' | 'compulsory' | 'capacity' | 'conflict'.
 */
export function access(cache, addr) {
  const f = fields(cache, addr);
  const time = cache.time + 1;
  const row = cache.lines[f.set];
  const compares = row.map((l) => ({ valid: l.valid, storedTag: l.tag, tagEqual: l.tag === f.tag, hit: l.valid && l.tag === f.tag }));
  const hitWay = compares.findIndex((c) => c.hit);
  const hit = hitWay >= 0;

  // Shadow fully associative LRU cache of the same total capacity.
  const capacity = cache.sets * cache.ways;
  const inShadow = cache.shadow.includes(f.block);
  const shadow = cache.shadow.filter((b) => b !== f.block).concat(f.block);
  if (shadow.length > capacity) shadow.shift();

  let kind = 'hit';
  if (!hit) kind = !cache.seen.has(f.block) ? 'compulsory' : inShadow ? 'conflict' : 'capacity';

  let fillWay = -1;
  let evicted = null;
  const lines = cache.lines.map((r) => r.slice());
  if (hit) {
    lines[f.set][hitWay] = { ...row[hitWay], lastUse: time };
  } else {
    fillWay = victimWay(cache, f.set);
    if (row[fillWay].valid) evicted = row[fillWay].tag;
    lines[f.set][fillWay] = { valid: true, tag: f.tag, lastUse: time };
  }
  const seen = new Set(cache.seen);
  seen.add(f.block);
  return {
    cache: { ...cache, time, lines, seen, shadow },
    result: { addr, tag: f.tag, set: f.set, offset: f.offset, word: Math.floor(f.offset / 4), compares, hit, hitWay, fillWay, evicted, kind },
  };
}

/** Run a whole sequence; returns the final cache and the list of results. */
export function run(cache, addrs) {
  const results = [];
  let c = cache;
  for (const a of addrs) {
    const r = access(c, a);
    c = r.cache;
    results.push(r.result);
  }
  return { cache: c, results };
}

export const KIND_LETTER = { hit: 'H', compulsory: 'C', conflict: 'X', capacity: 'P' };
