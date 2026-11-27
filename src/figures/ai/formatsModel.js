// Bit-level models of the number formats in the numerics-for-ai chapter. Every value a figure shows is
// decoded from a bit pattern here; formatsModel.test.js checks the encodings against IEEE 754 (FP32,
// FP16, and through FP32 also BF16 and TF32) and the OCP 8-bit and microscaling specifications.
//
// specials: 'ieee'  - top exponent code is infinity (mantissa 0) or NaN (FP32, TF32, FP16, BF16, E5M2)
//           'fn'    - no infinities; only S.1111.111 is NaN (FP8 E4M3)
//           'none'  - no infinities or NaNs at all (FP6, FP4)

export const FORMATS = [
  { id: 'fp32', name: 'FP32', e: 8, m: 23, bias: 127, specials: 'ieee', container: 32 },
  { id: 'tf32', name: 'TF32', e: 8, m: 10, bias: 127, specials: 'ieee', container: 32, note: '19 bits used inside a 32-bit FP32 register' },
  { id: 'fp16', name: 'FP16', e: 5, m: 10, bias: 15, specials: 'ieee' },
  { id: 'bf16', name: 'BF16', e: 8, m: 7, bias: 127, specials: 'ieee' },
  { id: 'e5m2', name: 'FP8 E5M2', e: 5, m: 2, bias: 15, specials: 'ieee' },
  { id: 'e4m3', name: 'FP8 E4M3', e: 4, m: 3, bias: 7, specials: 'fn' },
  { id: 'e3m2', name: 'FP6 E3M2', e: 3, m: 2, bias: 3, specials: 'none' },
  { id: 'e2m3', name: 'FP6 E2M3', e: 2, m: 3, bias: 1, specials: 'none' },
  { id: 'e2m1', name: 'FP4 E2M1', e: 2, m: 1, bias: 1, specials: 'none' },
  { id: 'int8', name: 'INT8', int: true, bits: 8 },
];
export const FORMAT_BY_ID = Object.fromEntries(FORMATS.map((f) => [f.id, f]));

export const bitWidth = (f) => (f.int ? f.bits : 1 + f.e + f.m);
const pow2 = (k) => 2 ** k;

/** Decode an unsigned bit pattern (integer, MSB = sign) into its value and fields. */
export function decode(f, bits) {
  if (f.int) {
    const v = bits >= 128 ? bits - 256 : bits;
    return { value: v, kind: v === 0 ? 'zero' : 'integer', sign: bits >= 128 ? 1 : 0 };
  }
  const { e, m, bias } = f;
  const sign = Math.floor(bits / pow2(e + m)) & 1;
  const E = Math.floor(bits / pow2(m)) % pow2(e);
  const F = bits % pow2(m);
  const s = sign ? -1 : 1;
  const top = pow2(e) - 1;
  if (f.specials === 'ieee' && E === top) {
    return F === 0 ? { value: s * Infinity, kind: 'infinity', sign, E, F } : { value: NaN, kind: 'NaN', sign, E, F };
  }
  if (f.specials === 'fn' && E === top && F === pow2(m) - 1) return { value: NaN, kind: 'NaN', sign, E, F };
  if (E === 0) {
    const value = s * pow2(1 - bias) * (F / pow2(m));
    return { value, kind: F === 0 ? 'zero' : 'subnormal', sign, E, F, exp: 1 - bias, significand: F / pow2(m) };
  }
  return { value: s * pow2(E - bias) * (1 + F / pow2(m)), kind: 'normal', sign, E, F, exp: E - bias, significand: 1 + F / pow2(m) };
}

/** Bit pattern from fields. */
export const compose = (f, sign, E, F) => sign * pow2(f.e + f.m) + E * pow2(f.m) + F;

/** Largest finite pattern, smallest normal, smallest subnormal, 1.0 and the next value after 1.0. */
export function landmarks(f) {
  if (f.int) return { max: 127, one: 1, next: 2 };
  const top = pow2(f.e) - 1;
  const maxBits =
    f.specials === 'ieee' ? compose(f, 0, top - 1, pow2(f.m) - 1) : f.specials === 'fn' ? compose(f, 0, top, pow2(f.m) - 2) : compose(f, 0, top, pow2(f.m) - 1);
  const oneBits = compose(f, 0, f.bias, 0);
  return { maxBits, minNormalBits: compose(f, 0, 1, 0), minSubBits: 1, oneBits, nextBits: oneBits + 1 };
}

/** Summary numbers for a format, decoded from its landmark patterns. */
export function stats(f) {
  if (f.int) return { max: 127, minNormal: null, minSub: null, gapAtOne: 1 };
  const L = landmarks(f);
  const val = (b) => decode(f, b).value;
  return { max: val(L.maxBits), minNormal: val(L.minNormalBits), minSub: val(L.minSubBits), gapAtOne: val(L.nextBits) - 1 };
}

const roundHalfEven = (q) => {
  const r = Math.round(q);
  return Math.abs(q - Math.trunc(q)) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};

/**
 * Encode a number with round-to-nearest, ties to even. Formats with infinities (FP32, TF32, FP16,
 * BF16) overflow to infinity; the 8-bit and smaller formats saturate to their largest finite value,
 * the conversion the FP8 paper recommends. INT8 rounds and clamps to -128 .. 127 (scale 1).
 */
export function encode(f, x) {
  if (f.int) {
    if (Number.isNaN(x)) return 0;
    const v = Math.max(-128, Math.min(127, roundHalfEven(x)));
    return v < 0 ? v + 256 : v;
  }
  const { e, m, bias } = f;
  const top = pow2(e) - 1;
  if (Number.isNaN(x)) return f.specials === 'none' ? 0 : f.specials === 'fn' ? compose(f, 0, top, pow2(m) - 1) : compose(f, 0, top, pow2(m) - 1);
  const sign = x < 0 || Object.is(x, -0) ? 1 : 0;
  const a = Math.abs(x);
  const saturate = f.id !== 'fp32' && f.id !== 'tf32' && f.id !== 'fp16' && f.id !== 'bf16';
  const L = landmarks(f);
  const maxVal = decode(f, L.maxBits).value;
  const overflow = () => (saturate ? L.maxBits + sign * pow2(e + m) : compose(f, sign, top, 0));
  if (a === Infinity) return overflow();
  if (a === 0) return compose(f, sign, 0, 0);
  const emin = 1 - bias;
  const ex = Math.max(Math.floor(Math.log2(a)), emin);
  const q = pow2(ex - m); // spacing of representable values in this binade
  let r = roundHalfEven(a / q) * q;
  if (r > maxVal) {
    if (saturate) return overflow();
    // IEEE: round to infinity only from the midpoint between max and 2^(emax+1) upwards
    const emaxQ = pow2(top - 1 - bias - m);
    return a >= maxVal + emaxQ / 2 ? overflow() : L.maxBits + sign * pow2(e + m);
  }
  if (r === 0) return compose(f, sign, 0, 0);
  let E = Math.floor(Math.log2(r));
  if (E < emin) return compose(f, sign, 0, Math.round(r / pow2(emin - m))); // subnormal
  // guard against log2 rounding just below an exact power of two
  if (pow2(E + 1) <= r) E += 1;
  const F = Math.round((r / pow2(E) - 1) * pow2(m));
  return compose(f, sign, E + bias, F);
}

/** Every non-negative finite value of a small format, ascending (for number lines). */
export function positiveValues(f) {
  const n = pow2(bitWidth(f) - 1);
  const out = [];
  for (let b = 1; b < n; b++) {
    const d = decode(f, b);
    if (Number.isFinite(d.value) && d.value > 0) out.push(d.value);
  }
  return out.sort((p, q) => p - q);
}

/** Nearest representable value to x (for x within the format's range) and its relative error. */
export function quantise(f, x) {
  const v = decode(f, encode(f, x)).value;
  return { value: v, relError: x === 0 ? 0 : Math.abs(v - x) / Math.abs(x) };
}

/** Bits of a pattern, MSB first, as an array of 0/1. */
export const toBits = (bits, width) => Array.from({ length: width }, (_, i) => Math.floor(bits / pow2(width - 1 - i)) & 1);
export const fromBits = (arr) => arr.reduce((acc, b) => acc * 2 + b, 0);

/** Short engineering string for a format value: exact for small numbers, 3-4 significant digits otherwise. */
export function showValue(v, digits = 6) {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return '+∞';
  if (v === -Infinity) return '−∞';
  if (v === 0) return Object.is(v, -0) ? '−0' : '0';
  const a = Math.abs(v);
  if (Number.isInteger(v) && a < 1e6) return v.toLocaleString('en-US').replace('-', '−');
  const s = a >= 1e5 || a < 1e-3 ? v.toExponential(Math.min(digits, 3) - 1).replace('e+', 'e') : String(Number(v.toPrecision(digits)));
  return s.replaceAll('-', '−').replace(/e(−?\d+)/, ' × 10^$1');
}

/** Significand widths including the hidden 1 (integers: their width) and the first-order multiplier cost w^2. */
export const SIGNIFICANDS = [
  { id: 'fp32', label: 'FP32', w: 24 },
  { id: 'fp16', label: 'FP16', w: 11 },
  { id: 'bf16', label: 'BF16 / INT8', w: 8 },
  { id: 'e4m3', label: 'E4M3 / INT4', w: 4 },
  { id: 'e5m2', label: 'E5M2', w: 3 },
  { id: 'fp4', label: 'FP4', w: 2 },
];
export const multiplierCost = (w) => w * w;
/** Significand width from a format: mantissa bits + 1 for floats. */
export const significandWidth = (f) => (f.int ? f.bits : f.m + 1);
