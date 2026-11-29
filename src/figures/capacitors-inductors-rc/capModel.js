// Maths for the two capacitor chapters: capacitors-rc-timing (capacitor basics, RC charging, the
// debouncer) and capacitors-inductors-rc (filters, inductors, real capacitors). Pure functions; tested
// in capModel.test.js against the numbers printed in those chapters.

// ---------- capacitor basics: Q = C V, E = ½ C V², I = C dV/dt ----------

export const charge = (c, v) => c * v;
export const capEnergy = (c, v) => 0.5 * c * v * v;
export const capCurrent = (c, dv, dt) => (c * dv) / dt;

/** Segments of a piecewise-linear voltage [[t, v], ...] with the current each one draws. */
export function segmentCurrents(c, knots) {
  const out = [];
  for (let k = 1; k < knots.length; k++) {
    const [t0, v0] = knots[k - 1];
    const [t1, v1] = knots[k];
    out.push({ t0, t1, v0, v1, i: capCurrent(c, v1 - v0, t1 - t0) });
  }
  return out;
}

/** Voltage at time t on a piecewise-linear waveform. */
export function voltageAt(knots, t) {
  if (t <= knots[0][0]) return knots[0][1];
  for (let k = 1; k < knots.length; k++) {
    const [t0, v0] = knots[k - 1];
    const [t1, v1] = knots[k];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return knots[knots.length - 1][1];
}

// ---------- RC charging as closing a gap ----------

/** Fraction of the starting gap still left after n time constants: e^-n (36.8 % after one). */
export const gapLeft = (n) => Math.exp(-n);
/** Capacitor voltage t seconds into a run from v0 toward vEnd with time constant tau. */
export const rcVoltage = (t, tau, v0, vEnd) => vEnd + (v0 - vEnd) * Math.exp(-t / tau);
/** The gap across the resistor sets the current (Ohm's law), and the current sets how fast C rises. */
export const gapCurrent = (gap, r) => gap / r;
export const riseRate = (i, c) => i / c; // volts per second

// ---------- RC low-pass and high-pass filters ----------

export const cutoff = (r, c) => 1 / (2 * Math.PI * r * c);
export const lowPassGain = (f, fc) => 1 / Math.sqrt(1 + (f / fc) ** 2);
export const highPassGain = (f, fc) => (f / fc) / Math.sqrt(1 + (f / fc) ** 2);
export const toDb = (g) => 20 * Math.log10(g);
/** Phase of the output relative to the input, in degrees (negative = lags). */
export const lowPassPhase = (f, fc) => (-Math.atan(f / fc) * 180) / Math.PI;
export const highPassPhase = (f, fc) => 90 + lowPassPhase(f, fc);

// ---------- RL circuit: V = L dI/dt, τ = L / R, E = ½ L I² ----------

export const rlTau = (l, r) => l / r;
export const inductorEnergy = (l, i) => 0.5 * l * i * i;
/** Current n time constants after the switch moves, from i0 toward iFinal. */
export const rlCurrent = (n, i0, iFinal) => iFinal + (i0 - iFinal) * Math.exp(-n);
/** Voltage across the coil in the series loop: whatever the source leaves after the resistor. */
export const coilVoltage = (vSource, i, r) => vSource - i * r;

// ---------- a real capacitor: C in series with ESR and ESL ----------

export const selfResonance = (c, l) => 1 / (2 * Math.PI * Math.sqrt(l * c));
/** |Z| of C + ESR + ESL in series at frequency f. */
export function realCapImpedance(f, { c, esr, esl }) {
  const w = 2 * Math.PI * f;
  return Math.hypot(esr, w * esl - 1 / (w * c));
}
export const idealCapImpedance = (f, c) => 1 / (2 * Math.PI * f * c);
export const idealInductorImpedance = (f, l) => 2 * Math.PI * f * l;

// ---------- switch debouncer: R1 pull-up, C to ground, switch + R2 to ground, Schmitt input ----------

export const DEBOUNCE = { vcc: 5, r1: 10e3, r2: 1e3, c: 1e-6, vRise: 3.0, vFall: 1.5 };

export const parallel = (a, b) => (a * b) / (a + b);

/** Where node A heads, and how fast, with the switch closed or open. */
export function nodeTarget(closed, p = DEBOUNCE) {
  return closed
    ? { v: (p.vcc * p.r2) / (p.r1 + p.r2), tau: parallel(p.r1, p.r2) * p.c }
    : { v: p.vcc, tau: p.r1 * p.c };
}

/** Time for an exponential from v0 toward target (time constant tau) to reach vTh, or Infinity. */
export function timeToReach(v0, target, tau, vTh) {
  if (vTh === target) return Infinity; // an exponential never quite arrives
  const a = (v0 - target) / (vTh - target);
  if (a < 0) return Infinity; // the target lies between: it never gets there
  if (a < 1) return 0; // already past the threshold
  return tau * Math.log(a);
}

/**
 * A press and a release, each followed by contact bounce lasting `bounce` seconds. Returns the switch
 * intervals [{ t0, t1, closed }] from 0 to tEnd. The bounce pattern is fixed (fractions of `bounce`),
 * so the learner sees the same contacts each time and only the circuit changes.
 */
const PRESS_FR = [0.1, 0.12, 0.08, 0.16, 0.1, 0.18, 0.08, 0.18]; // closed, open, closed, open, ...
const RELEASE_FR = [0.1, 0.12, 0.14, 0.1, 0.2, 0.12, 0.22]; // open, closed, open, closed, ...
export function bouncePattern({ press = 3e-3, release = 22e-3, bounce = 2e-3, tEnd = 50e-3 } = {}) {
  const out = [];
  let t = 0;
  const push = (t1, closed) => {
    if (t1 > t) out.push({ t0: t, t1, closed });
    t = t1;
  };
  push(press, false);
  PRESS_FR.forEach((fr, k) => push(t + fr * bounce, k % 2 === 0));
  push(release, true);
  RELEASE_FR.forEach((fr, k) => push(t + fr * bounce, k % 2 === 1));
  push(tEnd, false);
  return out;
}

/**
 * Exact piecewise solution of node A and the Schmitt input's reading. Node A starts at vcc (released,
 * settled). Returns { edges: [{ t, level }], samples: [[t, v]], firstContact, lastOpen }.
 */
export function simulateDebounce(intervals, p = DEBOUNCE, samplesPer = 40) {
  let v = p.vcc;
  let high = true;
  const edges = [];
  const samples = [[intervals[0].t0, v]];
  for (const { t0, t1, closed } of intervals) {
    const { v: target, tau } = nodeTarget(closed, p);
    const vTh = high ? p.vFall : p.vRise;
    const dt = timeToReach(v, target, tau, vTh);
    const crosses = high ? target < p.vFall : target > p.vRise;
    if (crosses && dt <= t1 - t0) {
      high = !high;
      edges.push({ t: t0 + dt, level: high ? 'high' : 'low' });
    }
    const v0 = v;
    const n = Math.max(2, Math.ceil(samplesPer * Math.min(1, (t1 - t0) / tau)) + 2);
    for (let k = 1; k <= n; k++) {
      const t = t0 + ((t1 - t0) * k) / n;
      samples.push([t, target + (v0 - target) * Math.exp(-(t - t0) / tau)]);
    }
    v = target + (v0 - target) * Math.exp(-(t1 - t0) / tau);
  }
  const firstContact = intervals.find((s) => s.closed)?.t0 ?? 0;
  const lastOpen = [...intervals].reverse().find((s, k, arr) => !s.closed && arr[k + 1]?.closed)?.t0 ?? 0;
  return { edges, samples, firstContact, lastOpen };
}
