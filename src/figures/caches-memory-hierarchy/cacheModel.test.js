import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry, splitAddress, tagOverhead, SKYLAKE_L1D, SMALL_4K, parseHexAddress, fieldOfBit, flipBit, bitOf } from './cacheModel.js';

test('address split table from the chapter', () => {
  const rows = [
    [SKYLAKE_L1D, 64, 6, 6, 20],
    [SMALL_4K(1), 256, 4, 8, 20],
    [SMALL_4K(2), 128, 4, 7, 21],
    [SMALL_4K(4), 64, 4, 6, 22],
    [SMALL_4K(Infinity), 1, 4, 0, 28],
  ];
  for (const [g, sets, off, idx, tag] of rows) {
    assert.deepEqual([g.sets, g.offsetBits, g.indexBits, g.tagBits], [sets, off, idx, tag]);
  }
  assert.equal(SMALL_4K(256).fullyAssociative, true);
});

test('0x12345678 in the Skylake-style L1D: tag 0x12345, index 25, offset 56', () => {
  assert.deepEqual(splitAddress(0x12345678, SKYLAKE_L1D), { tag: 0x12345, index: 25, offset: 56 });
});

test('check-yourself 1: 0xDEADBEEF in 16 KiB 4-way 32 B', () => {
  const g = geometry({ capacity: 16384, line: 32, ways: 4 });
  assert.equal(g.sets, 128);
  assert.deepEqual(splitAddress(0xdeadbeef, g), { tag: 0xdeadb, index: 119, offset: 15 });
});

test('tag overhead 4.1 % (32-bit) and 7.2 % (48-bit)', () => {
  assert.equal((tagOverhead(SKYLAKE_L1D) * 100).toFixed(1), '4.1');
  const g48 = geometry({ capacity: 32768, line: 64, ways: 8, addrBits: 48 });
  assert.equal(g48.tagBits, 36);
  assert.equal((tagOverhead(g48) * 100).toFixed(1), '7.2');
});

test('helpers', () => {
  assert.equal(parseHexAddress('0x12345678'), 0x12345678);
  assert.equal(parseHexAddress('ffffffff'), 0xffffffff);
  assert.equal(parseHexAddress('0x123456789'), null);
  assert.equal(parseHexAddress('zz'), null);
  assert.equal(fieldOfBit(5, SKYLAKE_L1D), 'offset');
  assert.equal(fieldOfBit(6, SKYLAKE_L1D), 'index');
  assert.equal(fieldOfBit(12, SKYLAKE_L1D), 'tag');
  assert.equal(flipBit(0x80000000, 31), 0);
  assert.equal(bitOf(0x80000000, 31), 1);
});
