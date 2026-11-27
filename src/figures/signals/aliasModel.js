// Model for aliasing-waveform. A tone at f sampled at fs is indistinguishable from a tone at f - m·fs
// for the integer m nearest f/fs; the apparent (alias) frequency is |f - m·fs|, which always lies
// between 0 and the Nyquist frequency fs/2 (chapter: "Sampling, Nyquist and aliasing").

export const UNO_FS = 125e3 / 13; // 16 MHz / 128 = 125 kHz ADC clock, 13 cycles per conversion
export const SIGNAL_F = 10e3;

export const nyquist = (fs) => fs / 2;
export const nearestMultiple = (f, fs) => Math.round(f / fs);
export const aliasFrequency = (f, fs) => Math.abs(f - nearestMultiple(f, fs) * fs);

/** The lowest-frequency sine that passes through every sample of sin(2π f t). */
export const reconstruct = (t, f, fs) => Math.sin(2 * Math.PI * (f - nearestMultiple(f, fs) * fs) * t);

/** Sample instants and values of sin(2π f t) from t0 to t1. */
export function samplesOf(f, fs, t0, t1) {
  const out = [];
  for (let k = Math.ceil(t0 * fs - 1e-9); k / fs <= t1 + 1e-12; k++) out.push([k / fs, Math.sin(2 * Math.PI * f * (k / fs))]);
  return out;
}
