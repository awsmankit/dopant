// Models for the manufacturing-lithography figures. Tested in lithoModel.test.js against hand-worked
// values. Sources are the chapter's: ASML product and "lithography principles" pages, Mack's lecture
// notes, Hu's textbook chapter 3, the SIA and BCG supply-chain report (2021).

// ---------- Rayleigh: CD = k1 · λ / NA ----------
export const K1_FLOOR = 0.25; // ASML and Mack: the physical limit for one exposure
export const SYSTEMS = [
  { id: 'arf-dry', label: 'ArF dry', lambda: 193, na: 0.93 },
  { id: 'arf-imm', label: 'ArF immersion', lambda: 193, na: 1.35 },
  { id: 'euv', label: 'EUV', lambda: 13.5, na: 0.33 },
  { id: 'high-na', label: 'High-NA EUV', lambda: 13.5, na: 0.55 },
];
export const cd = (k1, lambda, na) => (k1 * lambda) / na;
export const pitchFromCd = (c) => 2 * c;
export const impliedK1 = (c, lambda, na) => (c * na) / lambda;
export const dofScale = (lambda, na) => lambda / (na * na);
export const photonEv = (lambdaNm) => 1239.84 / lambdaNm; // E = hc / λ, hc = 1,239.84 eV·nm

// ---------- The fab loop: building one layer ----------
export const STATIONS = [
  { id: 'deposit', label: 'Deposit', short: 'add a film' },
  { id: 'pattern', label: 'Pattern', short: 'lithography' },
  { id: 'etch', label: 'Etch', short: 'remove' },
  { id: 'implant', label: 'Implant', short: 'dope' },
  { id: 'polish', label: 'Polish', short: 'CMP' },
];

// Each step names its station and the cross-section after it. film: none | blanket | line;
// resist: none | blanket | exposed | line; insulator: none | bumpy | flat.
const S0 = { film: 'none', resist: 'none', mask: false, light: false, ions: false, doped: false, insulator: 'none' };
export const LOOP_STEPS = [
  { station: null, title: 'A bare silicon wafer', text: 'The loop starts from clean, polished silicon. Cleaning steps come between almost every step below.', state: { ...S0 } },
  { station: 'deposit', title: 'Deposit a film', text: 'A thin film is grown or deposited over the whole wafer. Here it is the material the layer\'s lines will be made of.', state: { ...S0, film: 'blanket' } },
  { station: 'pattern', title: 'Coat with photoresist', text: 'A light-sensitive coating, the photoresist, is spun on top of the film.', state: { ...S0, film: 'blanket', resist: 'blanket' } },
  { station: 'pattern', title: 'Expose through the mask', text: 'The scanner shines light through the mask. Where the mask is clear, the resist is exposed and its chemistry changes.', state: { ...S0, film: 'blanket', resist: 'exposed', mask: true, light: true } },
  { station: 'pattern', title: 'Develop', text: 'The developer washes the exposed resist away. A resist stencil is left where the mask was dark.', state: { ...S0, film: 'blanket', resist: 'line' } },
  { station: 'etch', title: 'Etch the film', text: 'A plasma etch removes the film wherever the resist does not cover it.', state: { ...S0, film: 'line', resist: 'line' } },
  { station: 'etch', title: 'Strip the resist', text: 'The resist has done its job and is stripped off. The film is now a patterned line.', state: { ...S0, film: 'line' } },
  { station: 'implant', title: 'Implant dopants', text: 'Dopant ions are fired into the silicon. The line blocks them, so doped regions form on either side of it. A short anneal (heating) then repairs the crystal and switches the dopants on.', state: { ...S0, film: 'line', ions: true, doped: true } },
  { station: 'deposit', title: 'Deposit an insulator', text: 'An insulating film is deposited over everything. It follows the bumps of the line below.', state: { ...S0, film: 'line', doped: true, insulator: 'bumpy' } },
  { station: 'polish', title: 'Polish flat (CMP)', text: 'Chemical-mechanical polishing grinds the surface flat, so the next layer\'s lithography is in focus. The next layer starts the loop again.', state: { ...S0, film: 'line', doped: true, insulator: 'flat' } },
];

export const masksUsed = (step) => LOOP_STEPS.slice(0, step + 1).filter((s) => s.state.mask).length;
export const nextStation = (step) => LOOP_STEPS[step + 1]?.station ?? null;
/** Stations already visited by step `step` (inclusive). */
export const visited = (step) => new Set(LOOP_STEPS.slice(0, step + 1).map((s) => s.station).filter(Boolean));

// SIA and BCG (2021): 400 to 1,400 steps; cycle time about 12 weeks, up to 14 to 20 weeks on advanced
// processes.
export const FAB_STEPS = { min: 400, max: 1400 };
export const CYCLE_WEEKS = { typical: 12, advancedMin: 14, advancedMax: 20 };
/** Average days per step if a wafer spends `weeks` in the fab for `steps` steps. */
export const daysPerStep = (weeks, steps) => (weeks * 7) / steps;

// ---------- Multi-patterning: split a dense row of lines over several masks ----------
// ASML NXT:2050i: production resolution down to 38 nm half-pitch (dipole), so 76 nm is the finest
// pitch one immersion exposure prints.
export const ASML_IMMERSION_HALF_PITCH = 38;
export const SINGLE_PITCH = pitchFromCd(ASML_IMMERSION_HALF_PITCH);
export const MASK_NAMES = ['A', 'B', 'C'];
export const WINDOW_NM = 320;
export const PITCH_MIN = 24;
export const PITCH_MAX = 120;

export function linePositions(pitch, window = WINDOW_NM) {
  const xs = [];
  for (let i = 0; i * pitch <= window + 1e-9; i++) xs.push(i * pitch);
  return xs;
}

/** Pairs [i, j] on the same mask that sit closer than one exposure can print. */
export function conflicts(xs, masks, minPitch = SINGLE_PITCH) {
  const out = [];
  for (let i = 0; i < xs.length; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      if (masks[i] === masks[j] && xs[j] - xs[i] < minPitch - 1e-9) out.push([i, j]);
    }
  }
  return out;
}

/** The tightest pitch on mask m (Infinity if it carries fewer than two lines). */
export function maskPitch(xs, masks, m) {
  const mine = xs.filter((_, i) => masks[i] === m);
  let best = Infinity;
  for (let i = 1; i < mine.length; i++) best = Math.min(best, mine[i] - mine[i - 1]);
  return best;
}

/** Fewest masks that can print a regular pitch, each mask taking every k-th line. */
export const masksNeeded = (pitch, minPitch = SINGLE_PITCH) => Math.max(1, Math.ceil(minPitch / pitch - 1e-9));
export const alternate = (n, k) => Array.from({ length: n }, (_, i) => i % k);
export const masksInUse = (masks) => new Set(masks).size;

// ---------- OPC: a blurred image of the mask, thresholded ----------
// The aerial image is the mask (a union of disjoint rectangles) blurred by a Gaussian of width SIGMA,
// which for rectangles has a closed form in erf. A simplification of real optics and resist, for
// teaching only. Units are nanometres.

/** erf by Abramowitz and Stegun 7.1.26 (absolute error below 1.5e-7). */
export function erf(x) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

const band = (u, u0, u1, sigma) => 0.5 * (erf((u - u0) / (Math.SQRT2 * sigma)) - erf((u - u1) / (Math.SQRT2 * sigma)));

export function rectIntensity(x, y, r, sigma) {
  return band(x, r.x0, r.x1, sigma) * band(y, r.y0, r.y1, sigma);
}

export function intensity(x, y, rects, sigma) {
  let s = 0;
  for (const r of rects) s += rectIntensity(x, y, r, sigma);
  return s;
}

// The drawn shape: an L-shaped wire. The vertical arm runs up out of the window; the horizontal arm
// ends in a line end. y points down.
export const OPC = {
  w: 40, // line width
  sigma: 20, // blur
  armTop: -400, // the vertical arm continues far above the window
  cornerY: 160, // bottom edge of the horizontal arm (outer corner at x = 0)
  endX: 170, // the drawn line end
  view: { x0: -50, x1: 240, y0: 20, y1: 210 },
};

/** Exposure set so that a long, straight line prints at its drawn width ("dose to size"). */
export const threshold = (w = OPC.w, sigma = OPC.sigma) => 0.5 * erf(w / (Math.SQRT2 * sigma));

/**
 * Mask rectangles for the L with an optional hammerhead (length e, overhang h each side) at the line
 * end and a serif of size s centred on the outer corner. All rectangles are disjoint.
 */
export function maskRects({ e = 0, h = 0, s = 0 } = {}, g = OPC) {
  const { w, armTop, cornerY, endX } = g;
  const rects = [
    { x0: 0, x1: w, y0: armTop, y1: cornerY, part: 'drawn' }, // vertical arm, including the corner square
    { x0: w, x1: endX, y0: cornerY - w, y1: cornerY, part: 'drawn' }, // horizontal arm
  ];
  if (e > 0) rects.push({ x0: endX, x1: endX + e, y0: cornerY - w - h, y1: cornerY + h, part: 'opc' });
  if (s > 0) {
    rects.push({ x0: -s / 2, x1: 0, y0: cornerY - s / 2, y1: cornerY + s / 2, part: 'opc' });
    rects.push({ x0: 0, x1: s / 2, y0: cornerY, y1: cornerY + s / 2, part: 'opc' });
  }
  return rects;
}

function crossing(f, a, b, t) {
  // f(a) above t, f(b) below t: bisection for the point where f = t.
  let lo = a;
  let hi = b;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (f(m) >= t) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** Where the printed line end lands on the centreline of the horizontal arm. */
export function printedEnd(rects, g = OPC) {
  const y = g.cornerY - g.w / 2;
  const t = threshold(g.w, g.sigma);
  return crossing((x) => intensity(x, y, rects, g.sigma), g.endX - 60, g.endX + 60, t);
}

/** Line-end pull-back: drawn end minus printed end (positive means the print is too short). */
export const pullback = (rects, g = OPC) => g.endX - printedEnd(rects, g);

/** How far the printed edge sits inside the drawn outer corner, measured along the diagonal. */
export function cornerLoss(rects, g = OPC) {
  const t = threshold(g.w, g.sigma);
  const f = (d) => intensity(d / Math.SQRT2, g.cornerY - d / Math.SQRT2, rects, g.sigma);
  const outside = -40;
  if (f(outside) >= t) return 0; // the print already covers the corner
  return crossing((d) => -f(d), outside, g.w * Math.SQRT2 / 2, -t);
}

/** Hammerhead length (with overhang half of it) that brings the pull-back to zero. */
export function hammerheadForZero(g = OPC) {
  let lo = 0;
  let hi = 80;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (pullback(maskRects({ e: m, h: m / 2 }, g), g) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/**
 * The printed shape as horizontal runs, one per row: [{ y, x0, x1 }], with the run ends interpolated
 * between grid points. Used to draw the print.
 */
export function printedRuns(rects, g = OPC, step = 2) {
  const t = threshold(g.w, g.sigma);
  const { x0, x1, y0, y1 } = g.view;
  const runs = [];
  for (let y = y0; y <= y1; y += step) {
    let prevX = x0;
    let prev = intensity(prevX, y, rects, g.sigma) - t;
    let start = prev >= 0 ? x0 : null;
    for (let x = x0 + step; x <= x1 + 1e-9; x += step) {
      const v = intensity(x, y, rects, g.sigma) - t;
      if (prev < 0 && v >= 0) start = prevX + (step * -prev) / (v - prev);
      if (prev >= 0 && v < 0 && start !== null) {
        runs.push({ y, x0: start, x1: prevX + (step * prev) / (prev - v) });
        start = null;
      }
      prev = v;
      prevX = x;
    }
    if (start !== null) runs.push({ y, x0: start, x1: x1 });
  }
  return runs;
}

/** Serif size that brings the corner loss to zero. */
export function serifForZero(g = OPC) {
  let lo = 0;
  let hi = 60;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (cornerLoss(maskRects({ s: m }, g), g) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** How far the print spills outside the drawn outer edges near the corner (nm, 0 if it does not). */
export function bulge(rects, g = OPC) {
  const runs = printedRuns(rects, g, 1);
  const left = Math.max(0, ...runs.map((r) => -r.x0));
  const below = Math.max(0, ...runs.filter((r) => r.x0 < g.w).map((r) => r.y - g.cornerY));
  return Math.max(left, below);
}

// The "Corrected" preset: the hammerhead that puts the line end on target, and a serif that cuts the
// corner loss by more than half while spilling under 2 nm outside the edges. A serif that removes the
// loss entirely spills more than 4 nm, which is why corner rounding is only ever reduced.
export const SERIF_PRESET = 24;
