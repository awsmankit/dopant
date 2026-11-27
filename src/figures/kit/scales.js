// Small, tested scale helpers for SVG plots (no dependencies).

export function linear([d0, d1], [r0, r1]) {
  const k = (r1 - r0) / (d1 - d0);
  const f = (x) => r0 + (x - d0) * k;
  f.invert = (y) => d0 + (y - r0) / k;
  f.domain = [d0, d1];
  f.range = [r0, r1];
  return f;
}

export function log10([d0, d1], [r0, r1]) {
  if (d0 <= 0 || d1 <= 0) throw new RangeError('log scale needs a positive domain');
  const l0 = Math.log10(d0);
  const l1 = Math.log10(d1);
  const k = (r1 - r0) / (l1 - l0);
  const f = (x) => r0 + (Math.log10(x) - l0) * k;
  f.invert = (y) => 10 ** (l0 + (y - r0) / k);
  f.domain = [d0, d1];
  f.range = [r0, r1];
  return f;
}

/** "Nice" linear ticks: about `count` ticks at 1, 2 or 5 × 10^n spacing. */
export function niceTicks(min, max, count = 5) {
  if (max === min) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => raw <= s);
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 1e-9; v += step) ticks.push(Number(v.toPrecision(12)));
  return ticks;
}

/** Decade ticks for a log axis: 1, 10, 100, ... within [min, max]. */
export function decadeTicks(min, max) {
  const ticks = [];
  for (let e = Math.ceil(Math.log10(min)); e <= Math.floor(Math.log10(max)); e++) ticks.push(10 ** e);
  return ticks;
}

/** Engineering formatting with SI prefixes: 0.0042 -> "4.2 m", 22000 -> "22 k". */
export function si(value, unit = '', digits = 3) {
  if (value === 0) return `0 ${unit}`.trim();
  if (!Number.isFinite(value)) return `${value}`;
  const prefixes = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T', 15: 'P' };
  const exp = Math.max(-15, Math.min(15, Math.floor(Math.log10(Math.abs(value)) / 3) * 3));
  const scaled = value / 10 ** exp;
  return `${Number(scaled.toPrecision(digits))} ${prefixes[exp]}${unit}`.trim();
}
