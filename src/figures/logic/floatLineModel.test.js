import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTo, spacing, ticksIn } from './floatLineModel.js';
import { decode } from './fpModel.js';

test('spacing doubles at every power of two (chapter: 2^-10 in [1,2), 2^-9 in [2,4), ...)', () => {
  assert.equal(spacing('fp16', 1), 2 ** -10);
  assert.equal(spacing('fp16', 1.99), 2 ** -10);
  assert.equal(spacing('fp16', 2), 2 ** -9);
  assert.equal(spacing('fp16', 4), 2 ** -8);
  assert.equal(spacing('fp16', 8), 2 ** -7);
  assert.equal(spacing('bf16', 1), 2 ** -7);
  assert.equal(spacing('fp16', 2048), 2);
});

test('ticks agree with a brute-force decode of every 16-bit pattern', () => {
  for (const fmt of ['fp16', 'bf16']) {
    const brute = [];
    for (let b = 0; b < 0x8000; b++) {
      const d = decode(fmt, b);
      if (d.kind === 'normal' && d.value >= 1 && d.value <= 16) brute.push(d.value);
    }
    brute.sort((a, b) => a - b);
    assert.deepEqual(ticksIn(fmt, 1, 16), brute, fmt);
  }
  assert.equal(ticksIn('fp16', 1, 2 - 2 ** -10).length, 1024);
  assert.equal(ticksIn('bf16', 1, 2 - 2 ** -7).length, 128);
});

test('2049 is not representable in FP16: it ties between 2048 and 2050 and rounds to the even 2048', () => {
  assert.deepEqual(ticksIn('fp16', 2046, 2052), [2046, 2047, 2048, 2050, 2052]);
  assert.equal(roundTo('fp16', 2049), 2048);
  assert.equal(roundTo('fp16', 2048 + 1), 2048);
  assert.equal(roundTo('fp16', 2051), 2052);
});
