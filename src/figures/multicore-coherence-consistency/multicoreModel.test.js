import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  corePower,
  coreThroughput,
  clockForBudget,
  initialPair,
  plainAccess,
  snoopLookups,
  directoryInvalidations,
  ringAverageHops,
  meshAverageHops,
  testAndSetTransfers,
  fenceEncoding,
  hex32,
  casOnce,
} from './multicoreModel.js';

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('power and work for many slower cores (chapter numbers)', () => {
  close(corePower(1, 1), 1);
  close(corePower(2, 0.5), 0.25); // 2 × 0.5³
  close(coreThroughput(2, 0.5), 1);
  close(corePower(2, 0.8), 1.024); // 2 × 0.8³, printed as 1.02
  close(coreThroughput(2, 0.8), 1.6);
  close(clockForBudget(2), 0.7937005259840998); // (1/2)^(1/3)
  close(clockForBudget(4), 0.6299605249474366); // (1/4)^(1/3)
  close(coreThroughput(4, clockForBudget(4)), 2.519842099789746);
  close(corePower(4, clockForBudget(4)), 1);
});

test('without coherence a core keeps reading its stale copy', () => {
  const trace = [
    [0, 'read'],
    [1, 'read'],
    [1, 'write', 5],
    [0, 'read'],
  ];
  let off = initialPair(2, 4);
  let on = initialPair(2, 4);
  const offSteps = [];
  const onSteps = [];
  for (const [c, op, v] of trace) {
    let s;
    ({ sys: off, step: s } = plainAccess(off, c, op, v, false));
    offSteps.push(s);
    ({ sys: on, step: s } = plainAccess(on, c, op, v, true));
    onSteps.push(s);
  }
  assert.equal(offSteps[3].readValue, 4);
  assert.equal(offSteps[3].stale, true);
  assert.equal(off.mem, 4, 'write-back: memory not updated');
  assert.equal(onSteps[3].readValue, 5);
  assert.equal(onSteps[3].stale, false);
  assert.deepEqual(onSteps[2].invalidated, [0], "core 1's write deletes core 0's copy");
  assert.equal(onSteps[3].miss, true);
});

test('snooping versus directory counts (chapter: 63 versus 3 on 64 cores; 15 versus 2 on 16)', () => {
  assert.equal(snoopLookups(64), 63);
  assert.equal(directoryInvalidations(3), 3);
  assert.equal(snoopLookups(16), 15);
  assert.equal(directoryInvalidations(2), 2);
});

test('average hop counts (chapter: 16 on a 64-node ring, 5.25 on an 8 × 8 mesh)', () => {
  close(ringAverageHops(64), 16);
  close(meshAverageHops(8), 5.25);
});

test('test-and-set lock traffic (chapter: 8 × 1000 ÷ 50 = 160)', () => {
  assert.equal(testAndSetTransfers(8, 1000, 50), 160);
});

test('FENCE encodings match the RISC-V tables', () => {
  assert.equal(hex32(fenceEncoding('rw', 'rw')), '0x0330000F');
  assert.equal(hex32(fenceEncoding('w', 'w')), '0x0110000F');
  assert.equal(hex32(fenceEncoding('r', 'r')), '0x0220000F');
  assert.equal(hex32(fenceEncoding('w', 'r')), '0x0120000F');
  assert.equal(hex32(fenceEncoding('rw', 'rw', 0b1000)), '0x8330000F'); // FENCE.TSO
  assert.equal(hex32(fenceEncoding('w', '')), '0x0100000F'); // PAUSE: pred = W, succ = 0
});

test('compare-and-swap succeeds only when memory holds the expected value', () => {
  assert.deepEqual(casOnce(5, 5, 9), { a0: 0, mem: 9 });
  assert.deepEqual(casOnce(6, 5, 9), { a0: 1, mem: 6 });
});
