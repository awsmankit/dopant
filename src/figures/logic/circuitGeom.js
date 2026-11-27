// Pure helpers shared by the logic figures: gate geometry (so wires can be routed to pins) and
// waveform lookups on the { time, value } lists that src/sim/logic.js records.

import { signal, ui } from '../kit/theme.js';

export function levelColor(v) {
  if (v === 1 || v === '1') return signal.high;
  if (v === 0 || v === '0') return signal.low;
  if (v === 'Z') return signal.highZ;
  if (v === 'X') return signal.unknown;
  return ui.ink2;
}

export const levelText = (v) => (v === undefined || v === null ? '?' : String(v));

/** Bubble radius used for inverting outputs (NAND, NOR, XNOR, NOT). */
export const BUBBLE = 3.5;

const INVERTING = new Set(['NAND', 'NOR', 'XNOR', 'NOT']);
export const isInverting = (type) => INVERTING.has(type);

/**
 * Pin positions of a gate drawn with its body in the box (x, y, w, h).
 * Returns { ins: [[x, y], ...], out: [x, y] }. Inputs are spread evenly down the left side.
 */
export function gatePins(type, x, y, w, h, n = type === 'NOT' || type === 'BUF' ? 1 : 2) {
  const ins = [];
  const back = type === 'OR' || type === 'NOR' ? 3 : type === 'XOR' || type === 'XNOR' ? -2 : 0;
  for (let i = 0; i < n; i++) {
    const yy = n === 1 ? y + h / 2 : y + (h * (i + 1)) / (n + 1);
    ins.push([x + back, yy]);
  }
  const ox = x + w + (isInverting(type) ? 2 * BUBBLE : 0);
  return { ins, out: [ox, y + h / 2] };
}

/** Value of a recorded waveform at time t (the last entry with time <= t). */
export function valueAt(wave, t) {
  if (!wave || wave.length === 0) return 'X';
  let v = wave[0].value;
  for (const e of wave) {
    if (e.time <= t) v = e.value;
    else break;
  }
  return v;
}

/** Last time a waveform changes at or before tMax (0 if it never changes). */
export function lastChange(wave, tMax = Infinity) {
  let t = 0;
  for (const e of wave) if (e.time <= tMax) t = e.time;
  return t;
}

/** Turn a waveform into constant-value segments clipped to [t0, t1]: [{ from, to, value }]. */
export function segments(wave, t0, t1) {
  const out = [];
  for (let i = 0; i < wave.length; i++) {
    const from = Math.max(t0, wave[i].time);
    const to = Math.min(t1, i + 1 < wave.length ? wave[i + 1].time : t1);
    if (to > from || (to === from && from === t1 && out.length === 0)) out.push({ from, to, value: wave[i].value });
  }
  if (out.length === 0) out.push({ from: t0, to: t1, value: valueAt(wave, t0) });
  return out;
}

/**
 * Pin positions of a gate pointing DOWN, drawn in the box (x, y, w, h): inputs spread along the top
 * edge, output at the bottom centre (below the bubble for inverting gates).
 */
export function gatePinsDown(type, x, y, w, h, n = type === 'NOT' || type === 'BUF' ? 1 : 2) {
  const back = type === 'OR' || type === 'NOR' ? 3 : type === 'XOR' || type === 'XNOR' ? -2 : 0;
  const ins = [];
  for (let i = 0; i < n; i++) ins.push([n === 1 ? x + w / 2 : x + (w * (i + 1)) / (n + 1), y + back]);
  return { ins, out: [x + w / 2, y + h + (isInverting(type) ? 2 * BUBBLE : 0)] };
}
