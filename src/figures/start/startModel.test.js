import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attainable, breakEven, bugCost, layerIntensity, LIFECYCLE, STACK, TAPEOUT, totalCost } from './startModel.js';

test('the worked example: one 4096 × 4096 bf16 layer', () => {
  const b1 = layerIntensity(1);
  assert.equal(b1.ops, 33_554_432); // 33.6 million operations
  assert.equal(b1.bytes, 33_554_432 + 16_384); // weights plus 16 KB for x and y
  assert.ok(Math.abs(b1.intensity - 1) < 0.001);
  const b128 = layerIntensity(128);
  assert.equal(b128.ops, 4_294_967_296); // 4.29 billion
  assert.ok(Math.abs(b128.bytes / 1e6 - 35.65) < 0.01); // about 35.7 million bytes
  assert.ok(Math.abs(b128.intensity - 120.5) < 0.1); // about 120 operations per byte
});

test('check question 2: 100 TOPS, 1 TB/s', () => {
  assert.equal(attainable(1, 100e12, 1e12), 1e12); // memory-bound at 1 TOPS
  assert.equal(attainable(120, 100e12, 1e12), 100e12); // compute-bound at the peak
});

test('break-even volumes from the chapter', () => {
  assert.equal(breakEven(100e6, 500), 200_000);
  assert.equal(breakEven(100e6, 100), 1_000_000);
  assert.equal(breakEven(100e6, 2000), 50_000);
  assert.equal(breakEven(40e6, 80), 500_000);
  const at = totalCost(200_000, { unitCost: 3000, nre: 100e6, saving: 500 });
  assert.equal(at.shelf, at.custom);
});

test('stack and lifecycle are well formed', () => {
  assert.equal(STACK.length, 10);
  for (const s of LIFECYCLE) {
    assert.ok(s.start < s.end, s.id);
    if (s.strict) assert.ok(s.start >= TAPEOUT, `${s.id} must start after tape-out`);
  }
  assert.equal(bugCost(TAPEOUT - 1).when, 'before');
  assert.equal(bugCost(TAPEOUT).when, 'after');
});
