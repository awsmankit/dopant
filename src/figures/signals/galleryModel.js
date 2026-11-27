// Model for waveform-gallery: the chapter's example waveforms ("Describing a signal") and numerical
// measurements of them, so every number on the figure is measured from the drawn waveform.
import { crossings, sample } from './scopeModel.js';

export const T = 4e-6; // the chapter's 4 µs pulse period (high 1 µs in every 4 µs = 25 %)
export const V_LOGIC = 3.3;
export const SQUARE_RISE = 0.3e-6; // 10-90 % rise time drawn on the square wave

const phase = (t, period = T) => ((t % period) + period) % period;

export const sine = (t, peak = 1.5) => peak * Math.sin((2 * Math.PI * t) / T);
export const pulse = (t, duty = 0.25, v = V_LOGIC) => (phase(t) < duty * T ? v : 0);
export const triangle = (t, peak = 1.5) => {
  const p = phase(t) / T;
  return peak * (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4);
};

/** 0 to V square wave, 50 % duty, with linear edges whose 10-90 % time is tr (full ramp tr / 0.8). */
export function square(t, tr = SQUARE_RISE, v = V_LOGIC) {
  const ramp = tr / 0.8;
  const p = phase(t);
  const up = (x) => Math.min(1, Math.max(0, x / ramp + 0.5)); // ramp centred on the edge
  if (p < T / 4) return v * up(p);
  if (p < (3 * T) / 4) return v * (1 - up(p - T / 2));
  return v * up(p - T);
}

/** Deterministic noise: a DC level plus pseudo-random values on a 20 ns grid, linearly interpolated. */
export function noisyDc(t, dc = 2.5, amp = 0.15) {
  const k = Math.floor(t / 20e-9);
  const f = t / 20e-9 - k;
  const rnd = (i) => {
    let x = (i * 2654435761) >>> 0;
    x ^= x >>> 13;
    x = Math.imul(x, 1274126177) >>> 0;
    return ((x >>> 8) / 16777216 - 0.5) * 2; // -1..1, roughly uniform
  };
  return dc + amp * (rnd(k) * (1 - f) + rnd(k + 1) * f);
}

/** Mean, RMS, min, max and peak-to-peak of fn over [t0, t0 + span], from n samples. */
export function measure(fn, t0 = 0, span = T, n = 20000) {
  let s = 0;
  let s2 = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = fn(t0 + ((i + 0.5) / n) * span);
    s += v;
    s2 += v * v;
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  return { mean: s / n, rms: Math.sqrt(s2 / n), min, max, pp: max - min };
}

/** 10-90 % rise time of the first rising edge of fn between 0 and the end of the first period. */
export function riseTime(fn, lo, hi) {
  const pts = sample(fn, -T / 4, T / 4, 4000);
  const a = crossings(pts, lo + 0.1 * (hi - lo)).find((c) => c.dir > 0);
  const b = crossings(pts, lo + 0.9 * (hi - lo)).find((c) => c.dir > 0);
  return a && b ? { t10: a.t, t90: b.t, tr: b.t - a.t } : null;
}
