// Model for the "Waves and frequency" figures: the maths every drawing reads from. Components only
// draw; every number a learner sees comes from a function here (tested in wavesModel.test.js).
import { si } from '../kit/scales.js';

export const TAU = 2 * Math.PI;
export const SQRT2 = Math.SQRT2;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Frequency in hertz from a period in seconds: f = 1 / T. */
export const frequencyOf = (period) => 1 / period;
/** Period in seconds from a frequency in hertz: T = 1 / f. */
export const periodOf = (f) => 1 / f;
/** Full cycles of a wave with this period that fit inside a window (same unit for both). */
export const fullCycles = (window, period) => Math.floor(window / period + 1e-9);

/** A sine wave: peak × sin(2π (t − shift) / period). It starts at 0 and rises when shift is 0. */
export const sineAt = (t, { peak = 1, period = 1, shift = 0 } = {}) => peak * Math.sin((TAU * (t - shift)) / period);

/** How far through its cycle a time shift is, in degrees (one full period = 360°), from 0 to 360. */
export function phaseDegrees(shift, period) {
  const d = ((shift / period) * 360) % 360;
  return d < 0 ? d + 360 : d;
}

/** Height of a point on a circle of radius `peak` at an angle in degrees (counted anticlockwise from the right). */
export const heightOnCircle = (deg, peak = 1) => peak * Math.sin((deg * Math.PI) / 180);

/** A 0-to-high square wave: high for the first `duty` fraction of every period. */
export function pulseAt(t, { high = 5, period = 1, duty = 0.5 } = {}) {
  const ph = ((t % period) + period) % period;
  return ph < duty * period ? high : 0;
}

/** Average (mean) of a 0-to-high square wave: duty × high. */
export const pulseMean = (high, duty) => high * duty;
/** RMS of a 0-to-high square wave: high × √duty. */
export const pulseRms = (high, duty) => high * Math.sqrt(duty);
/** RMS of a sine wave from its peak: peak / √2 ≈ 0.707 × peak. */
export const sineRms = (peak) => peak / SQRT2;
/** Peak of a sine wave from its RMS value: RMS × √2 ≈ 1.414 × RMS. */
export const sinePeak = (rms) => rms * SQRT2;

/** Mean and RMS of fn over [t0, t0 + span], measured numerically from n samples. */
export function measure(fn, t0, span, n = 20000) {
  let s = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const v = fn(t0 + ((i + 0.5) / n) * span);
    s += v;
    s2 += v * v;
  }
  return { mean: s / n, rms: Math.sqrt(s2 / n) };
}

/** Which way a voltage pushes current through a resistor: +1 forwards, −1 backwards, 0 hardly at all. */
export const pushDirection = (v, deadband = 0.05) => (v > deadband ? 1 : v < -deadband ? -1 : 0);

// Time units for the period-frequency figure: the same drawing in seconds, milliseconds or microseconds
// gives hertz, kilohertz or megahertz.
export const TIME_UNITS = {
  s: { time: 's', freq: 'Hz', scale: 1, word: 'second' },
  ms: { time: 'ms', freq: 'kHz', scale: 1e-3, word: 'millisecond' },
  us: { time: 'µs', freq: 'MHz', scale: 1e-6, word: 'microsecond' },
};

/** Frequencies a learner will meet, for the ladder. Every value is in the chapter text and its sources. */
export const EXAMPLES = [
  { id: 'one', f: 1, label: '1 Hz: once a second' },
  { id: 'mains50', f: 50, label: 'mains, 50 Hz (Europe, India, most of Asia)' },
  { id: 'mains60', f: 60, label: 'mains, 60 Hz (North America)' },
  { id: 'square', f: 1e6, label: '1 MHz: a million cycles a second' },
  { id: 'clock', f: 16e6, label: '16 MHz: an Arduino Uno clock' },
];
export const AUDIO = { lo: 20, hi: 20e3, label: 'sound you can hear, 20 Hz to 20 kHz' };
export const LADDER = { lo: 1, hi: 1e8 };

/** Snap a frequency onto a nearby example (within `decades` on a log axis), else round it to 2 figures. */
export function snapFrequency(f, decades = 0.04) {
  for (const e of [...EXAMPLES, { f: AUDIO.lo }, { f: AUDIO.hi }]) {
    if (Math.abs(Math.log10(f) - Math.log10(e.f)) < decades) return e.f;
  }
  return Number(clamp(f, LADDER.lo, LADDER.hi).toPrecision(2));
}

export const fmtHz = (f, digits = 3) => si(f, 'Hz', digits);
export const fmtS = (t, digits = 3) => si(t, 's', digits);

/** "16 million" style words for a count of cycles in one second. */
export function countWords(n) {
  if (n >= 1e6) return `${Number((n / 1e6).toPrecision(3))} million`;
  if (n >= 1e3) return `${Number((n / 1e3).toPrecision(3))} thousand`;
  return `${Number(n.toPrecision(3))}`;
}
