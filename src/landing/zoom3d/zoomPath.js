// The camera path for the 3D zoom: one continuous zoom from the board to the transistors.
//
// The camera never moves far: it orbits the origin at a fixed distance. Instead the model is scaled
// and shifted so the point of interest sits at the origin, `s` scene units per millimetre. Positions
// are subtracted in JavaScript's 64-bit numbers before they reach the GPU's 32-bit floats, so a
// transistor 7 mm from the board's centre still lands to within a fraction of a nanometre.
import { ORIGINS, GATE, ROW } from './vega10.js';

export const RADIUS = 10; // camera distance, scene units
export const FOV = 30; // vertical field of view, degrees
const VIEW = 2 * RADIUS * Math.tan(((FOV / 2) * Math.PI) / 180); // view height at the focus, scene units

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// One frame per step: focus (mm), the width in mm that fills the view, camera elevation and azimuth
// (degrees; azimuth 0 looks from the PCIe edge, positive turns towards the tail).
export const FRAMES = [
  { focus: [-16, 0, 6], span: 312, el: 58, az: -22 },
  { focus: add(ORIGINS.package, [0, 2.6, 1.5]), span: 60, el: 44, az: -24 },
  { focus: add(ORIGINS.die, [0, 0, 1.6]), span: 29.5, el: 82, az: 0 },
  { focus: add(ORIGINS.spot, [GATE.pitch * 2e-6, 40e-6, ROW * 0.75e-6]), span: 640e-6, el: 50, az: -14 },
].map((f) => ({ ...f, s: VIEW / f.span }));

const clamp01 = (t) => Math.min(1, Math.max(0, t));
// Rests at each step, moves between them: the middle 70 % of the scroll between two steps is motion.
const ease = (t) => {
  const x = clamp01((t - 0.15) / 0.7);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/**
 * Camera state at continuous step position p (0 = board … 3 = transistors): { focus, s, el, az }.
 * Scale changes on a log scale; the target of the next step glides to the centre of the view at a
 * steady rate in log-zoom, so it never runs off screen while the view grows 45,000 times.
 */
export function frameAt(p) {
  const last = FRAMES.length - 1;
  const q = Math.min(last, Math.max(0, p));
  const i = Math.min(last - 1, Math.floor(q));
  const a = FRAMES[i];
  const b = FRAMES[i + 1];
  const t = ease(q - i);
  const s = a.s * Math.pow(b.s / a.s, t);
  // focus = b - (b - a) · (a.s / s) · (1 - t): the screen offset of b shrinks linearly with log-zoom
  const k = (a.s / s) * (1 - t);
  const focus = [0, 1, 2].map((j) => b.focus[j] - (b.focus[j] - a.focus[j]) * k);
  return { focus, s, el: a.el + (b.el - a.el) * t, az: a.az + (b.az - a.az) * t, t, i };
}
