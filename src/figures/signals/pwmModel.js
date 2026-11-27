// Model for pwm-rc-dac-waveform: an Arduino PWM output (0 or VCC, duty n/255) into an RC low-pass,
// R = 10 kΩ, C = 1 µF (RC = 10 ms), as in the chapter. The capacitor voltage is computed exactly,
// segment by segment, as charging towards VCC while the pin is high and discharging towards 0 while
// it is low. The chapter's first-order ripple estimate VCC·D(1−D)/(f·R·C) is provided for comparison.

export const VCC = 5;
export const R = 10e3;
export const C = 1e-6;
export const TAU = R * C;
export const FREQS = [
  { f: 490.2, label: '490 Hz', note: 'default, pin 9' },
  { f: 976.6, label: '977 Hz', note: 'default, pins 5 and 6' },
  { f: 16e6 / 510, label: '31.4 kHz', note: 'pin 9, timer 1 prescaler 1' },
];

export const dutyOf = (n) => n / 255;
export const average = (n) => VCC * dutyOf(n);
export const STEP = VCC / 255;

/** Chapter's first-order ripple estimate (peak-to-peak). */
export const rippleEstimate = (d, f, tau = TAU) => (VCC * d * (1 - d)) / (f * tau);

/** Exact steady-state ripple: returns { vmax, vmin, pp }. */
export function steadyRipple(d, f, tau = TAU) {
  if (d <= 0) return { vmax: 0, vmin: 0, pp: 0 };
  if (d >= 1) return { vmax: VCC, vmin: VCC, pp: 0 };
  const T = 1 / f;
  const ea = Math.exp((-d * T) / tau);
  const eb = Math.exp((-(1 - d) * T) / tau);
  const vmax = (VCC * (1 - ea)) / (1 - ea * eb);
  const vmin = vmax * eb;
  return { vmax, vmin, pp: vmax - vmin };
}

/** Capacitor voltage at the switching instants from t = 0 (starting at 0 V) up to tEnd: [[t, v]]. */
export function startup(d, f, tEnd, tau = TAU) {
  const T = 1 / f;
  const pts = [[0, 0]];
  let v = 0;
  for (let t0 = 0; t0 < tEnd; t0 += T) {
    const th = Math.min(d * T, tEnd - t0);
    v = VCC + (v - VCC) * Math.exp(-th / tau);
    pts.push([t0 + th, v]);
    if (t0 + th >= tEnd) break;
    const tl = Math.min((1 - d) * T, tEnd - t0 - th);
    v *= Math.exp(-tl / tau);
    pts.push([t0 + th + tl, v]);
  }
  return pts;
}

/** Steady-state capacitor voltage over `periods` periods, finely sampled: [[t, v]]. */
export function steadyWave(d, f, periods = 3, perSeg = 40, tau = TAU) {
  const T = 1 / f;
  const { vmin } = steadyRipple(d, f, tau);
  const pts = [];
  let v = vmin;
  for (let p = 0; p < periods; p++) {
    for (let i = 0; i <= perSeg; i++) pts.push([p * T + (i / perSeg) * d * T, VCC + (vmin - VCC) * Math.exp(-((i / perSeg) * d * T) / tau)]);
    v = VCC + (vmin - VCC) * Math.exp((-d * T) / tau);
    for (let i = 1; i <= perSeg; i++) pts.push([p * T + d * T + (i / perSeg) * (1 - d) * T, v * Math.exp(-((i / perSeg) * (1 - d) * T) / tau)]);
  }
  return pts;
}

/** Time to settle within 1 %: ln(100) time constants. */
export const settle1pct = (tau = TAU) => Math.log(100) * tau;
