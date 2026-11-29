// Layout and sampling for the voltage-against-time graphs drawn by Plot.jsx.
import { linear } from '../kit/scales.js';

export function plotLayout({ x, y, w, h, t, v }) {
  return { x, y, w, h, t, v, sx: linear(t, [x, x + w]), sy: linear(v, [y + h, y]) };
}

export function samples(fn, t0, t1, n = 400) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    pts.push([t, fn(t)]);
  }
  return pts;
}
