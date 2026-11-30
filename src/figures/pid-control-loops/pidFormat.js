// Colours, path builders and number formats shared by the PID figures (no components here).
import { ui } from '../kit/theme.js';

export const COLORS = { temp: ui.ink, sp: ui.ok, p: ui.accent, i: ui.blue, d: '#8e1f6b', drive: ui.ink, want: ui.bad, meas: '#b38600' };

/** "M x y L x y …" through (t, v) samples, every `every`-th point. */
export function pathOf(ts, vs, xs, ys, every = 1) {
  let s = '';
  for (let k = 0; k < ts.length; k += every) s += `${k ? 'L' : 'M'}${xs(ts[k]).toFixed(1)} ${ys(vs[k]).toFixed(1)}`;
  return s;
}

/** A closed band between two series (for shaded areas and stacked terms). */
export function bandOf(ts, lo, hi, xs, ys, every = 1) {
  let top = '';
  let bot = '';
  for (let k = 0; k < ts.length; k += every) {
    top += `${k ? 'L' : 'M'}${xs(ts[k]).toFixed(1)} ${ys(hi[k]).toFixed(1)}`;
  }
  for (let k = ts.length - 1 - ((ts.length - 1) % every); k >= 0; k -= every) bot += `L${xs(ts[k]).toFixed(1)} ${ys(lo[k]).toFixed(1)}`;
  return `${top}${bot}Z`;
}

/** Format helpers shared by the figures. */
export const fmt1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1)).replace('-', '−');
export const fmtGain = (v) => (v >= 1 || v === 0 ? `${Number(v.toFixed(1))}` : `${Number(v.toFixed(2))}`);
export const fmtSettle = (m) => (m.settled ? `${Math.round(m.settle)} s` : 'not settled');
