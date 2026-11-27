import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGray, fromGray, bits, fullRule, emptyRule, createFifo, wclk, rclk, flags, possibleSamples } from './asyncFifoModel.js';

test('Gray code: the chapter\'s 3-bit sequence, and one bit changes per step including the wrap', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((b) => bits(toGray(b), 3)), ['000', '001', '011', '010', '110', '111', '101', '100']);
  for (let b = 0; b < 16; b++) {
    const d = toGray(b) ^ toGray((b + 1) & 15);
    assert.equal(d & (d - 1), 0, `${b}`);
    assert.notEqual(d, 0);
    assert.equal(fromGray(toGray(b)), b);
  }
});

test('full and empty rules on Gray pointers agree with the true occupancy for every reachable pair', () => {
  let checked = 0;
  for (let w = 0; w < 16; w++) {
    for (let r = 0; r < 16; r++) {
      const occ = (w - r) & 15;
      if (occ > 8) continue; // cannot occur in an 8-deep FIFO
      assert.equal(fullRule(toGray(w), toGray(r)), occ === 8, `full w=${w} r=${r}`);
      assert.equal(emptyRule(toGray(r), toGray(w)), occ === 0, `empty w=${w} r=${r}`);
      checked++;
    }
  }
  assert.equal(checked, 16 * 9);
});

test('random clocking never overflows or underflows, and data comes out in order', () => {
  let s = createFifo();
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let expect = 1;
  for (let i = 0; i < 20000; i++) {
    const r = rnd();
    if (r < 0.25) s = wclk(s, true);
    else if (r < 0.5) s = rclk(s, true);
    else if (r < 0.75) s = wclk(s, false);
    else s = rclk(s, false);
    const { count } = flags(s);
    assert.ok(count >= 0 && count <= 8, `count ${count}`);
    if (/^read \d/.test(s.event)) {
      assert.equal(s.lastRead, expect);
      expect++;
    }
  }
  assert.ok(expect > 100);
});

test('flags are pessimistic: full is on time but clears two write-clock edges after a read', () => {
  let s = createFifo();
  for (let i = 0; i < 8; i++) s = wclk(s, true);
  assert.equal(flags(s).full, true);
  assert.equal(wclk(s, true).event, 'write blocked: full');
  s = rclk(s, false);
  s = rclk(s, false); // the read side now sees the writes
  s = rclk(s, true);
  assert.equal(s.lastRead, 1);
  assert.equal(flags(s).count, 7);
  assert.equal(flags(s).full, true); // the write side has not seen the read yet
  s = wclk(s, false);
  assert.equal(flags(s).full, true);
  s = wclk(s, false);
  assert.equal(flags(s).full, false);
});

test('a write pointer reaches the read side after two read-clock edges', () => {
  let s = createFifo();
  s = wclk(s, true);
  assert.equal(flags(s).empty, true);
  s = rclk(s, false);
  assert.equal(flags(s).empty, true);
  s = rclk(s, false);
  assert.equal(flags(s).empty, false);
});

test('sampling 3 -> 4 mid-change: binary can give any of 8 values, Gray only old or new', () => {
  assert.deepEqual(possibleSamples(3, 4, 3), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(possibleSamples(toGray(3), toGray(4), 3), [toGray(3), toGray(4)]);
});
