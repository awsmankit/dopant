// Maths for the op-amp chapter's drawings. Pure functions, unit-tested in opampModel.test.js against the
// chapter's own worked numbers (src/content/op-amps-analog-basics.md; datasheet sources listed there).

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const dB = (gain) => 20 * Math.log10(Math.abs(gain));

// Datasheet values quoted in the chapter (TI SLOS068AB for the LM358B, SBOS839N for the TLV9061).
// Slew rate in V/s, gain-bandwidth in Hz. `headroomHigh`/`headroomLow` are how far the output stays
// from each supply rail at a light load.
export const PARTS = {
  LM358B: {
    name: 'LM358B',
    gbw: 1.2e6,
    slew: 0.5e6,
    aol: 140_000, // 140 V/mV typical (15 V supply)
    aolMin: 70_000,
    vosTyp: 0.3e-3,
    vosMax: 3.0e-3,
    ibTyp: 10e-9,
    ibMax: 35e-9,
    headroomHigh: 1.42, // maximum, at 50 µA load
    headroomLow: 0.1, // typical
    supply: '3 V to 36 V',
  },
  TLV9061: {
    name: 'TLV9061',
    gbw: 10e6,
    slew: 6.5e6,
    aol: 10 ** (130 / 20), // 130 dB typical (5.5 V supply)
    aolMin: 10 ** (104 / 20),
    vosTyp: 0.3e-3,
    vosMax: 1.6e-3,
    ibTyp: 0.5e-12,
    ibMax: null,
    headroomHigh: 0.02, // at a 10 kΩ load
    headroomLow: 0.02,
    supply: '1.8 V to 5.5 V',
  },
};

// ---------- Open loop and feedback ----------

/** Open-loop output: the difference times A, held inside the output limits. */
export const openLoopOut = (vdiff, a, lo, hi) => clamp(a * vdiff, lo, hi);

/** The input difference that drives the output to a limit `swing` volts away from zero. */
export const diffToReach = (swing, a) => swing / a;

export const nonInvertingGain = (rf, rg) => 1 + rf / rg;
export const invertingGain = (rf, rin) => -rf / rin;
/** Fraction of the output fed back to the (−) input by Rf over Rg. */
export const feedbackFraction = (rf, rg) => rg / (rf + rg);
/** Closed-loop gain with a finite open-loop gain A: A / (1 + Aβ). */
export const closedLoopGain = (a, beta) => a / (1 + a * beta);

// ---------- The core circuits (ideal op-amp, output limited to [lo, hi]) ----------

export const CIRCUITS = {
  follower: { label: 'Follower', inputs: { v1: 1 }, parts: {} },
  noninv: { label: 'Non-inverting', inputs: { v1: 0.5 }, parts: { rf: 10e3, rg: 1e3 } },
  inverting: { label: 'Inverting', inputs: { v1: 0.3 }, parts: { rin: 10e3, rf: 100e3 } },
  summing: { label: 'Summing', inputs: { v1: 1, v2: 0.5 }, parts: { r1: 10e3, r2: 10e3, rf: 10e3 } },
  difference: { label: 'Difference', inputs: { v1: 1, v2: 1.5 }, parts: { r1: 10e3, r2: 10e3, r3: 10e3, r4: 10e3 } },
};

/**
 * Solves one circuit with the golden rules while the output is inside its limits, and with the
 * resistor network alone when the output has hit a limit (then V− no longer equals V+).
 * Returns { ideal, vout, clipped, vplus, vminus, i } where i is the current through the input
 * resistor(s) into the (−) node (amps; an object for the summing amplifier).
 */
export function solveCircuit(kind, inputs, parts, lo, hi) {
  const { v1 = 0, v2 = 0 } = inputs;
  const p = parts;
  let ideal;
  let vplus;
  let vminusOf;
  let iOf = () => 0;
  if (kind === 'follower') {
    ideal = v1;
    vplus = v1;
    vminusOf = (vo) => vo;
  } else if (kind === 'noninv') {
    ideal = v1 * nonInvertingGain(p.rf, p.rg);
    vplus = v1;
    vminusOf = (vo) => vo * feedbackFraction(p.rf, p.rg);
    iOf = (vo) => vminusOf(vo) / p.rg; // down through Rg, and the same through Rf
  } else if (kind === 'inverting') {
    ideal = v1 * invertingGain(p.rf, p.rin);
    vplus = 0;
    vminusOf = (vo) => (v1 * p.rf + vo * p.rin) / (p.rin + p.rf);
    iOf = (vo) => (v1 - vminusOf(vo)) / p.rin;
  } else if (kind === 'summing') {
    ideal = -p.rf * (v1 / p.r1 + v2 / p.r2);
    vplus = 0;
    vminusOf = (vo) => (v1 / p.r1 + v2 / p.r2 + vo / p.rf) / (1 / p.r1 + 1 / p.r2 + 1 / p.rf);
    iOf = (vo) => {
      const vm = vminusOf(vo);
      return { i1: (v1 - vm) / p.r1, i2: (v2 - vm) / p.r2, total: (v1 - vm) / p.r1 + (v2 - vm) / p.r2 };
    };
  } else if (kind === 'difference') {
    vplus = (v2 * p.r4) / (p.r3 + p.r4);
    ideal = vplus * (1 + p.r2 / p.r1) - (v1 * p.r2) / p.r1;
    vminusOf = (vo) => (v1 * p.r2 + vo * p.r1) / (p.r1 + p.r2);
    iOf = (vo) => (v1 - vminusOf(vo)) / p.r1;
  } else {
    throw new RangeError(`unknown circuit ${kind}`);
  }
  const vout = clamp(ideal, lo, hi);
  return { ideal, vout, clipped: vout !== ideal, vplus, vminus: vminusOf(vout), i: iOf(vout) };
}

// ---------- Comparator and Schmitt trigger ----------

/**
 * Thresholds of the chapter's inverting Schmitt trigger: signal on (−), reference through R1 to the
 * (+) node, Rf from the output to (+). rf = Infinity means no feedback resistor (a plain comparator).
 */
export function schmittThresholds({ vref, r1, rf, vhigh, vlow }) {
  if (!Number.isFinite(rf)) return { upper: vref, lower: vref, width: 0 };
  const at = (vo) => (vref * rf + vo * r1) / (r1 + rf);
  const upper = at(vhigh);
  const lower = at(vlow);
  return { upper, lower, width: upper - lower };
}

/** A small seeded random generator (mulberry32), so the "noise" is the same on every render. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A slow triangle from lo up to hi and back, `n` samples, with uniform noise of ±`noise` volts. */
export function noisyTriangle({ n = 480, lo = 1.5, hi = 3.5, noise = 0, seed = 7 } = {}) {
  const rnd = seededRandom(seed);
  const out = [];
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1);
    const tri = u < 0.5 ? lo + (hi - lo) * (u / 0.5) : hi - (hi - lo) * ((u - 0.5) / 0.5);
    out.push(tri + noise * (2 * rnd() - 1));
  }
  return out;
}

const countEdges = (levels) => levels.reduce((n, v, k) => (k && v !== levels[k - 1] ? n + 1 : n), 0);

/** Plain comparator with the signal on (−): output high (1) while the input is below the threshold. */
export function runComparator(samples, threshold) {
  const levels = samples.map((v) => (v < threshold ? 1 : 0));
  return { levels, edges: countEdges(levels) };
}

/** Schmitt trigger with the signal on (−). Starts from the level that matches the first sample. */
export function runSchmitt(samples, { upper, lower }) {
  let state = samples[0] < (upper + lower) / 2 ? 1 : 0;
  const levels = samples.map((v) => {
    if (state === 1 && v > upper) state = 0;
    else if (state === 0 && v < lower) state = 1;
    return state;
  });
  return { levels, edges: countEdges(levels) };
}

// ---------- Gain and bandwidth (single-pole model) ----------

/** The open-loop corner frequency: GBW / A0. */
export const openLoopCorner = (a0, gbw) => gbw / a0;
/** |A(f)| for a single-pole op-amp. */
export const openLoopMag = (f, a0, gbw) => a0 / Math.sqrt(1 + (f / openLoopCorner(a0, gbw)) ** 2);
/** |A/(1 + Aβ)| with A single-pole and β = 1/noiseGain. */
export function closedLoopMag(f, a0, gbw, noiseGain) {
  const fc = openLoopCorner(a0, gbw);
  return a0 / Math.hypot(1 + a0 / noiseGain, f / fc);
}
/** Closed-loop bandwidth, the usual approximation GBW / noise gain. */
export const closedLoopBandwidth = (gbw, noiseGain) => gbw / noiseGain;

// ---------- Slew rate and choosing a part ----------

/** The steepest slope of a sine wave of peak vp at frequency f, in V/s. */
export const sineMaxSlope = (f, vp) => 2 * Math.PI * f * vp;
/** The highest frequency at which a sine of peak vp can be reproduced at slew rate sr. */
export const fullPowerBandwidth = (sr, vp) => sr / (2 * Math.PI * vp);

/**
 * The output of a non-inverting stage of gain `gain` on a single supply, driven by a sine of output
 * peak `vp` around `mid`: the single-pole gain loss at f, then the slew-rate limit, then the output
 * limits. Returns `cycles` periods after a settling run: { t (s), ideal, out } with n points per period.
 */
export function simulateOutput({ part, gain, vp, freq, supply = 5, mid = supply / 2, cycles = 2, n = 240 }) {
  const lo = part.headroomLow;
  const hi = supply - part.headroomHigh;
  const scale = closedLoopMag(freq, part.aol, part.gbw, gain) / gain;
  const dt = 1 / (freq * n);
  const maxStep = part.slew * dt;
  let y = mid;
  const t = [];
  const ideal = [];
  const out = [];
  const settle = 3 * n;
  for (let k = 0; k < settle + cycles * n + 1; k++) {
    const phase = 2 * Math.PI * freq * k * dt;
    const target = mid + vp * scale * Math.sin(phase);
    y = clamp(y + clamp(target - y, -maxStep, maxStep), lo, hi);
    if (k >= settle) {
      t.push((k - settle) * dt);
      ideal.push(mid + vp * Math.sin(phase));
      out.push(y);
    }
  }
  return { t, ideal, out, lo, hi };
}

/**
 * The four checks of the chapter's worked example, for one part. `tolerance` is the gain shortfall
 * the design accepts at the signal frequency (a design choice; the figure uses 5 %).
 */
export function checkPart(part, { gain, vp, freq, supply = 5, mid = supply / 2, tolerance = 0.05 }) {
  const bandwidth = closedLoopBandwidth(part.gbw, gain);
  const shortfall = 1 - closedLoopMag(freq, part.aol, part.gbw, gain) / gain;
  const top = mid + vp;
  const bottom = mid - vp;
  const ceiling = supply - part.headroomHigh;
  const floor = part.headroomLow;
  const slope = sineMaxSlope(freq, vp);
  const offset = part.vosMax * gain;
  return {
    bandwidth: { have: bandwidth, shortfall, ok: shortfall <= tolerance },
    swing: { top, bottom, ceiling, floor, ok: top <= ceiling && bottom >= floor },
    slew: { need: slope, have: part.slew, margin: part.slew / slope, ok: slope <= part.slew },
    offset: { volts: offset, share: offset / vp },
  };
}

// ---------- Sensor front end ----------

/** INA126 gain set by one resistor (datasheet SBOS062D): G = 5 + 80 kΩ / RG. */
export const inaGain = (rg) => 5 + 80e3 / rg;
export const rgForGain = (g) => 80e3 / (g - 5);
/** First-order RC low-pass cutoff. */
export const rcCutoff = (r, c) => 1 / (2 * Math.PI * r * c);

/**
 * Worst-case common-mode gain of a four-resistor difference amplifier with every resistor `tol` off
 * its nominal value `r`, found by trying all 16 high/low combinations.
 */
export function diffAmpWorstCommonMode(r = 10e3, tol = 0.01) {
  let worst = 0;
  for (let m = 0; m < 16; m++) {
    const [r1, r2, r3, r4] = [0, 1, 2, 3].map((b) => r * (m & (1 << b) ? 1 + tol : 1 - tol));
    const cm = Math.abs((r4 / (r3 + r4)) * (1 + r2 / r1) - r2 / r1);
    worst = Math.max(worst, cm);
  }
  return worst;
}
