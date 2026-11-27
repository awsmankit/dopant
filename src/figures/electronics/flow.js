// How fast the "moving charge" dashes drawn on a schematic wire travel. This is a visual cue only:
// real drift speeds are millimetres per hour. Speed grows with the logarithm of the current so that
// microamps and amps are both visible; the figures say "faster dashes = more current", nothing more.

const I_MIN = 1e-7; // below this, draw no motion at all
const I_REF = 1; // 1 A moves fastest

/** Seconds for one dash period to pass, or 0 for "no motion". */
export function flowPeriodSeconds(amps) {
  const a = Math.abs(amps);
  if (!(a > I_MIN)) return 0;
  const t = Math.min(1, Math.log10(a / I_MIN) / Math.log10(I_REF / I_MIN)); // 0..1
  return Number((2.4 - 2.1 * t).toFixed(3)); // 2.4 s (tiny current) down to 0.3 s (1 A and above)
}
