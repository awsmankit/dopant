// Geometry of the 4-bit two's-complement wheel (shared by wheel.jsx and the two wheel figures).

export const N = 4;
export const COUNT = 2 ** N;
export const STEP = (2 * Math.PI) / COUNT;
export const WHEEL = { cx: 280, cy: 234, rIn: 108, rOut: 194 };

export function polar(r, theta, { cx, cy } = WHEEL) {
  return [cx + r * Math.sin(theta), cy - r * Math.cos(theta)];
}

/** Angle measured clockwise from the top for a point (x, y). */
export function angleOf(x, y, { cx, cy } = WHEEL) {
  const t = Math.atan2(x - cx, cy - y);
  return t < 0 ? t + 2 * Math.PI : t;
}

/** A signed value with an explicit sign: +5, −5, 0. */
export const signText = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
