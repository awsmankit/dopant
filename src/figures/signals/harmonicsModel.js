// Model for square-wave-harmonics. A square wave of amplitude 1 (swinging -1 to +1) and frequency f is
// (4/π) [sin(2πft) + sin(2π·3ft)/3 + sin(2π·5ft)/5 + ...] (chapter "Fast edges contain high frequencies").
// A slowed edge is modelled as the square wave passed through a Gaussian-shaped low-pass (the smooth
// roll-off the chapter's 0.35/B rule assumes): every harmonic is multiplied by exp(-(2π n f σ)² / 2),
// and each edge becomes an error-function step whose 10-90 % rise time is 2.563 σ.
import { erf, GAUSS_RISE_PER_SIGMA, crossings, sample } from './scopeModel.js';

export const F0 = 1e6; // 1 MHz, as in the chapter
export const PERIOD = 1 / F0;
export const ORDERS = [1, 3, 5, 7, 9];

/** Amplitude of harmonic n of the ideal square wave: 4/(nπ). */
export const idealAmplitude = (n) => 4 / (n * Math.PI);

/** Amplitude of harmonic n once the edges are slowed to a 10-90 % rise time tr (Gaussian edge). */
export function slowedAmplitude(n, tr, f = F0) {
  const sigma = tr / GAUSS_RISE_PER_SIGMA;
  return idealAmplitude(n) * Math.exp(-((2 * Math.PI * n * f * sigma) ** 2) / 2);
}

/** Sum of odd harmonics: amps[i] is the amplitude of ORDERS[i]. Rising edges at t = 0, T, 2T. */
export function partialSum(t, amps, f = F0) {
  let v = 0;
  for (let i = 0; i < amps.length; i++) v += amps[i] * Math.sin(2 * Math.PI * ORDERS[i] * f * t);
  return v;
}

/**
 * The target wave: a ±1 square wave (rising at 0, T, 2T, falling at T/2, 3T/2) whose edges have a
 * Gaussian 10-90 % rise time tr. tr = 0 gives the ideal square wave.
 */
export function targetWave(t, tr, f = F0) {
  const T = 1 / f;
  const k = Math.floor(t / T);
  const ph = t - k * T; // 0..T
  if (tr <= 0) return ph < T / 2 ? 1 : -1;
  const s = (tr / GAUSS_RISE_PER_SIGMA) * Math.SQRT2;
  // start from -1 and add a smooth +2 step at each rising edge and a -2 step at each falling edge;
  // edges more than two periods away have fully settled and cancel in pairs
  let v = -1;
  for (let j = -2; j <= 2; j++) {
    const rise = (k + j) * T;
    const fall = rise + T / 2;
    v += 1 + erf((t - rise) / s);
    v -= 1 + erf((t - fall) / s);
  }
  return v;
}

/**
 * 10-90 % rise time of a waveform around the rising edge at time tEdge, measured between the ideal
 * levels -0.8 and +0.8 (10 % and 90 % of the -1..+1 swing). Returns null if it never reaches them.
 */
export function riseTimeAround(fn, tEdge = PERIOD, f = F0) {
  const T = 1 / f;
  const pts = sample(fn, tEdge - T / 4, tEdge + T / 4, 2000);
  const lo = crossings(pts, -0.8).filter((c) => c.dir > 0 && c.t <= tEdge);
  const hi = crossings(pts, 0.8).filter((c) => c.dir > 0 && c.t >= tEdge);
  if (!lo.length || !hi.length) return null;
  return hi[0].t - lo[lo.length - 1].t;
}

/** Highest value the partial sum reaches (over 1 V means overshoot). */
export function peakOf(amps, f = F0) {
  const pts = sample((t) => partialSum(t, amps, f), 0, 1 / (2 * f), 1000);
  return Math.max(...pts.map((p) => p[1]));
}

/** RMS difference between the partial sum and the target wave over one period, in volts. */
export function rmsError(amps, tr, f = F0) {
  const n = 800;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const t = (i / n) / f;
    acc += (partialSum(t, amps, f) - targetWave(t, tr, f)) ** 2;
  }
  return Math.sqrt(acc / n);
}
