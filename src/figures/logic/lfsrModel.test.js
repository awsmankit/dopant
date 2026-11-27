import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bits4, cycleFrom, lfsrRun, nextTable } from './lfsrModel.js';

test("chapter: from 0001 the XOR LFSR visits 15 states in the listed order, then repeats", () => {
  const chapter = '0001 0010 0100 1001 0011 0110 1101 1010 0101 1011 0111 1111 1110 1100 1000'.split(' ');
  const seq = lfsrRun(1, 15);
  assert.deepEqual(seq.slice(0, 15).map(bits4), chapter);
  assert.equal(bits4(seq[15]), '0001');
  assert.equal(new Set(seq.slice(0, 15)).size, 15);
  assert.equal(cycleFrom(1).length, 15);
});

test('0000 is the lock-up state of the XOR version', () => {
  assert.equal(nextTable('xor')[0], 0);
  assert.ok(!cycleFrom(1).includes(0));
});

test('XNOR version: from 0000 it walks 15 states and never reaches 1111, which locks up', () => {
  const c = cycleFrom(0, 'xnor');
  assert.equal(c.length, 15);
  assert.ok(!c.includes(15));
  assert.equal(nextTable('xnor')[15], 15);
});
