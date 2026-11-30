import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TESTS, keptPairs, outcomeOf, outcomeKey, brokenPairs, allowedOutcomes, ALL_ORDERS } from './litmusModel.js';

const allowedSet = (t, model, fences) =>
  Object.entries(allowedOutcomes(TESTS[t], model, fences))
    .filter(([, w]) => w)
    .map(([k]) => k)
    .sort();

test('there are 24 global orders of four operations', () => {
  assert.equal(ALL_ORDERS.length, 24);
});

test('store buffering, worked by hand', () => {
  // SC: whichever store comes last in the single order is preceded by the other store, so one load sees 1.
  assert.deepEqual(allowedSet('sb', 'sc'), ['0,1', '1,0', '1,1']);
  // TSO and RVWMO let each load pass its core's earlier store: (0,0) appears.
  assert.deepEqual(allowedSet('sb', 'tso'), ['0,0', '0,1', '1,0', '1,1']);
  assert.deepEqual(allowedSet('sb', 'rvwmo'), ['0,0', '0,1', '1,0', '1,1']);
  // A fence w,r on both cores removes (0,0); on one core it does not.
  assert.deepEqual(allowedSet('sb', 'tso', [true, true]), ['0,1', '1,0', '1,1']);
  assert.deepEqual(allowedSet('sb', 'rvwmo', [true, true]), ['0,1', '1,0', '1,1']);
  assert.ok(allowedSet('sb', 'tso', [true, false]).includes('0,0'));
  assert.ok(allowedSet('sb', 'rvwmo', [false, true]).includes('0,0'));
});

test('message passing, worked by hand (RISC-V spec, chapter 18: no PPO rule orders these pairs)', () => {
  // SC and TSO keep store-store and load-load order: seeing the flag means seeing the data.
  assert.deepEqual(allowedSet('mp', 'sc'), ['0,0', '0,1', '1,1']);
  assert.deepEqual(allowedSet('mp', 'tso'), ['0,0', '0,1', '1,1']);
  // RVWMO keeps neither pair, so r1 = 1, r2 = 0 is allowed.
  assert.deepEqual(allowedSet('mp', 'rvwmo'), ['0,0', '0,1', '1,0', '1,1']);
  // One fence is not enough: the other side can still reorder.
  assert.ok(allowedSet('mp', 'rvwmo', [true, false]).includes('1,0'), 'fence w,w alone');
  assert.ok(allowedSet('mp', 'rvwmo', [false, true]).includes('1,0'), 'fence r,r alone');
  assert.deepEqual(allowedSet('mp', 'rvwmo', [true, true]), ['0,0', '0,1', '1,1']);
});

test('which pairs each model keeps', () => {
  const ids = (t, m, f) => keptPairs(TESTS[t], m, f).map((p) => `${p.from}${p.to}:${p.why}`);
  assert.deepEqual(ids('sb', 'sc'), ['ab:program order', 'cd:program order']);
  assert.deepEqual(ids('sb', 'tso'), []);
  assert.deepEqual(ids('sb', 'tso', [true, true]), ['ab:fence', 'cd:fence']);
  assert.deepEqual(ids('mp', 'tso'), ['ab:program order', 'cd:program order']);
  assert.deepEqual(ids('mp', 'rvwmo'), []);
  assert.deepEqual(ids('mp', 'rvwmo', [true, false]), ['ab:fence']);
});

test('outcomes of particular orders', () => {
  const sb = TESTS.sb;
  const mp = TESTS.mp;
  // both loads before both stores
  assert.equal(outcomeKey(outcomeOf(sb, ['b', 'd', 'a', 'c'])), '0,0');
  assert.deepEqual(brokenPairs(sb, 'sc', [false, false], ['b', 'd', 'a', 'c']).map((p) => p.from + p.to), ['ab', 'cd']);
  assert.equal(brokenPairs(sb, 'tso', [false, false], ['b', 'd', 'a', 'c']).length, 0);
  // the program as written, one core after the other
  assert.equal(outcomeKey(outcomeOf(sb, ['a', 'b', 'c', 'd'])), '0,1');
  assert.equal(outcomeKey(outcomeOf(mp, ['a', 'b', 'c', 'd'])), '1,1');
  // flag first, then both reads, then the data
  assert.equal(outcomeKey(outcomeOf(mp, ['b', 'c', 'd', 'a'])), '1,0');
  assert.deepEqual(brokenPairs(mp, 'tso', [false, false], ['b', 'c', 'd', 'a']).map((p) => p.from + p.to), ['ab']);
  // reads swapped instead: read the data early, then the flag after both stores
  assert.equal(outcomeKey(outcomeOf(mp, ['d', 'a', 'b', 'c'])), '1,0');
  assert.deepEqual(brokenPairs(mp, 'sc', [false, false], ['d', 'a', 'b', 'c']).map((p) => p.from + p.to), ['cd']);
});
