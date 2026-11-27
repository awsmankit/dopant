// Model for nrz-vs-pam4-eye: the same 56 Gb/s through the same lossy channel, sent as NRZ (56 GBd, two
// levels) or PAM4 (28 GBd, four Gray-coded levels -1, -1/3, +1/3, +1, as in the Tektronix note quoted
// by the chapter). Channel loss in dB grows linearly with frequency (dielectric-like) and is applied
// with zero phase; the transmitter edge is a 6 ps Gaussian. Levels are relative to a ±1 swing.
import { fft } from './eyeModel.js';
import { GAUSS_RISE_PER_SIGMA } from './scopeModel.js';

export const BIT_RATE = 56e9;
export const SPS = 32; // samples per symbol
export const TX_RISE = 6e-12;
export const PAM4_LEVELS = [-1, -1 / 3, 1 / 3, 1];
export const GRAY = { '00': -1, '01': -1 / 3, '11': 1 / 3, '10': 1 };

export const FORMATS = {
  nrz: { name: 'NRZ', levels: [-1, 1], baud: BIT_RATE },
  pam4: { name: 'PAM4', levels: PAM4_LEVELS, baud: BIT_RATE / 2 },
};
export const unitInterval = (fmt) => 1 / FORMATS[fmt].baud;
export const nyquist = (fmt) => FORMATS[fmt].baud / 2;

/** de Bruijn sequence over k symbols, order n (every n-symbol run once). */
export function deBruijnK(k, n) {
  const a = new Array(k * n).fill(0);
  const seq = [];
  const db = (t, p) => {
    if (t > n) {
      if (n % p === 0) for (let j = 1; j <= p; j++) seq.push(a[j]);
    } else {
      a[t] = a[t - p];
      db(t + 1, p);
      for (let j = a[t - p] + 1; j < k; j++) {
        a[t] = j;
        db(t + 1, t);
      }
    }
  };
  db(1, 1);
  return seq;
}

/** Symbol indices for a format: NRZ uses order 7 (128 symbols), PAM4 order 4 (256 symbols). */
export const symbolsFor = (fmt) => (fmt === 'nrz' ? deBruijnK(2, 7) : deBruijnK(4, 4));

/** lossDb14: channel loss in dB at 14 GHz; loss at f is lossDb14 × f / 14 GHz. */
export const lossAt = (lossDb14, f) => (lossDb14 * f) / 14e9;

export function receivedWave(fmt, lossDb14) {
  const F = FORMATS[fmt];
  const syms = symbolsFor(fmt);
  const n = syms.length * SPS;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = F.levels[syms[Math.floor(i / SPS)]];
  fft(re, im);
  const df = (F.baud * SPS) / n;
  const sigma = TX_RISE / GAUSS_RISE_PER_SIGMA;
  for (let k = 0; k < n; k++) {
    const f = (k <= n / 2 ? k : n - k) * df;
    const g = 10 ** (-lossAt(lossDb14, f) / 20) * Math.exp(-((2 * Math.PI * f * sigma) ** 2) / 2);
    re[k] *= g;
    im[k] *= g;
  }
  fft(re, im, true);
  return { wave: Array.from(re), syms };
}

/** 2-UI traces centred on each symbol: [{ sym, pts: [[u, v]] }] with u in UI from -1 to +1. */
export function traces(fmt, lossDb14) {
  const { wave, syms } = receivedWave(fmt, lossDb14);
  const n = syms.length * SPS;
  return syms.map((sym, k) => {
    const c = k * SPS + SPS / 2;
    const pts = [];
    for (let i = -SPS; i <= SPS; i += 2) pts.push([i / SPS, wave[(((c + i) % n) + n) % n]]);
    return { sym, pts };
  });
}

/** Height of each eye at the symbol centre (between adjacent levels); negative means closed. */
export function eyeHeights(fmt, tr) {
  const L = FORMATS[fmt].levels.length;
  const mid = tr[0].pts.length >> 1;
  const out = [];
  for (let e = 0; e < L - 1; e++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const t of tr) {
      const v = t.pts[mid][1];
      if (t.sym > e) lo = Math.min(lo, v);
      else hi = Math.max(hi, v);
    }
    out.push(lo - hi);
  }
  return out;
}

export const db = (ratio) => 20 * Math.log10(ratio);
