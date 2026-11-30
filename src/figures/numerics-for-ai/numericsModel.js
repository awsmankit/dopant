// Maths for the numerics-for-ai lessons. Bit-level encode and decode come from the shared, tested
// ../ai/formatsModel.js; this module adds what the new drawings need: the FP8 code charts, fast
// round-to-nearest-even into FP16, BF16 and FP32 for the long running sums, 8-bit quantization with a
// scale and zero point, the outlier-in-a-block experiment, and memory and accumulator arithmetic.
// numericsModel.test.js checks it against hand-worked values and the numbers printed in the chapter.

import { FORMAT_BY_ID, decode, encode, stats } from '../ai/formatsModel.js';

export const E4M3 = FORMAT_BY_ID.e4m3;
export const E5M2 = FORMAT_BY_ID.e5m2;
export const E2M1 = FORMAT_BY_ID.e2m1;

const pow2 = (k) => 2 ** k;

/** Round half to even, like Python's round() and the IEEE default. */
export function roundHalfEven(q) {
  const f = Math.floor(q);
  const d = q - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

// ---------------------------------------------------------------- FP8 code chart

/** One FP8 byte decoded in a format: its fields as text, kind and value. */
export function fp8Code(f, byte) {
  const d = decode(f, byte);
  const b = byte.toString(2).padStart(8, '0');
  const fields = `${b[0]}.${b.slice(1, 1 + f.e)}.${b.slice(1 + f.e)}`;
  const max = stats(f).max;
  return {
    byte,
    hex: `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`,
    fields,
    kind: d.kind,
    value: d.value,
    E: d.E,
    F: d.F,
    exp: d.exp,
    isMax: Math.abs(d.value) === max,
  };
}

/** How the 256 codes of an FP8 format are spent. */
export function fp8Census(f) {
  const out = { zero: 0, subnormal: 0, normal: 0, infinity: 0, NaN: 0 };
  for (let b = 0; b < 256; b++) out[decode(f, b).kind]++;
  return out;
}

// ---------------------------------------------------------------- rounding into a float format

export const FLOATS = {
  fp32: { id: 'fp32', name: 'FP32', m: 23, emin: -126, emax: 127 },
  fp16: { id: 'fp16', name: 'FP16', m: 10, emin: -14, emax: 15 },
  bf16: { id: 'bf16', name: 'BF16', m: 7, emin: -126, emax: 127 },
};

/** Exponent of the binade holding |x| (x > 0), robust at exact powers of two. */
function binade(a) {
  let e = Math.floor(Math.log2(a));
  if (pow2(e) > a) e -= 1;
  else if (pow2(e + 1) <= a) e += 1;
  return e;
}

/** Gap between neighbouring values of a float format at magnitude x (subnormal spacing below the normals). */
export function gapAt(fmt, x) {
  const a = Math.abs(x);
  const e = a === 0 ? fmt.emin : Math.max(binade(a), fmt.emin);
  return pow2(e - fmt.m);
}

/**
 * Round x to the nearest value of an IEEE-style binary format (ties to even), with gradual underflow
 * and overflow to infinity from the halfway point above the largest value. FP32 uses Math.fround.
 */
export function roundFloat(fmt, x) {
  if (fmt.id === 'fp32') return Math.fround(x);
  if (!Number.isFinite(x) || x === 0) return x;
  const a = Math.abs(x);
  const q = gapAt(fmt, a);
  const r = roundHalfEven(a / q) * q;
  const max = (2 - pow2(-fmt.m)) * pow2(fmt.emax);
  if (r > max) return Math.sign(x) * Infinity; // r > max only when a is at or above max + gap/2
  return Math.sign(x) * r;
}

/** BF16 as the hardware usually makes it: round FP32 to its top 16 bits (ties to even). */
export function roundBf16ViaFp32(x) {
  const dv = new DataView(new ArrayBuffer(4));
  dv.setFloat32(0, x);
  const b = dv.getUint32(0);
  const lo = b & 0xffff;
  let hi = b >>> 16;
  if (lo > 0x8000 || (lo === 0x8000 && hi & 1)) hi += 1;
  dv.setUint32(0, (hi << 16) >>> 0);
  return dv.getFloat32(0);
}

const ROUND = {
  fp32: (x) => Math.fround(x),
  fp16: (x) => roundFloat(FLOATS.fp16, x),
  bf16: roundBf16ViaFp32,
};

// ---------------------------------------------------------------- running sums

/** The four ways of summing the same numbers that the accumulator drawing plots. */
export const SUMS = [
  { id: 'fp16', label: 'FP16 numbers, FP16 sum', input: 'fp16', acc: 'fp16' },
  { id: 'bf16', label: 'BF16 numbers, BF16 sum', input: 'bf16', acc: 'bf16' },
  { id: 'mixed', label: 'FP16 numbers, FP32 sum', input: 'fp16', acc: 'fp32' },
  { id: 'fp32', label: 'FP32 numbers, FP32 sum', input: 'fp32', acc: 'fp32' },
];

/**
 * Add `inc` to a running sum `steps` times, rounding the input and every partial sum to the given
 * formats. Returns the sums after 0..steps additions and the first addition that changed nothing.
 */
export function runningSum({ inc = 0.1, steps = 10000, input, acc }) {
  const x = ROUND[input](inc);
  const r = ROUND[acc];
  const sums = new Float64Array(steps + 1);
  let s = 0;
  let stall = null;
  for (let i = 1; i <= steps; i++) {
    const n = r(s + x);
    if (n === s && stall === null) stall = i;
    s = n;
    sums[i] = s;
  }
  return { sums, stall, stalledAt: stall === null ? null : sums[stall], input: x };
}

/** Worst-case terms an n-bit signed accumulator can hold for products of two INT8 values (|p| ≤ 128 × 128). */
export const int8DotTermsSafe = (accBits) => Math.floor((pow2(accBits - 1) - 1) / (128 * 128));

// ---------------------------------------------------------------- 8-bit quantization

/**
 * Asymmetric (affine) quantization to unsigned 8-bit codes, r = S × (q − Z), as in Jacob et al.
 * The range is widened to include 0 so that zero is exactly representable.
 */
export function quantizeAsym(xs, bits = 8) {
  const qmax = pow2(bits) - 1;
  const lo = Math.min(0, ...xs);
  const hi = Math.max(0, ...xs);
  const S = (hi - lo) / qmax || 1;
  const Z = Math.max(0, Math.min(qmax, roundHalfEven(-lo / S)));
  const q = xs.map((v) => Math.max(0, Math.min(qmax, roundHalfEven(v / S) + Z)));
  const dq = q.map((qi) => S * (qi - Z));
  return finish({ scheme: 'asym', S, Z, qmin: 0, qmax, lo, hi, q, dq }, xs);
}

/** Symmetric quantization to signed 8-bit codes −127..127 with zero point 0. */
export function quantizeSym(xs, bits = 8) {
  const qmax = pow2(bits - 1) - 1;
  const amax = Math.max(...xs.map(Math.abs));
  const S = amax / qmax || 1;
  const q = xs.map((v) => Math.max(-qmax, Math.min(qmax, roundHalfEven(v / S))));
  const dq = q.map((qi) => S * qi);
  return finish({ scheme: 'sym', S, Z: 0, qmin: -qmax, qmax, lo: -amax, hi: amax, q, dq }, xs);
}

function finish(r, xs) {
  const err = r.dq.map((d, i) => d - xs[i]);
  return { ...r, err, maxErr: Math.max(...err.map(Math.abs)) };
}

/** The six numbers of the chapter's worked example. */
export const EXAMPLE = [-0.62, 0.0, 0.31, 1.24, 2.05, 0.77];

// ---------------------------------------------------------------- one outlier in a block of 32

/** The 31 small values of the experiment: 0.1 × ((7i mod 13) − 6), from −0.6 to 0.6. */
export const SMALL = Array.from({ length: 31 }, (_, i) => 0.1 * (((i * 7) % 13) - 6));

export const rms = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - (b ? b[i] : 0)) ** 2, 0) / a.length);

/** INT8 symmetric quantization with one scale per `block` values. */
export function int8Blocks(values, block) {
  const out = [];
  const scales = [];
  for (let i = 0; i < values.length; i += block) {
    const b = values.slice(i, i + block);
    const s = Math.max(...b.map(Math.abs)) / 127;
    scales.push(s);
    for (const t of b) out.push(s * Math.max(-127, Math.min(127, roundHalfEven(t / s))));
  }
  return { dq: out, scales };
}

/**
 * One MXFP4 block (OCP MX v1.0 example conversion): shared power-of-two scale
 * X = 2^(floor(log2 max|v|) − 2), where 2 is the exponent of FP4 E2M1's largest normal (6 = 1.5 × 2²);
 * each element v / X is rounded to E2M1 with ties to even and saturated at ±6.
 */
export function mxfp4Block(values) {
  const amax = Math.max(...values.map(Math.abs));
  const sharedExp = binade(amax) - 2;
  const X = pow2(sharedExp);
  const dq = values.map((v) => X * decode(E2M1, encode(E2M1, v / X)).value);
  return { dq, X, sharedExp };
}

/** The block experiment for a given outlier value: errors on the 31 small values for each scheme. */
export function outlierExperiment(outlier) {
  const v = [...SMALL, outlier];
  const a = int8Blocks(v, 32);
  const b = int8Blocks(v, 8);
  const c = mxfp4Block(v);
  const small = (dq) => dq.slice(0, 31);
  return {
    values: v,
    smallRms: rms(SMALL),
    schemes: [
      { id: 'int8-32', label: 'INT8, one scale for all 32', dq: a.dq, rms: rms(small(a.dq), SMALL), note: `step ${fmtSig(a.scales[0])}` },
      { id: 'int8-8', label: 'INT8, one scale per 8', dq: b.dq, rms: rms(small(b.dq), SMALL), note: `last block's step ${fmtSig(b.scales[3])}` },
      { id: 'mxfp4', label: 'MXFP4, one power-of-two scale for 32', dq: c.dq, rms: rms(small(c.dq), SMALL), note: `X = ${fmtSig(c.X)}` },
    ],
  };
}

const fmtSig = (x) => String(Number(x.toPrecision(3)));

// ---------------------------------------------------------------- memory

/** Gigabytes of weights for `params` parameters at `bits` per element (MXFP4: 4 + 8/32 = 4.25). */
export const weightGB = (params, bits) => (params * bits) / 8 / 1e9;
export const mxBitsPerElement = (elemBits, block = 32, scaleBits = 8) => elemBits + scaleBits / block;
