// Shared geometry helpers for the Vega 10 zoom.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Rounded boxes shared by size.
const boxes = new Map();
// One segment per rounded edge: the edges are a few pixels at most, and these boxes are instanced by
// the hundred.
export function roundedBox(w, h, d, r, segments = 1) {
  const key = `${w}|${h}|${d}|${r}|${segments}`;
  if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, segments, r));
  return boxes.get(key);
}

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

/** Material state for a part: highlighted when selected, dimmed when another part is. */
export const stateOf = (selected, id) => (selected === id ? 'selected' : 'normal');
