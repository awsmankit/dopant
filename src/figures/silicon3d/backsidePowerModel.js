// Model for the backside-power-cross-section figure. The stack below is an invented, simplified one
// (layer names, track counts and which tracks carry power are illustrative, not any foundry's): it
// exists so the figure can count, rather than guess, what moving the power network to the back frees.

// Front-side metal layers, bottom (M0) to top. `tracks`: wire positions drawn across the section;
// `power`: the indices of those tracks used by the power network in a conventional chip (the cell
// rails in M0 and the via stacks and straps that feed them from above).
export const FRONT = [
  { name: 'M0', tracks: 10, power: [0, 9] },
  { name: 'M1', tracks: 10, power: [0, 9] },
  { name: 'M2', tracks: 10, power: [0, 9] },
  { name: 'M3', tracks: 6, power: [0, 5] },
  { name: 'M4', tracks: 6, power: [0, 5] },
  { name: 'M5', tracks: 4, power: [0, 3] },
  { name: 'M6', tracks: 3, power: [0, 2] },
  { name: 'M7', tracks: 2, power: [0, 1] },
];

// Back-side metal layers in the backside-power version, nearest the transistors first. All power.
export const BACK = [
  { name: 'BM0', tracks: 4 },
  { name: 'BM1', tracks: 3 },
  { name: 'BM2', tracks: 2 },
];

export const totalFrontTracks = (front = FRONT) => front.reduce((n, l) => n + l.tracks, 0);

/** Tracks on the front side used by power, for 'front' (conventional) or 'back' (backside) power. */
export function frontPowerTracks(mode, front = FRONT) {
  return mode === 'front' ? front.reduce((n, l) => n + l.power.length, 0) : 0;
}

export function frontSignalTracks(mode, front = FRONT) {
  return totalFrontTracks(front) - frontPowerTracks(mode, front);
}

/** Is track i of layer l a power track in this mode? */
export function isPowerTrack(mode, layer, i) {
  return mode === 'front' && layer.power.includes(i);
}

/**
 * The supply path from the power bump to a transistor's source, as the list of levels it passes
 * through. Conventional: down every front layer to the M0 rail, then a contact. Backside: up through
 * the back layers, then one nano-TSV straight into the transistor's contact.
 */
export function supplyPath(mode, front = FRONT, back = BACK) {
  if (mode === 'front') return [...front.map((l) => l.name).reverse(), 'contact'];
  return [...back.map((l) => l.name).reverse(), 'nano-TSV'];
}

export function metalLayersOnPath(mode, front = FRONT, back = BACK) {
  return mode === 'front' ? front.length : back.length;
}

/** Vertical connections the current crosses: vias between metal layers plus the final contact or nano-TSV. */
export function verticalHops(mode, front = FRONT, back = BACK) {
  const layers = metalLayersOnPath(mode, front, back);
  const vias = layers - 1;
  return vias + 1;
}
