// Model for the metastability-resolution figure (latches-flip-flops chapter, Ginosar's tutorial example).
// All times in seconds unless the name says otherwise.

export const META = {
  tau: 10e-12, // latch resolution time constant
  tw: 20e-12, // vulnerable window
  fc: 1e9, // clock frequency
  fd: 1e8, // data change rate
};

export const YEAR = 365.25 * 24 * 3600;
export const DAY = 24 * 3600;
export const AGE_OF_UNIVERSE = 13.8e9 * YEAR;

/** Node-difference growth near the balance point: dV(t) = dV0 * e^(t / tau). */
export const deltaV = (dv0, t, tau = META.tau) => dv0 * Math.exp(t / tau);

/** Time for a starting difference dv0 to grow to the legal level vLegal. */
export const resolveTime = (dv0, vLegal, tau = META.tau) => (dv0 >= vLegal ? 0 : tau * Math.log(vLegal / dv0));

/** Rate of entering metastability: TW * FC * FD (per second). */
export const entryRate = (p = META) => p.tw * p.fc * p.fd;

/** MTBF = e^(S / tau) / (TW * FC * FD), in seconds. */
export const mtbf = (s, p = META) => Math.exp(s / p.tau) / entryRate(p);

/** Extra resolution time that multiplies the MTBF by ten: tau * ln 10. */
export const perDecade = (p = META) => p.tau * Math.log(10);

/** Superscript digits for exponents: sup(-12) -> "⁻¹²". */
export const sup = (e) => String(e).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);

/** Human-readable duration ("243 s", "62 days", "8.2 × 10^7 years"). */
export function humanTime(sec) {
  if (sec < 1e-3) return `${(sec * 1e6).toPrecision(2)} µs`;
  if (sec < 1) return `${(sec * 1e3).toPrecision(2)} ms`;
  if (sec < 600) return `${Math.round(sec)} s`;
  if (sec < 2 * 3600) return `${Math.round(sec / 60)} minutes`;
  if (sec < 2 * DAY) return `${Math.round(sec / 3600)} hours`;
  if (sec < YEAR) return `${Math.round(sec / DAY)} days`;
  const y = sec / YEAR;
  if (y < 1000) return `${y.toPrecision(2)} years`;
  const e = Math.floor(Math.log10(y));
  return `${(y / 10 ** e).toFixed(1)} × 10${sup(e)} years`;
}
