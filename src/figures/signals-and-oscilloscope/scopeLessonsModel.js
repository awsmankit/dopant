// Maths for the new drawings in "Signals, frequency and the oscilloscope". Pure, so it is unit-tested
// (scopeLessonsModel.test.js). Every number restates the chapter (src/content/signals-and-oscilloscope.md)
// or follows from a definition; the sources are listed there.

// ---------------------------------------------------------------------------------------------------
// Basic signal arithmetic

/** Frequency, duty cycle, mean and RMS of a 0 to vHigh pulse train. Mean = duty × V, RMS = V × √duty. */
export function pulseStats(vHigh, period, highTime) {
  const duty = highTime / period;
  return { f: 1 / period, duty, mean: duty * vHigh, rms: vHigh * Math.sqrt(duty) };
}

/** Width and height of a 10 × 8 division screen. */
export const screenSpan = (tDiv, vDiv, divX = 10, divY = 8) => ({ time: tDiv * divX, volts: vDiv * divY });

/** Sample rate a fixed record length forces on a time base: points / (time/div × divisions). */
export const sampleRate = (points, tDiv, divX = 10) => points / (tDiv * divX);

/** Apparent frequency of a sine of frequency f sampled at fs (folded into 0 … fs/2). */
export function aliasFrequency(f, fs) {
  const r = f % fs;
  return Math.min(r, fs - r);
}

// ---------------------------------------------------------------------------------------------------
// Lesson "The scope draws volts against time": a 1 MHz, 0 to 3.3 V square wave on a scope screen.

export const SQ = { f: 1e6, v: 3.3, ramp: 25e-9 }; // ramp: full edge width (illustrative)
export const T_DIVS = [100e-9, 200e-9, 500e-9, 1e-6, 2e-6];
export const V_DIVS = [0.5, 1, 2];

/**
 * The square wave as the scope's input sees it. Rising edge centred on t = 0, falling edge on T/2.
 * AC coupling removes the mean (half of v for a 50 % square wave).
 */
export function squareAt(t, coupling = 'dc', { f, v, ramp } = SQ) {
  const T = 1 / f;
  const p = ((t % T) + T) % T;
  const up = (x) => Math.min(1, Math.max(0, x / ramp + 0.5));
  let y;
  if (p < T / 4) y = up(p);
  else if (p < (3 * T) / 4) y = 1 - up(p - T / 2);
  else y = up(p - T);
  return v * y - (coupling === 'ac' ? v / 2 : 0);
}

/** Lowest and highest voltage of the coupled square wave. */
export const squareRange = (coupling, { v } = SQ) => (coupling === 'ac' ? [-v / 2, v / 2] : [0, v]);

/**
 * Where an edge trigger fires inside one period, or null if the level is never crossed (then an
 * auto-mode scope draws untriggered sweeps that do not line up).
 */
export function triggerTime(level, slope, coupling = 'dc', sq = SQ) {
  const [lo, hi] = squareRange(coupling, sq);
  if (!(level > lo && level < hi)) return null;
  const k = (level - lo) / (hi - lo); // fraction of the way up the edge
  return slope === 'rising' ? sq.ramp * (k - 0.5) : 1 / sq.f / 2 + sq.ramp * (0.5 - k);
}

// ---------------------------------------------------------------------------------------------------
// Lesson "The probe is part of the circuit": ground-lead inductance rings with the probe-tip capacitance.

export const PROBE = {
  nhPerInch: 25, // Keysight: extension wires can add as much as 25 nH per inch
  tipC: 10e-12, // the chapter's assumed tip capacitance
  sourceR: 50, // illustrative damping: a 50 ohm source
  v: 3.3,
  rise: 1e-9, // 10-90 % rise time of the clean edge
};

export const leadInductance = (inches, nhPerInch = PROBE.nhPerInch) => inches * nhPerInch * 1e-9;
/** Resonant frequency of an LC circuit: 1 / (2π √(LC)). */
export const ringFrequency = (L, C) => 1 / (2 * Math.PI * Math.sqrt(L * C));
/** Damping ratio of a series RLC: ζ = (R / 2) √(C / L). */
export const dampingRatio = (R, L, C) => (R / 2) * Math.sqrt(C / L);

/**
 * Voltage the scope sees (across the tip capacitance) when a linear 0 to v edge with 10-90 % rise time
 * `rise` starting at t0 drives the series R, lead L and tip C. RK4 integration; returns [[t, v], ...].
 */
export function probeResponse(inches, { t0 = 5e-9, t1 = 50e-9, dt = 5e-12, ...over } = {}) {
  const p = { ...PROBE, ...over };
  const L = leadInductance(inches, p.nhPerInch);
  const C = p.tipC;
  const R = p.sourceR;
  const ramp = p.rise / 0.8;
  const vin = (t) => p.v * Math.min(1, Math.max(0, (t - t0) / ramp));
  // state: vc (capacitor voltage), i (loop current)
  const d = (t, vc, i) => [i / C, (vin(t) - R * i - vc) / L];
  let vc = 0;
  let i = 0;
  const pts = [];
  const every = Math.max(1, Math.round(50e-12 / dt));
  const n = Math.round(t1 / dt);
  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    if (k % every === 0) pts.push([t, vc]);
    const a = d(t, vc, i);
    const b = d(t + dt / 2, vc + (dt / 2) * a[0], i + (dt / 2) * a[1]);
    const c = d(t + dt / 2, vc + (dt / 2) * b[0], i + (dt / 2) * b[1]);
    const e = d(t + dt, vc + dt * c[0], i + dt * c[1]);
    vc += (dt / 6) * (a[0] + 2 * b[0] + 2 * c[0] + e[0]);
    i += (dt / 6) * (a[1] + 2 * b[1] + 2 * c[1] + e[1]);
  }
  return pts;
}

/** Highest voltage in a list of points. */
export const peakOf = (pts) => pts.reduce((m, [, v]) => Math.max(m, v), -Infinity);

// ---------------------------------------------------------------------------------------------------
// Lesson "Read a scope screen": the chapter's worked screenshot.
// CH1 1 V/div, 500 ns/div, DC, trigger CH1 rising at 2.5 V (centre of the screen), 0 to 5 V pulses,
// 4 divisions apart, 1 division high, overshoot 0.6 division after each rising edge.

export const SHOT = {
  vDiv: 1,
  tDiv: 500e-9,
  v: 5,
  period: 2e-6,
  high: 500e-9,
  overshoot: 0.6,
  absMax: 5.5, // ATmega328P: VCC + 0.5 V at VCC = 5 V
  ringPeriod: 60e-9, // illustrative ripple period
  edge: 15e-9, // illustrative edge width
};

/** Damping ratio that gives a second-order step response an overshoot of `os` (as a fraction). */
export function zetaForOvershoot(os) {
  const l = Math.log(os);
  return -l / Math.sqrt(Math.PI ** 2 + l * l);
}

/** Underdamped second-order step response (0 → 1) with damping ζ and damped period Td, at time t ≥ 0. */
export function step2(t, zeta, Td) {
  if (t <= 0) return 0;
  const wd = (2 * Math.PI) / Td;
  const wn = wd / Math.sqrt(1 - zeta * zeta);
  const phi = Math.acos(zeta);
  return 1 - (Math.exp(-zeta * wn * t) / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t + phi);
}

/** The screenshot's pulse train, rising edges at t = 0, ±period, ...; ringing on rising edges only. */
export function shotAt(t, s = SHOT) {
  const p = ((t % s.period) + s.period) % s.period;
  const zeta = zetaForOvershoot(s.overshoot / s.v);
  if (p < s.high) return s.v * step2(p, zeta, s.ringPeriod);
  const q = p - s.high;
  const fromHigh = s.v * step2(s.high, zeta, s.ringPeriod);
  return fromHigh * Math.max(0, 1 - q / s.edge);
}

/**
 * What a pair of time cursors has measured on the screenshot, if it matches something the chapter reads
 * off it: one period, the high time, or two periods. Tolerance: a tenth of a division.
 */
export function readCursors(dt, s = SHOT) {
  const d = Math.abs(dt);
  const tol = s.tDiv / 10 + 1e-12;
  const stats = pulseStats(s.v, s.period, s.high);
  if (Math.abs(d - s.period) <= tol) return { kind: 'period', divs: d / s.tDiv, f: stats.f };
  if (Math.abs(d - s.high) <= tol) return { kind: 'high', divs: d / s.tDiv, duty: stats.duty };
  if (Math.abs(d - 2 * s.period) <= tol) return { kind: 'two-periods', divs: d / s.tDiv, f: stats.f };
  return { kind: 'none', divs: d / s.tDiv };
}
