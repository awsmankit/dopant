import { signal } from '../kit/theme.js';

/** Colour for a logic level: 1 orange, 0 blue, unknown (null) grey. */
export const levelColor = (v) => (v === 1 ? signal.high : v === 0 ? signal.low : signal.highZ);

/** Formats a voltage measured from the midpoint: +0.5 V, +45 mV, −45 mV, or "midpoint". */
export function fmtMid(v) {
  if (Math.abs(v) < 1e-9) return 'midpoint';
  const sign = v > 0 ? '+' : '−';
  const a = Math.abs(v);
  return a >= 0.1 ? `${sign}${Number(a.toFixed(2))} V` : `${sign}${Math.round(a * 1000)} mV`;
}
