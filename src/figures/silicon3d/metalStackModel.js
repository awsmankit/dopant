// Model for the metal-stack-cross-section figure: the SKY130 back end of line, with the numbers the
// chapter prints from the SKY130 technology LEF, plus the geometry of the 3D scene (in micrometres).
import { seeded } from './rng.js';

// dir: preferred routing direction in the layout. 'h' wires run along x, 'v' wires run along z.
// pitch is the spacing between neighbouring tracks (for li1 the chapter gives 0.46 µm in x and 0.34 µm in
// y; li1 runs vertically, so its tracks repeat along x at 0.46 µm).
export const LAYERS = [
  { id: 'li1', dir: 'v', pitch: 0.46, pitchY: 0.34, minWidth: 0.17, thickness: 0.1, sheetR: 12.2, color: '#f2b98a', note: 'Local interconnect: short hops inside and between neighbouring cells.' },
  { id: 'met1', dir: 'h', pitch: 0.34, minWidth: 0.14, thickness: 0.35, sheetR: 0.125, color: '#3d6fd6', note: 'First metal: the cell power rails and short local wires.' },
  { id: 'met2', dir: 'v', pitch: 0.46, minWidth: 0.14, thickness: 0.35, sheetR: 0.125, color: '#c04fb4', note: 'Second metal: local routing at right angles to met1.' },
  { id: 'met3', dir: 'h', pitch: 0.68, minWidth: 0.3, thickness: 0.8, sheetR: 0.047, color: '#2fb3c2', note: 'Thicker intermediate metal for longer signal runs.' },
  { id: 'met4', dir: 'v', pitch: 0.92, minWidth: 0.3, thickness: 0.8, sheetR: 0.047, color: '#7f5bd0', note: 'Long signal wires and power straps (vertical).' },
  { id: 'met5', dir: 'h', pitch: 3.4, minWidth: 1.6, thickness: 1.2, sheetR: 0.0285, color: '#b38a2e', note: 'Top metal: the thick power grid. Few wires, very low resistance.' },
];

// Vias between layer i and layer i + 1, named as in SKY130.
export const VIA_NAMES = ['mcon', 'via', 'via2', 'via3', 'via4'];

export const layerById = (id) => LAYERS.find((l) => l.id === id);

/** Resistance of a wire: sheet resistance × number of squares (length / width). */
export function wireResistance(layer, lengthUm, widthUm = layer.minWidth) {
  return (layer.sheetR * lengthUm) / widthUm;
}

/** Resistance of 1 mm of minimum-width wire, the chapter table's last column. */
export const rPerMm = (layer) => wireResistance(layer, 1000);

/** Wires that fit across 1 mm of die edge on this layer (tracks per mm). */
export const tracksPerMm = (layer) => 1000 / layer.pitch;

// ---------- Scene geometry (µm). Thicknesses and in-plane sizes are true to the table; the insulating
// gap between layers is not given in the chapter and is illustrative. ----------

export const BLOCK = 6.8; // a 6.8 × 6.8 µm patch: exactly two met5 pitches and twenty met1 pitches
export const GAP = 0.35; // illustrative inter-layer dielectric (via height)
export const LI1_BASE = 0.45; // li1 sits above the transistors (poly and contacts below it)

/** Bottom y of each layer for a given explode amount (extra µm added per gap). */
export function layerBases(explode = 0) {
  const bases = [];
  let y = LI1_BASE;
  LAYERS.forEach((l, i) => {
    bases.push(y);
    y += l.thickness + GAP + explode;
    if (i === LAYERS.length - 1) bases.push(y - GAP - explode); // top of met5
  });
  return bases; // length LAYERS.length + 1; the last entry is the top of the stack
}

/** Track centre coordinates across the block for a layer (along x for 'v' layers, along z for 'h'). */
export function tracks(layer, span = BLOCK) {
  const n = Math.floor(span / layer.pitch + 1e-9);
  const used = n * layer.pitch;
  const start = -used / 2 + layer.pitch / 2;
  return Array.from({ length: n }, (_, i) => start + i * layer.pitch);
}

// The highlighted long net: it climbs from li1 to met4 at A, runs along met4, and comes down at B.
const met4Tracks = tracks(LAYERS[4]);
export const NET = { x: met4Tracks[1], zA: -2.6, zB: 2.6, topLayer: 4 };

// Average segment lengths per layer, shortest at the bottom: local wiring is short, global long.
const SEG_LEN = [0.9, 1.5, 1.9, 3.2, 4.8, BLOCK];

/**
 * Wire segments for every layer, deterministic. Each segment is { layer, track, a, b } where track is
 * the across-coordinate and [a, b] the extent along the wire's direction. Segments that would touch
 * the highlighted net are left out, so its path is unobstructed.
 */
export function wireSegments(seed = 11) {
  const rnd = seeded(seed);
  const half = BLOCK / 2;
  const out = [];
  LAYERS.forEach((layer, li) => {
    for (const t of tracks(layer)) {
      if (li === 5) {
        out.push({ layer: li, track: t, a: -half, b: half });
        continue;
      }
      let pos = -half + rnd() * 0.6;
      while (pos < half - 0.3) {
        const len = SEG_LEN[li] * (0.5 + rnd());
        const a = pos;
        const b = Math.min(half, pos + len);
        if (!touchesNet(layer, li, t, a, b)) out.push({ layer: li, track: t, a, b });
        pos = b + 0.25 + rnd() * SEG_LEN[li] * 0.5;
      }
    }
  });
  return out;
}

function touchesNet(layer, li, track, a, b) {
  if (li > NET.topLayer) return false;
  const clear = layer.pitch * 0.9 + 0.3;
  if (layer.dir === 'v') {
    // vertical wires sit at x = track and run along z
    if (Math.abs(track - NET.x) > clear) return false;
    if (li === NET.topLayer) return true; // keep the whole met4 track free for the net
    return [NET.zA, NET.zB].some((z) => z > a - clear && z < b + clear);
  }
  // horizontal wires sit at z = track and run along x
  if (![NET.zA, NET.zB].some((z) => Math.abs(track - z) < clear)) return false;
  return NET.x > a - clear && NET.x < b + clear;
}

/**
 * Vias where a wire on layer i crosses a wire on layer i + 1 (a deterministic fraction of crossings).
 * Each via is { below, x, z, size }; the via fits inside both wires.
 */
export function viaSites(segments, seed = 5, fraction = 0.12) {
  const rnd = seeded(seed);
  const out = [];
  for (let i = 0; i < LAYERS.length - 1; i++) {
    const lo = segments.filter((s) => s.layer === i);
    const hi = segments.filter((s) => s.layer === i + 1);
    const size = Math.min(LAYERS[i].minWidth, LAYERS[i + 1].minWidth) * 0.8;
    const frac = i === 3 ? 0.5 : fraction; // the met5 straps land on met4 through arrays of vias
    for (const s of lo) {
      for (const h of hi) {
        // one of the two is vertical (x = track) and the other horizontal (z = track)
        const v = LAYERS[i].dir === 'v' ? s : h;
        const hz = LAYERS[i].dir === 'v' ? h : s;
        const x = v.track;
        const z = hz.track;
        const inside = x > hz.a + size && x < hz.b - size && z > v.a + size && z < v.b - size;
        if (inside && rnd() < frac) out.push({ below: i, x, z, size });
      }
    }
  }
  return out;
}

/** The highlighted net as boxes: landing pads and vias at A and B, and the met4 run between them. */
export function netShapes(explode = 0) {
  const bases = layerBases(explode);
  const pads = [];
  const vias = [];
  for (const z of [NET.zA, NET.zB]) {
    for (let i = 0; i <= NET.topLayer; i++) {
      const l = LAYERS[i];
      const w = Math.max(l.minWidth, 0.3);
      if (i < NET.topLayer) pads.push({ layer: i, min: [NET.x - w / 2, bases[i], z - w / 2], max: [NET.x + w / 2, bases[i] + l.thickness, z + w / 2] });
      if (i < NET.topLayer) {
        const s = Math.min(l.minWidth, LAYERS[i + 1].minWidth) * 0.8;
        vias.push({ below: i, min: [NET.x - s / 2, bases[i] + l.thickness, z - s / 2], max: [NET.x + s / 2, bases[i + 1], z + s / 2] });
      }
    }
  }
  const m4 = LAYERS[NET.topLayer];
  const run = { layer: NET.topLayer, min: [NET.x - m4.minWidth / 2, bases[NET.topLayer], NET.zA - 0.2], max: [NET.x + m4.minWidth / 2, bases[NET.topLayer] + m4.thickness, NET.zB + 0.2] };
  return { pads, vias, run, lengthUm: NET.zB - NET.zA };
}

/** How many times more resistive a millimetre of minimum-width wire is than on met5. */
export const timesMet5 = (layer) => rPerMm(layer) / rPerMm(LAYERS[5]);
