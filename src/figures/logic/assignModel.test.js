import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_INPUT, verilogTrace, netlistTrace } from './assignModel.js';

const NB = [[1, 0, 0], [0, 1, 0], [1, 0, 1], [1, 1, 0], [0, 1, 1]];
const B = [[1, 1, 1], [0, 0, 0], [1, 1, 1], [1, 1, 1], [0, 0, 0]];

test('chapter traces for the input 1, 0, 1, 1, 0', () => {
  assert.deepEqual(verilogTrace(CHAPTER_INPUT, 'nonblocking'), NB);
  assert.deepEqual(verilogTrace(CHAPTER_INPUT, 'blocking'), B);
});

test('the synthesised hardware, simulated at gate level, gives the same states', () => {
  const r = netlistTrace(CHAPTER_INPUT);
  assert.deepEqual(r.states.nonblocking, NB);
  assert.deepEqual(r.states.blocking, B);
  assert.equal(r.violations, 0);
});

test('language model and hardware agree for all 32 five-bit inputs', () => {
  for (let m = 0; m < 32; m++) {
    const inp = Array.from({ length: 5 }, (_, i) => (m >> i) & 1);
    const r = netlistTrace(inp);
    assert.deepEqual(r.states.nonblocking, verilogTrace(inp, 'nonblocking'));
    assert.deepEqual(r.states.blocking, verilogTrace(inp, 'blocking'));
  }
});
