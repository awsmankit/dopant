// Read-out formatting for this chapter's figures (units with a space, a real minus sign).

/** "1.20 V", "−0.35 V": a signed voltage with a real minus sign. */
export function signedVolts(v, digits = 2) {
  const s = Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v;
  return `${s < 0 ? '−' : ''}${Math.abs(s).toFixed(digits)} V`;
}

/** Frequency with a unit: 109 kHz, 1.2 MHz, 8.6 Hz. */
export function hertz(f) {
  const sig = (v) => String(Number(v.toPrecision(3)));
  if (f >= 1e6) return `${sig(f / 1e6)} MHz`;
  if (f >= 1e3) return `${sig(f / 1e3)} kHz`;
  return `${sig(f)} Hz`;
}
