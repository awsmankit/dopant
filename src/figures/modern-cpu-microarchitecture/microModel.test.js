import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueInOrder, DEFAULT_LINKS, stripMine, vlFor } from './microModel.js';

test('issue width: default pattern (pairs) worked by hand', () => {
  // width 1: one per cycle, 8 cycles
  assert.equal(issueInOrder(DEFAULT_LINKS, 1).cycles, 8);
  // width 2: A | B C | D E | F G | H = 5 cycles
  const w2 = issueInOrder(DEFAULT_LINKS, 2);
  assert.deepEqual(w2.issue, [1, 2, 2, 3, 3, 4, 4, 5]);
  assert.equal(w2.cycles, 5);
  // width 4 cannot do better: every second instruction waits for its partner
  assert.deepEqual(issueInOrder(DEFAULT_LINKS, 4).issue, [1, 2, 2, 3, 3, 4, 4, 5]);
});

test('issue width: all independent, and one long chain', () => {
  const free = Array(8).fill(false);
  assert.equal(issueInOrder(free, 4).cycles, 2);
  assert.equal(issueInOrder(free, 4).ipc, 4);
  assert.equal(issueInOrder(free, 3).cycles, 3);
  const chain = [false, ...Array(7).fill(true)];
  assert.equal(issueInOrder(chain, 1).cycles, 8);
  assert.equal(issueInOrder(chain, 4).cycles, 8);
  assert.deepEqual(issueInOrder(DEFAULT_LINKS, 2).rows, [[0], [1, 2], [3, 4], [5, 6], [7]]);
});

test('vsetvli rules from the specification', () => {
  assert.equal(vlFor(3, 4), 3); // AVL <= VLMAX
  assert.equal(vlFor(8, 4), 4); // AVL >= 2 VLMAX
  assert.equal(vlFor(6, 4, 'max'), 4);
  assert.equal(vlFor(6, 4, 'even'), 3);
});

test('strip-mining: chapter numbers', () => {
  assert.deepEqual(stripMine(10, 4).map((p) => p.vl), [4, 4, 2]);
  assert.deepEqual(stripMine(10, 4, 'even').map((p) => p.vl), [4, 3, 3]);
  assert.equal(stripMine(1000, 4).length, 250);
  assert.equal(stripMine(1000, 8).length, 125);
  const p = stripMine(1003, 8);
  assert.equal(p.length, 126);
  assert.equal(p.at(-1).vl, 3);
  assert.deepEqual(stripMine(1003, 8, 'even').slice(-2).map((x) => x.vl), [6, 5]);
});

test('check-yourself: 20 numbers on 8 lanes', () => {
  assert.deepEqual(stripMine(20, 8).map((p) => p.vl), [8, 8, 4]);
});
