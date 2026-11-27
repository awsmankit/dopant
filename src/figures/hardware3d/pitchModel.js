// Interconnect pitch and density, from the advanced-packaging chapter. A square grid of connections at
// pitch p has one connection per p x p cell, so 1 / p^2 connections per unit area.

/** Connections per mm² for a square grid at `pitchUm` micrometres. */
export function densityPerMm2(pitchUm) {
  return 1e6 / (pitchUm * pitchUm);
}

/** Pitch (µm) that gives `perMm2` connections per mm². */
export function pitchForDensity(perMm2) {
  return 1e3 / Math.sqrt(perMm2);
}

/** Round to the precision the chapter prints (whole connections per mm²). */
export const roundDensity = (pitchUm) => Math.round(densityPerMm2(pitchUm));

// The connection levels of a 2.5D package, coarse to fine, with the chapter's pitch ranges (µm).
export const LEVELS = [
  { id: 'balls', name: 'Board solder balls (BGA)', pitch: [1000, 1000], approx: true, note: 'about a millimetre' },
  { id: 'c4', name: 'C4 bumps, substrate to interposer', pitch: [100, 130] },
  { id: 'micro', name: 'Micro-bumps, dies to interposer', pitch: [25, 55] },
  { id: 'hybrid', name: 'Hybrid bonding pads', pitch: [1, 10] },
];

/** "100 to 130 µm" style label for a level. */
export function pitchLabel(level) {
  const [a, b] = level.pitch;
  if (level.approx) return `about ${a.toLocaleString('en-US')} µm`;
  return a === b ? `${a} µm` : `${a} to ${b} µm`;
}

/** "59 to 100 per mm²" style label (coarse pitch gives the low density). */
export function densityLabel(level) {
  const [a, b] = level.pitch;
  const lo = roundDensity(b).toLocaleString('en-US');
  const hi = roundDensity(a).toLocaleString('en-US');
  if (level.approx) return `about ${hi} per mm²`;
  return a === b ? `${hi} per mm²` : `${lo} to ${hi} per mm²`;
}
