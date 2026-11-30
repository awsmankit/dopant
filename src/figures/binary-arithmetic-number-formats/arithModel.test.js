import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  add,
  bitString,
  fullAdder,
  FULL_ADDER_ROWS,
  halfAdder,
  invert,
  MULT_FORMATS,
  negate,
  partialProducts,
  patternAtAngle,
  range,
  relativeSize,
  shiftAddRows,
  stepBetween,
  toPattern,
  toSigned,
  walk,
  weights,
  wheelAngle,
} from './arithModel.js';

test('half adder: sum = A XOR B, carry = A AND B', () => {
  assert.deepEqual(halfAdder(0, 0), { sum: 0, carry: 0 });
  assert.deepEqual(halfAdder(0, 1), { sum: 1, carry: 0 });
  assert.deepEqual(halfAdder(1, 0), { sum: 1, carry: 0 });
  assert.deepEqual(halfAdder(1, 1), { sum: 0, carry: 1 }); // 1 + 1 = 10 in binary
});

test('full adder: sum + 2 × carry-out = A + B + carry-in for all eight rows', () => {
  assert.equal(FULL_ADDER_ROWS.length, 8);
  for (const r of FULL_ADDER_ROWS) assert.equal(r.sum + 2 * r.cout, r.a + r.b + r.cin);
  assert.deepEqual(
    FULL_ADDER_ROWS.map((r) => `${r.cout}${r.sum}`),
    ['00', '01', '01', '10', '01', '10', '10', '11'],
  );
  // with carry-in 0 it is a half adder
  for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const f = fullAdder(a, b, 0);
    assert.deepEqual({ sum: f.sum, carry: f.cout }, halfAdder(a, b));
  }
  // cout is the majority of a, b, cin
  for (const r of FULL_ADDER_ROWS) assert.equal(r.cout, r.a + r.b + r.cin >= 2 ? 1 : 0);
});

test('two’s complement readings from the chapter', () => {
  assert.equal(toSigned(0b1011), -5); // -8 + 2 + 1
  assert.equal(toSigned(0b1000), -8);
  assert.equal(toSigned(0b0111), 7);
  assert.equal(toSigned(0b1111), -1);
  assert.equal(toSigned(0xfb, 8), -5);
  assert.equal(toSigned(0xdb, 8), -37);
  assert.deepEqual(weights(4), [-8, 4, 2, 1]);
  assert.deepEqual(range(4), { min: -8, max: 7 });
  assert.deepEqual(range(8), { min: -128, max: 127 });
  assert.deepEqual(range(16), { min: -32768, max: 32767 });
  assert.deepEqual(range(32), { min: -2147483648, max: 2147483647 });
});

test('negate = invert and add 1', () => {
  assert.equal(bitString(invert(0b0101)), '1010');
  assert.equal(bitString(negate(0b0101)), '1011'); // +5 -> -5
  assert.equal(bitString(negate(0b0011)), '1101'); // +3 -> -3 (check question)
  assert.equal(negate(5, 8), 0xfb);
  assert.equal(negate(37, 8), 0xdb);
  assert.equal(negate(0b1000), 0b1000); // -8 has no positive partner
  assert.equal(negate(0), 0);
  for (let v = -7; v <= 7; v++) assert.equal(toSigned(negate(toPattern(v))), 0 - v || 0);
});

test('4-bit additions and overflow (the sign rule)', () => {
  const r1 = add(0b0111, 0b0001); // 7 + 1
  assert.equal(bitString(r1.result), '1000');
  assert.equal(toSigned(r1.result), -8);
  assert.equal(r1.V, 1);
  assert.equal(r1.C, 0);
  const r2 = add(0b0110, 0b0011); // 6 + 3 = 9 does not fit
  assert.equal(bitString(r2.result), '1001');
  assert.equal(toSigned(r2.result), -7);
  assert.equal(r2.V, 1);
  const r3 = add(0b0101, 0b1101); // 5 + (-3)
  assert.equal(bitString(r3.result), '0010');
  assert.equal(r3.C, 1);
  assert.equal(r3.V, 0);
  const r4 = add(0b1000, 0b1111); // -8 + -1
  assert.equal(toSigned(r4.result), 7);
  assert.equal(r4.V, 1);
});

test('8-bit flag table from the chapter', () => {
  const rows = [
    [0x64, 0x32, 0x96, 0, 1],
    [0xff, 0x01, 0x00, 1, 0],
    [0x7f, 0x01, 0x80, 0, 1],
    [0x80, 0x80, 0x00, 1, 1],
    [0xf0, 0x20, 0x10, 1, 0],
    [0x9c, 0x75, 0x11, 1, 0],
  ];
  for (const [a, b, res, C, V] of rows) {
    const r = add(a, b, 8);
    assert.deepEqual([r.result, r.C, r.V], [res, C, V], `${a} + ${b}`);
  }
});

test('overflow happens exactly when the true sum is out of range, and when the walk crosses the seam', () => {
  for (const n of [4, 8]) {
    const { min, max } = range(n);
    for (let a = min; a <= max; a++) {
      for (let b = min; b <= max; b++) {
        const r = add(toPattern(a, n), toPattern(b, n), n);
        const outside = a + b < min || a + b > max;
        assert.equal(r.V === 1, outside, `${a} + ${b} (${n} bits)`);
        if (n === 4) {
          const w = walk(a, b, n);
          assert.equal(w.end, r.result);
          assert.equal(w.crossesSeam, outside, `walk ${a} + ${b}`);
        }
      }
    }
  }
});

test('wheel geometry', () => {
  assert.equal(wheelAngle(0), 0);
  assert.equal(wheelAngle(8), Math.PI); // 1000 (-8) at the bottom
  assert.equal(patternAtAngle(Math.PI / 2), 4);
  assert.equal(patternAtAngle(2 * Math.PI - 0.05), 0);
  assert.equal(stepBetween(0b0111, 0b1000), 1); // 7 -> next is one step
  assert.equal(stepBetween(0b0011, 0b1110), -5); // 3 + (-5) = -2
  assert.equal(stepBetween(0, 8), -8);
});

test('multiplier sizes: the square law with the chapter’s widths', () => {
  const w = Object.fromEntries(MULT_FORMATS.map((f) => [f.key, f.width]));
  assert.deepEqual(w, { bf16: 8, int8: 8, fp16: 11, fp32: 24 });
  assert.equal(partialProducts(24), 576);
  assert.equal(partialProducts(11), 121);
  assert.equal(partialProducts(8), 64);
  assert.equal(relativeSize(24, 8), 9);
  assert.ok(Math.abs(relativeSize(8, 11) - 0.53) < 0.005);
  assert.equal(partialProducts(32), 1024);
});

test('shift-and-add: 13 × 11 = 143', () => {
  const rows = shiftAddRows(13, 11, 4);
  assert.deepEqual(rows, [13, 26, 0, 104]);
  assert.equal(rows.reduce((s, r) => s + r, 0), 143);
  assert.equal(bitString(143, 8), '10001111');
});
