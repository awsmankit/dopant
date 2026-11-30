import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCache, run, KIND_LETTER, access, victimWay } from './cacheSim.js';

// The chapter's 14-access table: a 64-byte cache with 16-byte lines (4 lines).
const SEQ = [0x00, 0x04, 0x08, 0x0c, 0x40, 0x00, 0x44, 0x04, 0x80, 0x40, 0x00, 0xc0, 0x00, 0x40];
const letters = (geom) => run(createCache(geom), SEQ).results.map((r) => KIND_LETTER[r.kind]).join(' ');

test('chapter table: direct-mapped, 2-way and fully associative', () => {
  assert.equal(letters({ sets: 4, ways: 1, line: 16 }), 'C H H H C X X X C X X C X X');
  assert.equal(letters({ sets: 2, ways: 2, line: 16 }), 'C H H H C H H H C X X C H X');
  assert.equal(letters({ sets: 1, ways: 4, line: 16 }), 'C H H H C H H H C H H C H H');
});

test('chapter totals 3/11, 7/7, 10/4', () => {
  for (const [g, hits] of [[{ sets: 4, ways: 1, line: 16 }, 3], [{ sets: 2, ways: 2, line: 16 }, 7], [{ sets: 1, ways: 4, line: 16 }, 10]]) {
    const h = run(createCache(g), SEQ).results.filter((r) => r.hit).length;
    assert.equal(h, hits);
    assert.equal(SEQ.length - h, 14 - hits);
  }
});

test('five blocks twice through a 4-line fully associative LRU cache: five capacity misses', () => {
  const blocks = [0, 1, 2, 3, 4].map((b) => b * 16);
  const { results } = run(createCache({ sets: 1, ways: 4, line: 16 }), [...blocks, ...blocks]);
  assert.deepEqual(results.slice(5).map((r) => r.kind), Array(5).fill('capacity'));
});

test('the figure cache: 4 sets x 4 ways x 64 B; five blocks in one set evict the LRU', () => {
  const g = { sets: 4, ways: 4, line: 64 };
  const { cache, results } = run(createCache(g), [0x0000, 0x0100, 0x0200, 0x0300, 0x0400, 0x0000]);
  assert.deepEqual(results.map((r) => r.set), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(results.map((r) => r.tag), [0, 1, 2, 3, 4, 0]);
  assert.equal(results[4].fillWay, 0);
  assert.equal(results[4].evicted, 0);
  assert.equal(results[5].kind, 'conflict');
  assert.equal(results[5].fillWay, 1); // tag 1 is now least recently used
  assert.equal(results[5].evicted, 1);
  assert.equal(victimWay(cache, 0), 2);
  const r = access(cache, 0x0408).result; // tag 4 is in way 0
  assert.equal(r.hit, true);
  assert.equal(r.hitWay, 0);
  assert.equal(r.word, 2);
});
