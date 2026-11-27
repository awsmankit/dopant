// Model for logic-levels-noise-margin: ATmega328P at VCC = 5 V (datasheet Table 30-1, chapter "Digital
// signals are analog"): input low up to VIL = 0.3 VCC = 1.5 V, high from VIH = 0.6 VCC = 3.0 V; output
// low at most VOL = 0.9 V and high at least VOH = 4.2 V when driving 20 mA. A ringing edge is modelled
// as the step response of an underdamped second-order (LC-like) circuit.

export const LEVELS = { vcc: 5, vil: 1.5, vih: 3.0, vol: 0.9, voh: 4.2, absMax: 5.5 };
export const noiseMarginHigh = (l = LEVELS) => l.voh - l.vih;
export const noiseMarginLow = (l = LEVELS) => l.vil - l.vol;

export function zone(v, l = LEVELS) {
  if (v <= l.vil) return 'low';
  if (v >= l.vih) return 'high';
  return 'undefined';
}

/** Damping ratio that gives a first overshoot of os (fraction of the step). */
export const dampingFor = (os) => (os <= 1e-4 ? 1 : -Math.log(os) / Math.sqrt(Math.PI ** 2 + Math.log(os) ** 2));

/** Unit step response at time t (s) of a second-order system ringing at fRing (Hz) with overshoot os. */
export function stepResponse(t, os, fRing = 100e6) {
  if (t <= 0) return 0;
  const z = dampingFor(os);
  if (z >= 1) {
    const wn = 2 * Math.PI * fRing;
    return 1 - (1 + wn * t) * Math.exp(-wn * t);
  }
  const wd = 2 * Math.PI * fRing;
  const wn = wd / Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
}

export const EDGES = { rise: 10e-9, fall: 60e-9 };

/** Driver output: VOL, rising to VOH at 10 ns and falling back at 60 ns, with ringing os on each edge. */
export function ringingWave(t, os, l = LEVELS) {
  const swing = l.voh - l.vol;
  return l.vol + swing * (stepResponse(t - EDGES.rise, os) - stepResponse(t - EDGES.fall, os));
}

/** Peaks of an ideal second-order step: first overshoot and first ring-back, in volts. */
export function ringExtremes(os, l = LEVELS) {
  const swing = l.voh - l.vol;
  return {
    risePeak: l.voh + swing * os,
    riseDip: l.voh - swing * os * os,
    fallDip: l.vol - swing * os,
    fallBump: l.vol + swing * os * os,
  };
}
