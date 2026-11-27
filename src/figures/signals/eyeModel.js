// Model for eye-diagram-annotated: a 10 Gb/s NRZ link (UI = 100 ps, levels ±100 mV) sending a
// de Bruijn sequence that contains every 7-bit pattern once, through a trace whose loss grows linearly
// with frequency (dielectric loss, the chapter's 1.14 dB per inch at 10 GHz for Isola 370HR at
// Df = 0.025; conductor, via and connector losses ignored). The channel is applied in the frequency
// domain with zero phase, which keeps the model simple; real channels also add delay and asymmetry.
// Deterministic jitter (DJ) is shown by shifting each overlaid trace by a bounded per-bit offset.
import { GAUSS_RISE_PER_SIGMA } from './scopeModel.js';

export const UI = 100e-12;
export const AMP = 0.1; // ±100 mV
export const SPB = 32; // samples per bit
export const DB_PER_INCH_PER_GHZ = 1.14 / 10; // 1.14 dB/in at 10 GHz, 0.57 dB/in at 5 GHz
export const TX_RISE = 30e-12;
export const DJ = 20e-12;

/** de Bruijn sequence B(2, n): every n-bit pattern appears exactly once (length 2^n, cyclic). */
export function deBruijn(n = 7) {
  const a = new Array(2 * n).fill(0);
  const seq = [];
  const db = (t, p) => {
    if (t > n) {
      if (n % p === 0) for (let j = 1; j <= p; j++) seq.push(a[j]);
    } else {
      a[t] = a[t - p];
      db(t + 1, p);
      for (let j = a[t - p] + 1; j < 2; j++) {
        a[t] = j;
        db(t + 1, t);
      }
    }
  };
  db(1, 1);
  return seq;
}

export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const ar = re[i + k + len / 2];
        const ai = im[i + k + len / 2];
        const tr = ar * wr - ai * wi;
        const ti = ar * wi + ai * wr;
        re[i + k + len / 2] = re[i + k] - tr;
        im[i + k + len / 2] = im[i + k] - ti;
        re[i + k] += tr;
        im[i + k] += ti;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

export const lossDb = (inches, fHz) => DB_PER_INCH_PER_GHZ * (fHz / 1e9) * inches;

/** Transmit symbols with optional de-emphasis c: x_k = (b_k - c·b_(k-1)) / (1 + c), b = ±1. */
export function txSymbols(bits, c = 0) {
  const s = bits.map((b) => (b ? 1 : -1));
  return s.map((v, k) => (v - c * s[(k - 1 + s.length) % s.length]) / (1 + c));
}

/** Received waveform (volts), SPB samples per bit, one full cycle of the pattern. */
export function receivedWave(bits, inches, c = 0) {
  const sym = txSymbols(bits, c);
  const n = sym.length * SPB;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = AMP * sym[Math.floor(i / SPB)];
  fft(re, im);
  const df = 1 / (n * (UI / SPB));
  const sigma = TX_RISE / GAUSS_RISE_PER_SIGMA;
  for (let k = 0; k < n; k++) {
    const f = (k <= n / 2 ? k : n - k) * df;
    const g = 10 ** (-lossDb(inches, f) / 20) * Math.exp(-((2 * Math.PI * f * sigma) ** 2) / 2);
    re[k] *= g;
    im[k] *= g;
  }
  fft(re, im, true);
  return Array.from(re);
}

/** Bounded deterministic jitter for bit k, within ±DJ/2. */
export const jitterOf = (k, dj = DJ) => (dj / 2) * Math.sin(k * 2.399963); // golden-angle spread

/**
 * Overlaid 2-UI traces centred on each bit's middle: [{ bit, pts: [[t, v]] }], t from -UI to +UI.
 */
export function eyeTraces(wave, bits, dj = DJ) {
  const n = bits.length;
  const out = [];
  for (let k = 0; k < n; k++) {
    const centre = k * SPB + SPB / 2;
    const shift = jitterOf(k, dj);
    const pts = [];
    for (let i = -SPB; i <= SPB; i++) {
      const idx = (((centre + i) % (n * SPB)) + n * SPB) % (n * SPB);
      pts.push([(i / SPB) * UI + shift, wave[idx]]);
    }
    out.push({ bit: bits[k], pts, shift });
  }
  return out;
}

/** Eye height at the centre, eye width at 0 V, and the spread of the crossings. */
export function measureEye(traces) {
  let lo1 = Infinity;
  let hi0 = -Infinity;
  const left = [];
  const right = [];
  for (const tr of traces) {
    const mid = tr.pts[SPB][1];
    if (tr.bit) lo1 = Math.min(lo1, mid);
    else hi0 = Math.max(hi0, mid);
    for (let i = 1; i < tr.pts.length; i++) {
      const [ta, va] = tr.pts[i - 1];
      const [tb, vb] = tr.pts[i];
      if ((va < 0) !== (vb < 0)) {
        const t = ta + ((0 - va) * (tb - ta)) / (vb - va);
        (t < tr.shift ? left : right).push(t);
      }
    }
  }
  const height = Math.max(0, lo1 - hi0);
  const l = left.length ? Math.max(...left) : -UI / 2;
  const r = right.length ? Math.min(...right) : UI / 2;
  const width = Math.max(0, r - l);
  const spread = right.length ? Math.max(...right) - Math.min(...right) : 0;
  const rMin = right.length ? Math.min(...right) : UI / 2;
  return { height, width, spread, left: l, right: r, rMin, top: lo1, bottom: hi0 };
}

/** The de-emphasis (0 to 0.6) that opens the eye most for a given length. */
export function bestDeemphasis(bits, inches) {
  let best = { c: 0, h: -1 };
  for (let c = 0; c <= 0.6 + 1e-9; c += 0.05) {
    const h = measureEye(eyeTraces(receivedWave(bits, inches, c), bits)).height;
    if (h > best.h) best = { c, h };
  }
  return best.c;
}

/** Hexagonal mask (t in s, v in V); the eye passes if no trace point falls inside. */
export const MASK = [[-30e-12, 0], [-15e-12, 0.04], [15e-12, 0.04], [30e-12, 0], [15e-12, -0.04], [-15e-12, -0.04]];

export function insidePolygon([x, y], poly = MASK) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const maskHits = (traces) => traces.reduce((n, tr) => n + tr.pts.filter((p) => insidePolygon(p)).length, 0);
