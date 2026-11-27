// Representable values on a stretch of the number line, for the float-number-line figure.
import { FORMATS, decode, encode } from './fpModel.js';

/** Gap between x and the next representable number above it (for positive normal x). */
export function spacing(fmt, x) {
  const f = FORMATS[fmt];
  const e = Math.max(1 - f.bias, Math.floor(Math.log2(x)));
  return 2 ** (e - f.m);
}

/** All positive representable values of a format in [lo, hi] (normal range), in increasing order. */
export function ticksIn(fmt, lo, hi) {
  const out = [];
  let e = Math.floor(Math.log2(lo));
  while (2 ** e <= hi) {
    const step = spacing(fmt, 2 ** e);
    const start = Math.max(2 ** e, Math.ceil(lo / step) * step);
    const end = Math.min(hi, 2 ** (e + 1) - step);
    for (let v = start; v <= end + step * 1e-9; v += step) out.push(v);
    e += 1;
  }
  const max = decode(fmt, encode(fmt, Infinity) - 1).value;
  return out.filter((v) => v <= max);
}

/** x rounded to the format (round to nearest, ties to even). */
export function roundTo(fmt, x) {
  return decode(fmt, encode(fmt, x)).value;
}
