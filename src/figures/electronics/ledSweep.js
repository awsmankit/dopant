// The LED resistor worked example (diodes chapter). The chapter's method: treat the LED's forward
// voltage V_F as a property of the part you happened to receive, anywhere between its datasheet
// typical and maximum, and the resistor sets the current from what is left: I = (Vs - V_F) / R.
export const LEDS = {
  red: { label: 'Red (Vishay TLHR5400)', vfTyp: 2.0, vfMax: 3.0, color: '#d42a1e', soft: '#f3b2a6' },
  blue: { label: 'Blue (Kingbright WP7113PBC/A)', vfTyp: 3.2, vfMax: 4.0, color: '#2457b5', soft: '#b5c8ee' },
};
export const LED_LIMIT = 0.03; // A, the TLHR5400's DC maximum the chapter quotes
export const SUPPLIES = [3.3, 5, 9, 12];
export const PRESETS = [
  { id: 'a', label: 'A: red, 5 V, 330 Ω', led: 'red', vs: 5, r: 330 },
  { id: 'b', label: 'B: blue, 3.3 V, 10 Ω', led: 'blue', vs: 3.3, r: 10 },
  { id: 'c', label: 'Fix: blue, 5 V, 180 Ω', led: 'blue', vs: 5, r: 180 },
];

/** LED current with forward voltage vf, supply vs and series resistor r (0 if vf >= vs). */
export function ledCurrent(vs, vf, r) {
  return Math.max(0, (vs - vf) / r);
}

/** Current for the typical and the maximum-V_F part, and the ratio between them. */
export function currentSpread(vs, r, led) {
  const iTyp = ledCurrent(vs, led.vfTyp, r);
  const iMax = ledCurrent(vs, led.vfMax, r);
  return { iTyp, iMax, headroom: vs - led.vfTyp, ratio: iMax > 0 ? iTyp / iMax : Infinity };
}

/** How much the current moves for a change dVf in forward voltage: dI = dVf / R. */
export const currentShift = (dVf, r) => dVf / r;
