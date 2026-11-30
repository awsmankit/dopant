// Number formats, colours and path helpers shared by the "Clocks and timing" figures.
import { ui } from '../kit/theme.js';

export const ns = (v) => `${v.toFixed(2)} ns`;
export const signedNs = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)} ns`;
export const mhz = (f) => `${Math.round(f).toLocaleString('en-GB')} MHz`;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const snap = (v, step = 0.01) => Math.round(v / step) * step;

export const COLORS = {
  tcq: ui.blue,
  logic: '#d9c39b',
  logic2: '#c8ad80',
  setup: '#f3b98f',
  margin: '#cdb9a5',
};

/** Square-wave clock path with rising edges at the given times, high for `high` ns after each edge. */
export function clockPath(x, edges, high, y, h, t0, t1) {
  const lo = y + h;
  let d = `M${x(t0)},${lo}`;
  for (const e of edges) {
    if (e > t1) break;
    const fall = Math.min(e + high, t1);
    d += ` L${x(e)},${lo} L${x(e)},${y} L${x(fall)},${y}`;
    if (fall < t1) d += ` L${x(fall)},${lo}`;
  }
  const last = edges.filter((e) => e <= t1).at(-1);
  if (last === undefined || last + high < t1) d += ` L${x(t1)},${lo}`;
  return d;
}

