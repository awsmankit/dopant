// IEEE 754 binary32 (FP32), binary16 (FP16) and bfloat16 (BF16) decoding and encoding for the
// fp-bit-layouts figure. Bit patterns are unsigned integers (FP32 up to 2^32 - 1).

export const FORMATS = {
  fp32: { key: 'fp32', name: 'FP32', bits: 32, e: 8, m: 23, bias: 127 },
  fp16: { key: 'fp16', name: 'FP16', bits: 16, e: 5, m: 10, bias: 15 },
  bf16: { key: 'bf16', name: 'BF16', bits: 16, e: 8, m: 7, bias: 127 },
};

/** Split a pattern into its fields. */
export function fields(fmt, bits) {
  const f = FORMATS[fmt];
  const m = 2 ** f.m;
  const F = bits % m;
  const rest = Math.floor(bits / m);
  const E = rest % 2 ** f.e;
  const S = Math.floor(rest / 2 ** f.e) & 1;
  return { S, E, F };
}

export function fromFields(fmt, S, E, F) {
  const f = FORMATS[fmt];
  return (S * 2 ** f.e + E) * 2 ** f.m + F;
}

/**
 * Decode a bit pattern. Returns { S, E, F, kind, value, exp } where kind is 'zero', 'subnormal',
 * 'normal', 'inf' or 'nan', and exp is the unbiased exponent applied (for normal and subnormal values).
 */
export function decode(fmt, bits) {
  const f = FORMATS[fmt];
  const { S, E, F } = fields(fmt, bits);
  const sign = S ? -1 : 1;
  const eMax = 2 ** f.e - 1;
  if (E === eMax) return { S, E, F, kind: F === 0 ? 'inf' : 'nan', value: F === 0 ? sign * Infinity : NaN, exp: null };
  if (E === 0) {
    if (F === 0) return { S, E, F, kind: 'zero', value: S ? -0 : 0, exp: null };
    return { S, E, F, kind: 'subnormal', value: sign * (F / 2 ** f.m) * 2 ** (1 - f.bias), exp: 1 - f.bias };
  }
  return { S, E, F, kind: 'normal', value: sign * (1 + F / 2 ** f.m) * 2 ** (E - f.bias), exp: E - f.bias };
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** FP32 bits of a number, rounded to nearest, ties to even (the hardware conversion). */
export function fp32Bits(x) {
  f32[0] = x;
  return u32[0];
}

/**
 * Encode a number into a 16-bit format with round to nearest, ties to even, directly from the
 * double value (no double rounding through FP32). Overflow gives infinity, as IEEE 754 specifies.
 */
function encode16(fmt, x) {
  const f = FORMATS[fmt];
  const eMax = 2 ** f.e - 1;
  if (Number.isNaN(x)) return fromFields(fmt, 0, eMax, 2 ** (f.m - 1));
  const S = x < 0 || Object.is(x, -0) ? 1 : 0;
  const a = Math.abs(x);
  if (a === Infinity) return fromFields(fmt, S, eMax, 0);
  // largest finite magnitude, and the halfway point to the next (unrepresentable) step
  const maxFinite = (2 - 2 ** -f.m) * 2 ** (eMax - 1 - f.bias);
  if (a >= maxFinite + 2 ** (eMax - 1 - f.bias - f.m - 1)) return fromFields(fmt, S, eMax, 0);
  // find the binade; subnormals share the spacing of the lowest normal binade
  let e = a === 0 ? 1 - f.bias : Math.max(1 - f.bias, Math.floor(Math.log2(a)));
  if (a !== 0 && 2 ** e > a) e -= 1; // guard against log2 rounding
  if (a !== 0 && 2 ** (e + 1) <= a) e += 1;
  e = Math.max(1 - f.bias, e);
  const ulp = 2 ** (e - f.m);
  const q = a / ulp; // exact in double for the ranges involved
  let n = Math.floor(q);
  const rem = q - n;
  if (rem > 0.5 || (rem === 0.5 && n % 2 === 1)) n += 1;
  // n counts ulps from zero in this binade: n = 2^m .. 2^(m+1) for normals (n = 2^(m+1) carries into the next binade)
  const value = n * ulp;
  if (value === 0) return fromFields(fmt, S, 0, 0);
  if (value < 2 ** (1 - f.bias)) return fromFields(fmt, S, 0, n); // subnormal
  let E = Math.round(Math.log2(value));
  if (2 ** E > value) E -= 1;
  const F = value / 2 ** E - 1;
  return fromFields(fmt, S, E + f.bias, Math.round(F * 2 ** f.m));
}

/** Bits of x in the given format (round to nearest, ties to even). */
export function encode(fmt, x) {
  return fmt === 'fp32' ? fp32Bits(x) : encode16(fmt, x);
}

export function hex(fmt, bits) {
  return `0x${bits.toString(16).toUpperCase().padStart(FORMATS[fmt].bits / 4, '0')}`;
}

/** Extreme values of a format, computed from its field widths (the chapter's table). */
export function extremes(fmt) {
  const f = FORMATS[fmt];
  const eMax = 2 ** f.e - 2 - f.bias;
  return {
    largest: (2 - 2 ** -f.m) * 2 ** eMax,
    smallestNormal: 2 ** (1 - f.bias),
    smallestSubnormal: 2 ** (1 - f.bias - f.m),
    epsilon: 2 ** -f.m,
    exactIntegersTo: 2 ** (f.m + 1),
  };
}

/** A readable string for a decoded value: exact where it is short, otherwise 8 significant digits. */
export function showValue(v) {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return '+∞';
  if (v === -Infinity) return '−∞';
  if (Object.is(v, -0)) return '−0';
  const s = String(v);
  if (s.length <= 20 && !s.includes('e')) return s.replace('-', '−');
  return v.toExponential(7).replace('-', '−').replace('e', ' × 10^').replace('+', '');
}
