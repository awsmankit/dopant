import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hTree, leafArrival, macroArrival, skew, leafBufferDelay } from './clockTreeModel.js';

const r2 = (x) => Math.round(x * 100) / 100;

test('H-tree: 16 leaves, every path the same length', () => {
  const { segments, leaves } = hTree();
  assert.equal(leaves.length, 16);
  assert.equal(segments.length, 1 + 2 + 4 + 8);
  for (const l of leaves) assert.equal(l.wire, 0.75);
  const xs = [...new Set(leaves.map((l) => l.x))].sort();
  assert.deepEqual(xs, [0.125, 0.375, 0.625, 0.875]);
});

test('balanced arrivals match the chapter labels', () => {
  const { leaves } = hTree();
  // 0.10 + 3·0.08 + 0.16·0.75 + (0.04 + 0.0025·flops)
  assert.equal(r2(leafBufferDelay(8)), 0.06);
  const arr = leaves.map((l) => leafArrival(l));
  assert.deepEqual([...new Set(arr.map(r2))].sort(), [0.51, 0.52, 0.53]);
  assert.equal(r2(skew(arr)), 0.02);
});

test('dragging a leaf buffer off its tap adds skew', () => {
  const { leaves } = hTree();
  const moved = leaves.map((l, i) => leafArrival(l, i === 0 ? { dx: 0.25, dy: 0 } : undefined));
  // leaf 0 has 8 flops: 0.52 + 0.16·0.25 = 0.56
  assert.equal(r2(moved[0]), 0.56);
  assert.equal(r2(skew(moved)), 0.05);
});

test('the macro delay buffer balances its latency', () => {
  // 0.10 + 0.16 + 0.16·(0.5 + 0.54) + 0.05 = 0.4764; with the 0.045 ns delay buffer 0.5214
  assert.equal(r2(macroArrival(false)), 0.48);
  assert.equal(r2(macroArrival(true)), 0.52);
  const { leaves } = hTree();
  const regs = leaves.map((l) => leafArrival(l));
  assert.equal(r2(skew([...regs, macroArrival(false)])), 0.05);
  assert.equal(r2(skew([...regs, macroArrival(true)])), 0.02);
});
