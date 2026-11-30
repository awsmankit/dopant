// Model for "Analog and mixed-signal blocks". Every number a learner reads in these figures comes from
// here, and amsModel.test.js checks it against the values worked by hand in the chapter.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const db20 = (x) => 20 * Math.log10(x);

/* ------------------------------------------------------------------ die map */

// An illustrative floorplan of an AI accelerator die, in a 100 × 70 box. Positions follow the
// chapter's rules (PHYs on the edge facing what they connect to, PLLs beside the blocks they clock,
// sensors spread among the compute), not any real product.
export const DIE = { w: 100, h: 70 };
export const DIE_BLOCKS = [
  { id: 'compute', kind: 'digital', x: 22, y: 14, w: 56, h: 42, name: 'Compute and SRAM (digital)', short: 'Compute + SRAM', mini: 'Compute', job: 'Matrix units, vector units and on-chip memory: almost all the area, and all of it digital standard cells.', why: 'Digital: every node is pushed to one of two voltages, so it shrinks with each process node.' },
  { id: 'hbm-l', kind: 'phy', x: 2, y: 14, w: 14, h: 42, name: 'HBM PHY', short: 'HBM PHY', job: 'The physical layer of the memory interface: drives and samples hundreds of pins to the HBM stack beside the die, and trains their timing.', why: 'It aligns many pins to a strobe, calibrating timing and drive strength, so it sits on the edge facing the memory.' },
  { id: 'hbm-r', kind: 'phy', x: 84, y: 14, w: 14, h: 42, name: 'HBM PHY', short: 'HBM PHY', job: 'A second memory interface on the opposite edge. Edge length limits how many PHYs, and so how much bandwidth, a die can carry.', why: 'Same as the left one: it must sit on the die edge closest to its memory stack.' },
  { id: 'serdes', kind: 'phy', x: 22, y: 2, w: 40, h: 9, name: 'SerDes lanes (chip-to-chip links)', short: 'SerDes lanes', job: 'Serialiser and deserialiser lanes for links to other chips: equalisers, a clock-and-data-recovery loop and a PLL in every group of lanes.', why: 'The wire smears the waveform, so the receiver must undo the distortion and recover a clock from the data.' },
  { id: 'pcie', kind: 'phy', x: 22, y: 59, w: 26, h: 9, name: 'PCIe PHY (host link)', short: 'PCIe PHY', job: 'The link to the host processor. Electrically it is another SerDes.', why: 'Same problems as any SerDes: a lossy channel and a clock recovered from the data.' },
  { id: 'pll-serdes', kind: 'analog', x: 64, y: 2, w: 14, h: 9, name: 'PLL for the SerDes', short: 'PLL', job: 'Multiplies the reference clock up to the fast clock the SerDes transmitters and receivers need.', why: 'An oscillator is analog, and its timing accuracy (jitter) is a continuous quantity.' },
  { id: 'pll-core', kind: 'analog', x: 2, y: 59, w: 14, h: 9, name: 'Core PLL', short: 'PLL', job: 'Makes the main clock for the compute array from the board reference.', why: 'A ring or LC oscillator in a feedback loop, locked to the reference.' },
  { id: 'misc', kind: 'analog', x: 52, y: 59, w: 26, h: 9, name: 'Bandgap, regulators, ADC, eFuse', short: 'Ref, LDO, ADC, fuse', mini: 'Ref, ADC…', job: 'A bandgap reference, low-dropout regulators for quiet analog supplies, a small ADC that reads the sensors, and eFuses that store trim values and repair data.', why: 'They make or measure continuous voltages; eFuses keep the analog trims after power-off.' },
  { id: 'io', kind: 'analog', x: 84, y: 59, w: 14, h: 9, name: 'I/O cells with ESD protection', short: 'I/O + ESD', mini: 'I/O', job: 'Slower pins (configuration, debug, reset) with drivers, receivers and protection against static discharge. Every pin, fast or slow, has ESD protection.', why: 'The pin touches the outside world, so it must survive a spark.' },
];
// Temperature sensors are small and scattered through the compute, where the hot spots are.
export const DIE_SENSORS = [
  [30, 24], [70, 24], [50, 47], [30, 46], [70, 46],
];
export const SENSOR_INFO = {
  name: 'Temperature sensors',
  job: 'Small diode-based thermometers spread through the hot compute area. The chip reads them to lower its clock, or raise a fan speed, before it overheats.',
  why: 'Temperature is continuous: each sensor turns it into a tiny voltage that an ADC measures.',
};

/* ------------------------------------------------------------------ PLL */

export const pllOutput = (fref, n) => fref * n;
/** Reference noise reaches the output multiplied by N in amplitude: 20 log10(N) dB in power. */
export const refNoiseGainDb = (n) => db20(n);
/** Perrott's rule of thumb: closed-loop bandwidth about a tenth of the reference frequency. */
export const loopBandwidthRule = (fref) => fref / 10;

export const PLL = {
  refs: [25e6, 50e6, 100e6],
  nMin: 10,
  nMax: 1000,
  vcoMin: 10e9, // illustrative VCO tuning range
  vcoMax: 20e9,
  // Loop dynamics in reference cycles: natural frequency 1/20 of the reference, damping 0.707.
  wn: (2 * Math.PI) / 20,
  zeta: 0.707,
  cycles: 80,
};

/**
 * Simulates the loop locking, in the phase domain, with time counted in reference cycles.
 * e is the phase error in reference cycles (reference minus divided VCO). The loop filter is a
 * proportional path plus an integrator (a charge pump into a series R-C), and the VCO frequency is
 * f = N × Fref × u, clamped to its tuning range. The loop gain is scaled with N, as if retuned for
 * each N, so every setting settles in the same number of reference cycles.
 * Returns [{ t (s), f (Hz) }].
 */
export function simulatePll({ fref, n, fStart, fMin = PLL.vcoMin, fMax = PLL.vcoMax, cycles = PLL.cycles, dt = 0.02 }) {
  const ki = PLL.wn * PLL.wn;
  const kp = 2 * PLL.zeta * PLL.wn;
  let e = 0;
  let integ = fStart / (n * fref); // integrator starts where the VCO already is
  const out = [];
  const every = Math.round(0.25 / dt);
  const steps = Math.round(cycles / dt);
  for (let i = 0; i <= steps; i++) {
    const u = integ + kp * e;
    const f = clamp(n * fref * u, fMin, fMax);
    if (i % every === 0) out.push({ t: (i * dt) / fref, f });
    const y = f / (n * fref); // divided frequency over reference frequency
    e += (1 - y) * dt;
    const saturated = (f >= fMax && e > 0) || (f <= fMin && e < 0);
    if (!saturated) integ += ki * e * dt; // stop the integrator winding up against a rail
  }
  return out;
}

/** Can the VCO reach N × Fref at all? */
export const pllCanLock = (fref, n, fMin = PLL.vcoMin, fMax = PLL.vcoMax) => {
  const f = pllOutput(fref, n);
  return f >= fMin && f <= fMax;
};

/** First time after which the output stays within `tol` (relative) of the target, or null. */
export function lockTime(trace, target, tol = 1e-3) {
  let last = null;
  for (let i = trace.length - 1; i >= 0; i--) {
    if (Math.abs(trace[i].f - target) / target > tol) return last;
    last = trace[i].t;
  }
  return last;
}

/* ------------------------------------------------------------------ converters and jitter */

export const idealSnrDb = (bits) => 6.02 * bits + 1.76;
export const enob = (snrDb) => (snrDb - 1.76) / 6.02;
/** SNR limited only by rms sampling-clock jitter tj, for a full-scale sine at f. */
export const jitterSnrDb = (f, tj) => -db20(2 * Math.PI * f * tj);
/** Two independent noise sources add in power. */
export const combineSnrDb = (a, b) => -10 * Math.log10(10 ** (-a / 10) + 10 ** (-b / 10));
export const JITTERS = [50e-15, 100e-15, 200e-15, 500e-15, 1e-12, 2e-12];

/* ------------------------------------------------------------------ data rates */

export const symbolRate = (bitRate, bitsPerSymbol) => bitRate / bitsPerSymbol;
export const nyquistOf = (baud) => baud / 2;
export const unitIntervalOf = (baud) => 1 / baud;
/** Eye height of PAM4 against NRZ in the same swing: three eyes, each a third as tall. */
export const pam4EyePenaltyDb = db20(1 / 3);
/** PCIe 6.0 flit: 236 B transaction layer + 6 B data link + 8 B CRC + 6 B FEC. */
export const PCIE6_FLIT = { tlp: 236, dllp: 6, crc: 8, fec: 6 };

/* ------------------------------------------------------------------ SerDes equalisation */

// Channel: two equal poles with time constant TAU (in unit intervals). The CTLE puts a zero on one of
// them and a faster pole at TAU_P, so its high-frequency gain is TAU / TAU_P. Values are illustrative.
export const SERDES = { tau: 0.8, tauP: 0.25, noise: 0.03, ffe: [-0.075, 0.75, -0.175], dfeTaps: 3, span: [-3, 10] };

const step2 = (t, tau) => (t <= 0 ? 0 : 1 - Math.exp(-t / tau) * (1 + t / tau));
const stepAB = (t, a, b) => (t <= 0 ? 0 : 1 - (a * Math.exp(-t / a) - b * Math.exp(-t / b)) / (a - b));

/** The received response to a single 1-UI pulse of height 1, with the chosen equalisers. t in UI. */
export function pulseResponse(t, { ffe = false, ctle = false } = {}) {
  const { tau, tauP } = SERDES;
  const base = ctle ? (x) => stepAB(x, tau, tauP) - stepAB(x - 1, tau, tauP) : (x) => step2(x, tau) - step2(x - 1, tau);
  if (!ffe) return base(t);
  const [pre, main, post] = SERDES.ffe;
  return pre * base(t + 1) + main * base(t) + post * base(t - 1);
}

/** FFE de-emphasis: the level after a transition over the level of a repeated bit. */
export function deEmphasisDb([pre, main, post]) {
  const peak = Math.abs(pre) + main + Math.abs(post);
  const steady = main - Math.abs(pre) - Math.abs(post);
  return db20(peak / steady);
}

export const ctleBoost = () => SERDES.tau / SERDES.tauP;

/**
 * Worst-case vertical eye opening when sampling at t0 (in UI from the start of the bit):
 * main cursor − Σ|other cursors| − noise, with the DFE removing post-cursors 1..dfeTaps and the
 * CTLE multiplying the receiver noise by its high-frequency gain. Fraction of the ±1 swing.
 */
export function eyeOpening(t0, eq = {}) {
  const main = pulseResponse(t0, eq);
  const cursors = [];
  let isi = 0;
  for (let k = SERDES.span[0]; k <= SERDES.span[1]; k++) {
    if (k === 0) continue;
    const c = pulseResponse(t0 + k, eq);
    const cancelled = eq.dfe && k >= 1 && k <= SERDES.dfeTaps;
    cursors.push({ k, c, cancelled });
    if (!cancelled) isi += Math.abs(c);
  }
  const noise = SERDES.noise * (eq.ctle ? ctleBoost() : 1);
  return { main, isi, noise, open: main - isi - noise, cursors };
}

/** What a CDR does here: find the sampling instant with the largest opening. */
export function bestPhase(eq = {}, from = 0, to = 3, step = 0.01) {
  let best = { t: from, open: -Infinity };
  for (let t = from; t <= to + 1e-9; t += step) {
    const o = eyeOpening(t, eq).open;
    if (o > best.open) best = { t: Number(t.toFixed(4)), open: o };
  }
  return best;
}

/* ------------------------------------------------------------------ bandgap and temperature */

export const K_OVER_Q = 8.617333e-5; // V/K
export const BG = { vbe300: 0.65, vbeSlope: -0.002, ratio: 8, tMin: 250, tMax: 400 };
export const thermalVoltage = (t) => K_OVER_Q * t;
export const vbe = (t) => BG.vbe300 + BG.vbeSlope * (t - 300);
export const deltaVbe = (t, r = BG.ratio) => thermalVoltage(t) * Math.log(r);
export const ptatSlope = (r = BG.ratio) => K_OVER_Q * Math.log(r);
export const vref = (t, k) => vbe(t) + k * deltaVbe(t);
export const vrefSlope = (k) => BG.vbeSlope + k * ptatSlope();
/** The gain that makes the sum flat: K × (k/q) ln r = 2 mV/K. */
export const flatGain = () => -BG.vbeSlope / ptatSlope();
/** Reading a temperature back from a measured ΔV_BE (ideal junction, η = 1). */
export const tempFromDeltaVbe = (dv, r = BG.ratio) => dv / (K_OVER_Q * Math.log(r));

/* ------------------------------------------------------------------ ESD */

export const HBM = { c: 100e-12, r: 1500 };
export const hbmPeakCurrent = (v) => v / HBM.r; // upper bound: the chip as a short circuit
export const hbmEnergy = (v) => 0.5 * HBM.c * v * v;
const HBM_CLASSES = [
  [50, '0Z'], [125, '0A'], [250, '0B'], [500, '1A'], [1000, '1B'], [2000, '1C'], [4000, '2'], [8000, '3A'], [Infinity, '3B'],
];
/** ANSI/ESDA/JEDEC JS-001 human-body-model class for a part that survives v volts. */
export const hbmClass = (v) => HBM_CLASSES.find(([lim]) => v < lim)[1];

/* ------------------------------------------------------------------ mismatch */

export const AVT = 5; // mV·µm, Boser's typical 180 nm value
export const sigmaDvt = (area, avt = AVT) => avt / Math.sqrt(area);
export const areaForSigma = (sigma, avt = AVT) => (avt / sigma) ** 2;

/** Seeded normal samples (mulberry32 + Box-Muller) so the Monte Carlo histogram is repeatable. */
export function normalSamples(count, sigma, seed = 7) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [];
  while (out.length < count) {
    const u = rand() || 1e-12;
    const v = rand();
    const m = Math.sqrt(-2 * Math.log(u));
    out.push(m * Math.cos(2 * Math.PI * v) * sigma, m * Math.sin(2 * Math.PI * v) * sigma);
  }
  return out.slice(0, count);
}

export function histogram(values, lo, hi, bins) {
  const counts = new Array(bins).fill(0);
  const w = (hi - lo) / bins;
  for (const v of values) {
    const i = Math.floor((v - lo) / w);
    if (i >= 0 && i < bins) counts[i]++;
  }
  return counts;
}

export const stdDev = (xs) => {
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
};
