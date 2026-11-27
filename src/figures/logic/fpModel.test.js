import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, encode, extremes, hex } from './fpModel.js';

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
const h16 = new Float16Array(1);
const u16 = new Uint16Array(h16.buffer);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const same = (a, b) => (Number.isNaN(a) ? Number.isNaN(b) : Object.is(a, b));

test('FP16 decode agrees with the platform binary16 (Float16Array) for all 65,536 patterns', () => {
  for (let b = 0; b < 65536; b++) {
    u16[0] = b;
    assert.ok(same(decode('fp16', b).value, h16[0]), `0x${b.toString(16)}`);
  }
});

test('BF16 decode equals FP32 of the pattern shifted into the top half, for all 65,536 patterns', () => {
  for (let b = 0; b < 65536; b++) {
    u32[0] = b * 65536;
    assert.ok(same(decode('bf16', b).value, f32[0]), `0x${b.toString(16)}`);
  }
});

test('FP32 decode agrees with Float32Array on 200,000 random patterns and all specials', () => {
  const r = rng(7);
  const pats = [0, 0x80000000, 0x7f800000, 0xff800000, 0x7fc00000, 1, 0x007fffff, 0x00800000, 0x7f7fffff];
  for (let i = 0; i < 200000; i++) pats.push(r());
  for (const b of pats) {
    u32[0] = b;
    assert.ok(same(decode('fp32', b).value, f32[0]), `0x${b.toString(16)}`);
  }
});

test('FP16 encode rounds like Math.f16round (round to nearest, ties to even)', () => {
  const r = rng(3);
  const xs = [0, -0, 1, 2049, 2051, 65504, 65519.99, 65520, 70000, 1e-8, 2 ** -24, 2 ** -25, 3 * 2 ** -26, 0.1, Math.PI, -Math.E];
  for (let i = 0; i < 100000; i++) {
    const mant = r() / 2 ** 32;
    const e = (r() % 40) - 28;
    xs.push((r() & 1 ? -1 : 1) * mant * 2 ** e);
  }
  for (const x of xs) {
    const got = decode('fp16', encode('fp16', x)).value;
    assert.ok(same(got, Math.f16round(x)), `${x}: ${got} vs ${Math.f16round(x)}`);
  }
});

test('BF16 encode of FP32 values matches round-to-nearest-even on the FP32 bits', () => {
  const r = rng(11);
  for (let i = 0; i < 100000; i++) {
    const b = r();
    u32[0] = b;
    const x = f32[0];
    if (!Number.isFinite(x)) continue;
    const lsb = (b >>> 16) & 1;
    const rounded = Math.floor((b + 0x7fff + lsb) / 65536) & 0xffff;
    assert.equal(encode('bf16', x), rounded, `0x${b.toString(16)}`);
  }
});

test('the chapter: pi is 0x40490FDB in FP32, 0x4248 in FP16 and 0x4049 in BF16', () => {
  assert.equal(hex('fp32', encode('fp32', Math.PI)), '0x40490FDB');
  assert.equal(hex('fp16', encode('fp16', Math.PI)), '0x4248');
  assert.equal(hex('bf16', encode('bf16', Math.PI)), '0x4049');
  const p32 = decode('fp32', 0x40490fdb);
  assert.equal(p32.S, 0);
  assert.equal(p32.E, 128);
  assert.equal(p32.F, 0x490fdb);
});

test("the chapter's table of extremes", () => {
  const a = extremes('fp32');
  assert.equal(Number(a.largest.toPrecision(5)), 3.4028e38);
  assert.equal(Number(a.smallestNormal.toPrecision(5)), 1.1755e-38);
  assert.equal(Number(a.smallestSubnormal.toPrecision(5)), 1.4013e-45);
  const h = extremes('fp16');
  assert.equal(h.largest, 65504);
  assert.equal(h.smallestNormal, 2 ** -14);
  assert.equal(h.smallestSubnormal, 2 ** -24);
  assert.equal(h.epsilon, 2 ** -10);
  const b = extremes('bf16');
  assert.equal(Number(b.largest.toPrecision(5)), 3.3895e38);
  assert.equal(b.smallestSubnormal, 2 ** -133);
  assert.equal(b.epsilon, 7.8125e-3);
  assert.deepEqual([a.exactIntegersTo, h.exactIntegersTo, b.exactIntegersTo], [16777216, 2048, 256]);
});

test('FP16 overflow and ties: 65,520 and 70,000 become infinity; 2049 rounds to 2048', () => {
  assert.equal(decode('fp16', encode('fp16', 65520)).kind, 'inf');
  assert.equal(decode('fp16', encode('fp16', 70000)).kind, 'inf');
  assert.equal(decode('fp16', encode('fp16', 65519)).value, 65504);
  assert.equal(decode('fp16', encode('fp16', 2049)).value, 2048);
  assert.equal(decode('fp16', encode('fp16', 2051)).value, 2052);
});
