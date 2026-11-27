import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT_BY_ID as F, decode, encode, stats, positiveValues, quantise, toBits, fromBits, showValue, bitWidth } from './formatsModel.js';

const f32bits = (x) => {
  const dv = new DataView(new ArrayBuffer(4));
  dv.setFloat32(0, x);
  return dv.getUint32(0);
};
const f32val = (b) => {
  const dv = new DataView(new ArrayBuffer(4));
  dv.setUint32(0, b);
  return dv.getFloat32(0);
};
// Deterministic pseudo-random numbers so failures are reproducible.
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

test('FP32 decode and encode agree with IEEE 754 binary32 (DataView)', () => {
  for (let i = 0; i < 4000; i++) {
    const b = Math.floor(rnd() * 2 ** 32);
    const want = f32val(b);
    const got = decode(F.fp32, b).value;
    if (Number.isNaN(want)) assert.ok(Number.isNaN(got));
    else assert.equal(got, want, `pattern ${b.toString(16)}`);
    const x = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 70 - 35);
    assert.equal(encode(F.fp32, x), f32bits(x), `encode ${x}`);
  }
  assert.equal(decode(F.fp32, 0x7f7fffff).value, 3.4028234663852886e38);
  assert.equal(encode(F.fp32, 1e39), 0x7f800000);
});

test('FP16 decode and encode agree with IEEE 754 binary16 (Math.f16round)', () => {
  for (let i = 0; i < 4000; i++) {
    const x = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 14 - 8);
    assert.equal(decode(F.fp16, encode(F.fp16, x)).value, Math.f16round(x), `round trip ${x}`);
  }
  assert.equal(decode(F.fp16, 0x3c00).value, 1);
  assert.equal(decode(F.fp16, 0x7bff).value, 65504);
  assert.equal(decode(F.fp16, 0x0400).value, 2 ** -14);
  assert.equal(decode(F.fp16, 0x0001).value, 2 ** -24);
  assert.equal(decode(F.fp16, 0x7c00).value, Infinity);
  assert.ok(Number.isNaN(decode(F.fp16, 0x7e00).value));
  assert.equal(encode(F.fp16, 65519), 0x7bff);
  assert.equal(encode(F.fp16, 65520), 0x7c00);
});

test('BF16 and TF32 are FP32 with a shorter mantissa (round to nearest even)', () => {
  for (let i = 0; i < 3000; i++) {
    const x = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 60 - 30);
    const b = f32bits(x);
    // BF16: top 16 bits of FP32 after RNE on the low 16.
    const lo = b & 0xffff;
    let hi = b >>> 16;
    if (lo > 0x8000 || (lo === 0x8000 && hi & 1)) hi += 1;
    assert.equal(encode(F.bf16, f32val(b)), hi, `bf16 ${x}`);
    assert.equal(decode(F.bf16, hi).value, f32val(hi * 65536));
    // TF32: keep 10 mantissa bits of FP32.
    const lo13 = b & 0x1fff;
    let hi19 = b >>> 13;
    if (lo13 > 0x1000 || (lo13 === 0x1000 && hi19 & 1)) hi19 += 1;
    assert.equal(decode(F.tf32, encode(F.tf32, f32val(b))).value, f32val(hi19 * 8192), `tf32 ${x}`);
  }
  assert.equal(decode(F.bf16, 0x3f80).value, 1);
  assert.equal(decode(F.bf16, 0x7f7f).value, 3.3895313892515355e38);
  assert.equal(decode(F.bf16, 0x0001).value, 2 ** -133);
});

test('FP8 encodings match the OCP 8-bit floating point specification', () => {
  // E4M3: no infinities, S.1111.111 is NaN, max S.1111.110 = 448.
  assert.equal(decode(F.e4m3, 0x7e).value, 448);
  assert.ok(Number.isNaN(decode(F.e4m3, 0x7f).value));
  assert.ok(Number.isNaN(decode(F.e4m3, 0xff).value));
  assert.equal(decode(F.e4m3, 0x78).value, 256);
  assert.equal(decode(F.e4m3, 0x08).value, 2 ** -6);
  assert.equal(decode(F.e4m3, 0x01).value, 2 ** -9);
  assert.equal(decode(F.e4m3, 0x38).value, 1);
  assert.equal(encode(F.e4m3, 1000), 0x7e); // saturates
  assert.equal(encode(F.e4m3, -1000), 0xfe);
  // E5M2: IEEE-like, max S.11110.11 = 57344, S.11111.00 = infinity.
  assert.equal(decode(F.e5m2, 0x7b).value, 57344);
  assert.equal(decode(F.e5m2, 0x7c).value, Infinity);
  assert.ok(Number.isNaN(decode(F.e5m2, 0x7d).value));
  assert.equal(decode(F.e5m2, 0x04).value, 2 ** -14);
  assert.equal(decode(F.e5m2, 0x01).value, 2 ** -16);
  // Every finite E4M3 / E5M2 pattern round-trips through encode.
  for (const f of [F.e4m3, F.e5m2, F.e3m2, F.e2m3, F.e2m1]) {
    for (let b = 0; b < 2 ** bitWidth(f); b++) {
      const v = decode(f, b).value;
      if (Number.isFinite(v) && !(v === 0 && b !== 0 && b !== 2 ** (bitWidth(f) - 1))) assert.equal(encode(f, v), b, `${f.id} ${b}`);
    }
  }
  assert.equal(positiveValues(F.e4m3).length, 126);
});

test('FP6 and FP4 match the OCP microscaling specification', () => {
  assert.deepEqual(positiveValues(F.e2m1), [0.5, 1, 1.5, 2, 3, 4, 6]);
  const e3m2 = stats(F.e3m2);
  assert.deepEqual([e3m2.max, e3m2.minNormal, e3m2.minSub], [28, 0.25, 0.0625]);
  const e2m3 = stats(F.e2m3);
  assert.deepEqual([e2m3.max, e2m3.minNormal, e2m3.minSub], [7.5, 1, 0.125]);
  // 15 distinct FP4 values: 0 and +/- the seven above.
  const all = new Set(Array.from({ length: 16 }, (_, b) => decode(F.e2m1, b).value));
  assert.equal(all.size, 15);
});

test('INT8 is two’s complement', () => {
  assert.equal(decode(F.int8, 0x7f).value, 127);
  assert.equal(decode(F.int8, 0x80).value, -128);
  assert.equal(decode(F.int8, 0xff).value, -1);
  assert.equal(encode(F.int8, -1), 0xff);
  assert.equal(encode(F.int8, 300), 0x7f);
  assert.equal(quantise(F.int8, 1.5).relError, 1 / 3); // 1.5 -> 2 (ties to even)
});

test('format table in the chapter', () => {
  const s3 = (x) => Number(x.toPrecision(3));
  const rows = {
    fp32: [3.4e38, 1.18e-38, 1.4e-45, 1.19e-7],
    fp16: [65504, 6.1e-5, 5.96e-8, 9.77e-4],
    bf16: [3.39e38, 1.18e-38, 9.18e-41, 7.81e-3],
    e5m2: [57344, 6.1e-5, 1.53e-5, 0.25],
    e4m3: [448, 0.0156, 0.00195, 0.125],
    e3m2: [28, 0.25, 0.0625, 0.25],
    e2m3: [7.5, 1, 0.125, 0.125],
    e2m1: [6, 1, 0.5, 0.5],
  };
  for (const [id, [max, minN, minS, gap]] of Object.entries(rows)) {
    const s = stats(F[id]);
    assert.equal(s3(s.max), s3(max), `${id} max`);
    assert.equal(s3(s.minNormal), s3(minN), `${id} min normal`);
    assert.equal(Number(s.minSub.toPrecision(id === 'fp32' ? 2 : 3)), minS, `${id} min subnormal`);
    assert.equal(s3(s.gapAtOne), gap, `${id} gap`);
  }
  assert.equal(stats(F.tf32).gapAtOne, 2 ** -10);
  assert.equal(stats(F.tf32).max, stats(F.fp32).max - (2 ** -10 - 2 ** -23) * 2 ** 127);
  // Binades from smallest subnormal to max: E5M2 31.8, E4M3 17.8.
  assert.equal(Number(Math.log2(stats(F.e5m2).max / stats(F.e5m2).minSub).toFixed(1)), 31.8);
  assert.equal(Number(Math.log2(stats(F.e4m3).max / stats(F.e4m3).minSub).toFixed(1)), 17.8);
});

test('bit helpers and display', () => {
  assert.deepEqual(toBits(0x3c, 8), [0, 0, 1, 1, 1, 1, 0, 0]);
  assert.equal(fromBits([1, 0, 1]), 5);
  assert.equal(showValue(65504), '65,504');
  assert.equal(showValue(57344, 2), '57,344');
  assert.equal(showValue(-Infinity), '−∞');
  assert.equal(showValue(2 ** -24), '5.96 × 10^−8');
});

test('multiplier cost scales with the square of the significand', async () => {
  const { SIGNIFICANDS, multiplierCost, significandWidth } = await import('./formatsModel.js');
  assert.deepEqual(SIGNIFICANDS.map((s) => multiplierCost(s.w)), [576, 121, 64, 16, 9, 4]);
  assert.equal(multiplierCost(24) / multiplierCost(8), 9);
  assert.deepEqual(['fp32', 'fp16', 'bf16', 'e4m3', 'e5m2', 'e2m1', 'int8'].map((id) => significandWidth(F[id])), [24, 11, 8, 4, 3, 2, 8]);
});
