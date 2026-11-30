import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, linesUsed, lineOf } from './falseSharingModel.js';

test('counters on one line: 2 × N line fetches (chapter: 20 for N = 10)', () => {
  const r = simulate([0, 1], 10);
  assert.equal(r.fetches, 20);
  assert.equal(r.transfers, 19, 'all but the very first come from the other core');
  assert.equal(r.invalidations, 19);
  // the line ping-pongs: after each write the writer has M and the other I
  for (const s of r.steps) {
    assert.equal(s.states[0][s.core], 'M');
    assert.equal(s.states[0][1 - s.core], 'I');
  }
});

test('chapter: 2,000,000 line fetches for N = 1,000,000', () => {
  assert.equal(simulate([0, 7], 1_000_000, { keepSteps: false }).fetches, 2_000_000);
});

test('padded to separate lines: only the two first-touch misses', () => {
  const r = simulate([0, 8], 10);
  assert.equal(r.fetches, 2);
  assert.equal(r.transfers, 0);
  assert.equal(r.invalidations, 0);
  assert.equal(r.steps.at(-1).states[0][0], 'M');
  assert.equal(r.steps.at(-1).states[1][1], 'M');
});

test('any two slots in the same 64-byte line falsely share', () => {
  for (let b = 1; b < 8; b++) assert.equal(simulate([0, b], 5).fetches, 10);
  for (let b = 8; b < 16; b++) assert.equal(simulate([0, b], 5).fetches, 2);
  assert.equal(lineOf(7), 0);
  assert.equal(lineOf(8), 1);
  assert.equal(linesUsed([0, 1]), 1);
  assert.equal(linesUsed([0, 8]), 2);
});

test('closed form agrees with the simulation', async () => {
  const { fetchesFor } = await import('./falseSharingModel.js');
  for (const slots of [[0, 1], [0, 7], [0, 8], [0, 15]]) {
    for (const n of [1, 2, 10, 37]) assert.equal(fetchesFor(slots, n), simulate(slots, n).fetches);
  }
});
