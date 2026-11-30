import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT_BY_ID as F, decode, encode, stats } from '../ai/formatsModel.js';
import {
  E4M3,
  E5M2,
  roundHalfEven,
  fp8Code,
  fp8Census,
  FLOATS,
  gapAt,
  roundFloat,
  roundBf16ViaFp32,
  runningSum,
  int8DotTermsSafe,
  quantizeAsym,
  quantizeSym,
  EXAMPLE,
  SMALL,
  rms,
  int8Blocks,
  mxfp4Block,
  outlierExperiment,
  weightGB,
  mxBitsPerElement,
} from './numericsModel.js';

const r3 = (x) => Number(x.toPrecision(3));
const dec = (f, b) => decode(f, b).value;
const enc = (f, x) => dec(f, encode(f, x));

test('round half to even', () => {
  assert.deepEqual([0.5, 1.5, 2.5, -0.5, -1.5, 2.4, 2.6, 59.21].map(roundHalfEven), [0, 2, 2, 0, -2, 2, 3, 59]);
});

test('FP8 E4M3: every landmark in Table 1 of the FP8 paper', () => {
  assert.equal(dec(E4M3, 0x7e), 448); // S.1111.110 = 1.75 × 2^8
  assert.equal(dec(E4M3, 0xfe), -448);
  assert.ok(Number.isNaN(dec(E4M3, 0x7f))); // S.1111.111 is the only NaN
  assert.ok(Number.isNaN(dec(E4M3, 0xff)));
  assert.equal(dec(E4M3, 0x78), 256); // S.1111.000 is a normal number, not infinity
  assert.equal(dec(E4M3, 0x77), 240); // the largest value an IEEE-style E4M3 would have had
  assert.equal(dec(E4M3, 0x38), 1);
  assert.equal(dec(E4M3, 0x39), 1.125);
  assert.equal(dec(E4M3, 0x08), 2 ** -6); // min normal
  assert.equal(dec(E4M3, 0x07), 0.875 * 2 ** -6); // max subnormal
  assert.equal(dec(E4M3, 0x01), 2 ** -9); // min subnormal
  assert.equal(dec(E4M3, 0x00), 0);
  assert.ok(Object.is(dec(E4M3, 0x80), -0));
  // The seven magnitudes the extension buys: 256 .. 448 in steps of 32.
  assert.deepEqual([0x78, 0x79, 0x7a, 0x7b, 0x7c, 0x7d, 0x7e].map((b) => dec(E4M3, b)), [256, 288, 320, 352, 384, 416, 448]);
  assert.deepEqual(fp8Census(E4M3), { zero: 2, subnormal: 14, normal: 238, infinity: 0, NaN: 2 });
  assert.equal(fp8Code(E4M3, 0x7e).fields, '0.1111.110');
  assert.equal(fp8Code(E4M3, 0x7e).hex, '0x7E');
  assert.ok(fp8Code(E4M3, 0x7e).isMax);
  assert.equal(Number(Math.log2(448 / 2 ** -9).toFixed(1)), 17.8);
});

test('FP8 E4M3 encoding: rounding, ties, saturation and underflow', () => {
  assert.equal(encode(E4M3, 448), 0x7e);
  assert.equal(enc(E4M3, 300), 288); // 12 below vs 20 above
  assert.equal(enc(E4M3, 304), 320); // tie between 288 (mantissa 001) and 320 (010): even wins
  assert.equal(enc(E4M3, 463), 448);
  assert.equal(encode(E4M3, 500), 0x7e); // saturates
  assert.equal(encode(E4M3, -1000), 0xfe);
  assert.equal(enc(E4M3, 2 ** -10), 0); // half the smallest subnormal: tie to even (zero)
  assert.equal(enc(E4M3, 1.5 * 2 ** -10), 2 ** -9);
  assert.equal(enc(E4M3, 1.0625), 1); // tie between 1 and 1.125
});

test('FP8 E5M2: every landmark in Table 1 of the FP8 paper', () => {
  assert.equal(dec(E5M2, 0x7b), 57344); // S.11110.11 = 1.75 × 2^15
  assert.equal(dec(E5M2, 0x7c), Infinity); // S.11111.00
  assert.equal(dec(E5M2, 0xfc), -Infinity);
  for (const b of [0x7d, 0x7e, 0x7f, 0xfd, 0xfe, 0xff]) assert.ok(Number.isNaN(dec(E5M2, b)));
  assert.equal(dec(E5M2, 0x3c), 1);
  assert.equal(dec(E5M2, 0x3d), 1.25);
  assert.equal(dec(E5M2, 0x04), 2 ** -14); // min normal
  assert.equal(dec(E5M2, 0x03), 0.75 * 2 ** -14); // max subnormal
  assert.equal(dec(E5M2, 0x01), 2 ** -16); // min subnormal
  assert.deepEqual(fp8Census(E5M2), { zero: 2, subnormal: 6, normal: 240, infinity: 2, NaN: 6 });
  assert.equal(fp8Code(E5M2, 0x7b).fields, '0.11110.11');
  assert.equal(encode(E5M2, 57344), 0x7b);
  assert.equal(encode(E5M2, 70000), 0x7b); // saturating conversion
  assert.equal(enc(E5M2, 2 ** -17), 0);
  assert.equal(Number(Math.log2(57344 / 2 ** -16).toFixed(1)), 31.8);
});

test('maxima of the wider formats and INT8', () => {
  assert.equal(stats(F.fp32).max, (2 - 2 ** -23) * 2 ** 127);
  assert.equal(r3(stats(F.fp32).max), 3.4e38);
  assert.equal(stats(F.fp16).max, 65504);
  assert.equal(stats(F.bf16).max, (2 - 2 ** -7) * 2 ** 127);
  assert.equal(r3(stats(F.bf16).max), 3.39e38);
  assert.equal(stats(F.int8).max, 127);
  assert.equal(dec(F.int8, 0x80), -128);
  assert.equal(dec(F.int8, 0xff), -1);
  assert.equal(encode(F.int8, 200), 0x7f);
  assert.equal(encode(F.int8, -200), 0x80);
  // The fast rounding used for running sums agrees with the shared bit-level model at the maxima.
  assert.equal(roundFloat(FLOATS.fp16, 65504), stats(F.fp16).max);
  assert.equal(roundFloat(FLOATS.bf16, stats(F.bf16).max), stats(F.bf16).max);
  assert.equal(roundFloat(FLOATS.bf16, 3.4e38), Infinity);
});

test('round to FP16 matches IEEE binary16 (Math.f16round), including the edges', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = 0; i < 20000; i++) {
    const x = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 16 - 9);
    assert.equal(roundFloat(FLOATS.fp16, x), Math.f16round(x), `x = ${x}`);
  }
  const h = (x) => roundFloat(FLOATS.fp16, x);
  assert.equal(h(65504), 65504);
  assert.equal(h(65519.99), 65504);
  assert.equal(h(65520), Infinity);
  assert.equal(h(-70000), -Infinity);
  assert.equal(h(2 ** -24), 2 ** -24);
  assert.equal(h(2 ** -25), 0); // tie to even
  assert.equal(h(1.5 * 2 ** -25), 2 ** -24);
  assert.equal(h(2049), 2048);
  assert.equal(h(257), 257);
  assert.equal(h(1e-9), 0);
  assert.equal(h(0.1), 0.0999755859375);
});

test('round to BF16: direct and via FP32 agree, chapter values', () => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = 0; i < 5000; i++) {
    const x = Math.fround((rnd() - 0.5) * 10 ** Math.floor(rnd() * 60 - 30));
    assert.equal(roundFloat(FLOATS.bf16, x), roundBf16ViaFp32(x), `x = ${x}`);
  }
  const b = (x) => roundFloat(FLOATS.bf16, x);
  assert.equal(b(70000), 70144);
  assert.equal(b(257), 256);
  assert.equal(r3(b(1e-9)), 9.97e-10);
  assert.ok(Math.abs(b(1e-9) / 1e-9 - 1) < 0.004);
  assert.equal(gapAt(FLOATS.bf16, 70000), 512);
  assert.equal(gapAt(FLOATS.bf16, 300), 2);
  assert.equal(gapAt(FLOATS.fp16, 300), 0.25);
  assert.equal(gapAt(FLOATS.fp16, 256), 0.25);
  assert.equal(gapAt(FLOATS.fp16, 255.9), 0.125);
  assert.equal(gapAt(FLOATS.bf16, 32), 0.25);
  assert.equal(gapAt(FLOATS.fp16, 2048), 2);
  assert.equal(gapAt(FLOATS.fp16, 1e-6), 2 ** -24);
});

test('adding 0.1 ten thousand times: the chapter script outputs', () => {
  const run = (input, acc) => runningSum({ inc: 0.1, steps: 10000, input, acc });
  const h = run('fp16', 'fp16');
  assert.equal(h.sums[10000], 256);
  assert.equal(h.stalledAt, 256);
  assert.equal(h.stall, 2208); // Python's loop index 2207 is the 2,208th addition
  const b = run('bf16', 'bf16');
  assert.equal(b.sums[10000], 32);
  assert.equal(b.stalledAt, 32);
  assert.equal(b.stall, 277);
  assert.equal(run('fp32', 'fp32').sums[10000].toFixed(4), '999.9029');
  assert.equal(run('fp32', 'fp32').stall, null);
  assert.equal(run('fp16', 'fp32').sums[10000].toFixed(4), '999.7559');
  // The stall is where half the gap exceeds the number added: 0.125 > 0.1 at 256 in FP16.
  assert.ok(gapAt(FLOATS.fp16, 256) / 2 > 0.1 && gapAt(FLOATS.fp16, 255) / 2 < 0.1);
});

test('INT8 dot products: accumulator width', () => {
  assert.equal(int8DotTermsSafe(32), 131071);
  assert.equal(int8DotTermsSafe(24), 511);
  assert.equal(int8DotTermsSafe(16), 1); // two worst-case products (2 × 16,384) already overflow
  assert.ok(8192 * 16384 <= 2 ** 31 - 1);
});

test('quantizing the six-value example by hand', () => {
  const a = quantizeAsym(EXAMPLE);
  assert.equal(r3(a.S), 0.0105);
  assert.equal(a.S.toFixed(6), '0.010471');
  assert.equal(a.Z, 59);
  assert.deepEqual(a.q, [0, 59, 89, 177, 255, 133]);
  assert.equal(a.dq[3].toFixed(4), '1.2355');
  assert.equal(a.dq[1], 0); // real zero is exact
  assert.equal(a.maxErr.toFixed(4), '0.0048');
  assert.ok(a.maxErr <= a.S / 2);
  const s = quantizeSym(EXAMPLE);
  assert.equal(s.S.toFixed(6), '0.016142');
  assert.deepEqual(s.q, [-38, 0, 19, 77, 127, 48]);
  assert.equal(s.maxErr.toFixed(4), '0.0066');
  assert.ok(s.maxErr <= s.S / 2);
  assert.equal(Math.round((s.S / a.S - 1) * 100), 54);
  // All-positive data: the asymmetric range still includes zero.
  const p = quantizeAsym([0.5, 1, 2]);
  assert.equal(p.Z, 0);
  assert.equal(p.dq[2], 2);
  // Clamping: symmetric never uses -128.
  assert.equal(Math.min(...quantizeSym([-1, 0.2]).q), -127);
});

test('one outlier in a block of 32: the chapter experiment', () => {
  assert.equal(SMALL.length, 31);
  assert.equal(Math.min(...SMALL).toFixed(1), '-0.6');
  assert.equal(Math.max(...SMALL).toFixed(1), '0.6');
  const e = outlierExperiment(40);
  assert.equal(e.smallRms.toFixed(3), '0.379');
  const [a, b, c] = e.schemes.map((s) => s.rms.toFixed(3));
  assert.deepEqual([a, b, c], ['0.088', '0.040', '0.379']);
  const m = mxfp4Block([...SMALL, 40]);
  assert.equal(m.X, 8);
  assert.equal(m.dq[31], 32); // 40 / 8 = 5, a tie between 4 and 6, goes to 4 (even mantissa)
  assert.ok(m.dq.slice(0, 31).every((v) => v === 0));
  const clean = mxfp4Block([...SMALL, 0.6]);
  assert.equal(clean.X, 0.125);
  assert.equal(rms(clean.dq.slice(0, 31), SMALL).toFixed(3), '0.047');
  assert.equal(int8Blocks([...SMALL, 40], 32).scales[0], 40 / 127);
  // With no outlier the single INT8 scale is fine again.
  assert.ok(outlierExperiment(0.6).schemes[0].rms < 0.003);
});

test('memory for weights, and MX overhead', () => {
  assert.deepEqual([32, 16, 8, 4].map((bits) => weightGB(6.44e9, bits).toFixed(2)), ['25.76', '12.88', '6.44', '3.22']);
  assert.equal(mxBitsPerElement(4), 4.25);
  assert.equal(mxBitsPerElement(8), 8.25);
  assert.equal(weightGB(6.44e9, 4.25).toFixed(2), '3.42');
  assert.equal(weightGB(70e9, 16), 140);
  assert.equal(weightGB(70e9, mxBitsPerElement(4)).toFixed(1), '37.2');
  assert.equal(weightGB(70e9, mxBitsPerElement(4, 16)).toFixed(1), '39.4');
});

test('loss scaling a tiny gradient in FP16', () => {
  const h = (x) => roundFloat(FLOATS.fp16, x);
  assert.equal(h(3e-9), 0);
  const scaled = h(3e-9 * 1024);
  assert.equal(scaled, 52 * 2 ** -24);
  assert.equal(r3(scaled), 3.1e-6);
  assert.equal(r3(scaled / 1024), 3.03e-9);
  assert.equal(((scaled / 1024 / 3e-9 - 1) * 100).toFixed(1), '0.9');
  assert.equal((65504 / 1024).toFixed(2), '63.97');
  assert.ok(0.5 / ((3e-9 * 512) / 2 ** -24) > 0.01); // 512 cannot guarantee 1 %
});
