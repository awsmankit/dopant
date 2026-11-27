// Shared maths for the oscilloscope-style display used by every figure in this folder: screen scales
// from volts/div and time/div, path building with clipping, waveform helpers and a few numeric tools.
import { linear, si } from '../kit/scales.js';

/**
 * Screen geometry of a scope display. The screen is divX by divY divisions; time runs from tLeft for
 * divX × tDiv seconds; volts are centred on vMid with vDiv volts per division.
 */
export function scopeLayout({ x = 0, y = 0, w, h, divX = 10, divY = 8, tDiv, vDiv, tLeft = 0, vMid = 0 }) {
  const t0 = tLeft;
  const t1 = tLeft + divX * tDiv;
  const vMin = vMid - (divY / 2) * vDiv;
  const vMax = vMid + (divY / 2) * vDiv;
  return {
    x, y, w, h, divX, divY, tDiv, vDiv, t0, t1, vMin, vMax,
    tx: linear([t0, t1], [x, x + w]),
    vy: linear([vMin, vMax], [y + h, y]),
  };
}

/** Width of the whole screen in seconds (the "record" the chapter describes). */
export const screenTime = (tDiv, divX = 10) => tDiv * divX;
/** Height of the whole screen in volts. */
export const screenVolts = (vDiv, divY = 8) => vDiv * divY;

/** Samples fn(t) at n+1 evenly spaced points from t0 to t1. */
export function sample(fn, t0, t1, n = 400) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    pts.push([t, fn(t)]);
  }
  return pts;
}

/** SVG path for [[t, v], ...] on a layout. Vertical positions are clamped a little outside the screen. */
export function pathOf(points, L) {
  const lo = L.y - 6;
  const hi = L.y + L.h + 6;
  let d = '';
  for (let i = 0; i < points.length; i++) {
    const px = L.tx(points[i][0]);
    const py = Math.min(hi, Math.max(lo, L.vy(points[i][1])));
    d += `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`;
  }
  return d;
}

/**
 * Logic waveform from a list of levels held for fixed slots: levels[i] holds from t0 + i*slot.
 * Edges are vertical. Returns points for pathOf.
 */
export function digitalPoints(levels, { t0 = 0, slot = 1, high = 1, low = 0, edge = 0 } = {}) {
  const pts = [];
  let prev = null;
  levels.forEach((b, i) => {
    const v = b === null || b === undefined ? null : b ? high : low;
    const ts = t0 + i * slot;
    if (v === null) return;
    if (prev === null) pts.push([ts, v]);
    else if (prev !== v) {
      pts.push([ts, prev]);
      pts.push([ts + edge, v]);
    }
    prev = v;
    pts.push([ts + slot, v]);
  });
  return pts;
}

/** Times where points cross level (linear interpolation), with direction +1 rising, -1 falling. */
export function crossings(points, level) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const [ta, va] = points[i - 1];
    const [tb, vb] = points[i];
    if ((va < level && vb >= level) || (va > level && vb <= level)) {
      const t = ta + ((level - va) * (tb - ta)) / (vb - va);
      out.push({ t, dir: vb > va ? 1 : -1 });
    }
  }
  return out;
}

/** Error function, Abramowitz and Stegun 7.1.26 (absolute error below 1.5e-7). */
export function erf(x) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** 10-90 % rise time of a Gaussian-shaped response with standard deviation sigma: 2 × 1.2816 sigma. */
export const GAUSS_RISE_PER_SIGMA = 2 * 1.2815515655446004;

/** Format a time with an SI prefix and a space: 1.04e-3 -> "1.04 ms". */
export const fmtTime = (s, digits = 3) => si(s, 's', digits);
export const fmtVolt = (v, digits = 3) => si(v, 'V', digits);

/** Label for a scale setting such as 2e-7 -> "200 ns/div". */
export const perDiv = (value, unit) => `${si(value, unit, 3)}/div`;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
