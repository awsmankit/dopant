// Data and maths for the figures of "Binary, arithmetic and number formats": a one-bit full adder,
// the two's-complement wheel (negation and overflow) and the size of a multiplier's partial-product
// array. Patterns are unsigned integers 0 .. 2^n - 1; signed values are their two's-complement reading.

/** Half adder: sum = A XOR B, carry = A AND B. */
export function halfAdder(a, b) {
  return { sum: a ^ b, carry: a & b };
}

/**
 * Full adder built as two half adders and an OR (the five gates of the drawing):
 * x = A XOR B, g = A AND B (first half adder); sum = x XOR cin, t = x AND cin (second); cout = g OR t.
 */
export function fullAdder(a, b, cin) {
  const first = halfAdder(a, b);
  const second = halfAdder(first.sum, cin);
  return { x: first.sum, g: first.carry, t: second.carry, sum: second.sum, cout: first.carry | second.carry };
}

/** The eight rows of the full adder's truth table, in counting order of A B cin. */
export const FULL_ADDER_ROWS = Array.from({ length: 8 }, (_, i) => {
  const a = (i >> 2) & 1;
  const b = (i >> 1) & 1;
  const cin = i & 1;
  const { sum, cout } = fullAdder(a, b, cin);
  return { a, b, cin, sum, cout, total: a + b + cin };
});

// ---- Two's complement ----------------------------------------------------------------------------

export const mask = (n) => 2 ** n - 1;

/** Two's-complement reading of an n-bit pattern: the top bit weighs -2^(n-1). */
export function toSigned(p, n = 4) {
  return p >= 2 ** (n - 1) ? p - 2 ** n : p;
}

/** The n-bit pattern that stores a value (wraps modulo 2^n, as the hardware does). */
export function toPattern(v, n = 4) {
  const m = 2 ** n;
  return ((v % m) + m) % m;
}

export function bitString(p, n = 4) {
  return p.toString(2).padStart(n, '0');
}

export function invert(p, n = 4) {
  return mask(n) - p;
}

/** Negate: invert every bit and add 1 (keeping n bits). */
export function negate(p, n = 4) {
  return (invert(p, n) + 1) & mask(n);
}

export function range(n) {
  return { min: -(2 ** (n - 1)), max: 2 ** (n - 1) - 1 };
}

/** The place values of an n-bit two's-complement number, most significant first: [-8, 4, 2, 1] for n = 4. */
export function weights(n = 4) {
  return Array.from({ length: n }, (_, i) => (i === 0 ? -(2 ** (n - 1)) : 2 ** (n - 1 - i)));
}

/**
 * Add two n-bit patterns as the adder does. Returns the result pattern and the flags:
 * C (carry out of the top bit), V (signed overflow: same-sign operands, other-sign result), N, Z.
 */
export function add(pa, pb, n = 4) {
  const raw = pa + pb;
  const result = raw & mask(n);
  const top = 2 ** (n - 1);
  const sa = pa >= top;
  const sb = pb >= top;
  const sr = result >= top;
  return {
    result,
    C: raw > mask(n) ? 1 : 0,
    V: sa === sb && sr !== sa ? 1 : 0,
    N: sr ? 1 : 0,
    Z: result === 0 ? 1 : 0,
    trueSum: toSigned(pa, n) + toSigned(pb, n),
  };
}

// ---- The wheel -------------------------------------------------------------------------------------

/** Angle (radians, clockwise from the top) of pattern p on a wheel of 2^n positions; 0000 at the top. */
export function wheelAngle(p, n = 4) {
  return (2 * Math.PI * p) / 2 ** n;
}

/** Nearest pattern to an angle (clockwise from the top). */
export function patternAtAngle(theta, n = 4) {
  const m = 2 ** n;
  return toPattern(Math.round((theta / (2 * Math.PI)) * m), n);
}

/**
 * The steps an addition a + b walks around the wheel: from a, |b| steps clockwise for b > 0 or
 * counter-clockwise for b < 0 (a and b are signed values). Returns the patterns visited after a,
 * and whether the walk crosses the seam between the largest positive and the most negative number
 * (0111 | 1000 for 4 bits), which is exactly when signed overflow happens.
 */
export function walk(a, b, n = 4) {
  const dir = Math.sign(b);
  const steps = [];
  let p = toPattern(a, n);
  let crossesSeam = false;
  const maxPos = 2 ** (n - 1) - 1;
  for (let i = 0; i < Math.abs(b); i++) {
    const next = toPattern(p + dir, n);
    if ((p === maxPos && next === maxPos + 1) || (p === maxPos + 1 && next === maxPos)) crossesSeam = true;
    steps.push(next);
    p = next;
  }
  return { steps, end: p, crossesSeam };
}

/** b in -2^(n-1) .. 2^(n-1) - 1 that takes pattern a to pattern r around the wheel. */
export function stepBetween(pa, pr, n = 4) {
  return toSigned(toPattern(pr - pa, n), n);
}

// ---- Multipliers -----------------------------------------------------------------------------------

/**
 * Multiplier input widths: integers multiply all their bits; floats multiply their fraction bits plus
 * the implied leading 1 (24 for FP32, 11 for FP16, 8 for BF16).
 */
export const MULT_FORMATS = [
  { key: 'bf16', label: 'BF16', width: 8, note: '7 fraction bits + 1' },
  { key: 'int8', label: 'INT8', width: 8, note: '8-bit integer' },
  { key: 'fp16', label: 'FP16', width: 11, note: '10 fraction bits + 1' },
  { key: 'fp32', label: 'FP32', width: 24, note: '23 fraction bits + 1' },
];

/** An n-bit by n-bit array multiplier forms n × n partial-product bits, one AND gate each. */
export function partialProducts(n) {
  return n * n;
}

/** Size of an n-bit multiplier array relative to an m-bit one (ratio of n² to m²). */
export function relativeSize(n, m) {
  return partialProducts(n) / partialProducts(m);
}

/** Shift-and-add: the partial-product rows of x × y (row i is x shifted left by i when bit i of y is 1). */
export function shiftAddRows(x, y, n) {
  return Array.from({ length: n }, (_, i) => (((y >> i) & 1) === 1 ? x << i : 0));
}
