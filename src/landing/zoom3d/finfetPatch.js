// The 3D transistor patch's layout, in nm round the zoom spot (see FinFets.jsx). Kept apart so the
// die-surface shader can leave the same cutaway out of its flat drawing.
import { FIN, GATE, ROW, ACTIVE_SLOTS, layout } from './vega10.js';

export const G0 = -14;
export const G1 = 17;
export const R0 = -3;
export const R1 = 3;
// Rows from CUT on (the ones nearest the camera) are shown part-built, without source/drain and
// contacts, so the fins under the gates can be seen. The rows behind are complete.
export const CUT = 0;
export const TOP = FIN.h + GATE.h; // gate top, nm above the oxide
export const SPACER = 6; // ILLUSTRATIVE spacer thickness
const HALVES = [
  [92, 244],
  [332, 484],
];
const X0 = G0 * GATE.pitch - GATE.pitch / 2;
const X1 = G1 * GATE.pitch + GATE.pitch / 2;
/** The cutaway's extent for the shader: x0, x1, z0, z1 (nm). */
export const BARE = [X0, X1, CUT * ROW, (R1 + 1) * ROW];

export function buildPatch() {
  const gates = [];
  const fins = [];
  const epi = [];
  const contacts = [];
  const gateContacts = [];
  for (let r = R0; r <= R1; r++) {
    const z0 = r * ROW;
    const built = r < CUT;
    for (let g = G0; g <= G1; g++) {
      gates.push({ x: g * GATE.pitch, z: z0 + ROW / 2 });
      if (built && layout.gateContactAt(r, g)) gateContacts.push({ x: g * GATE.pitch, z: z0 + 288 });
    }
    // fins, cut 30 nm either side of each diffusion-break gate
    const cuts = [];
    for (let g = G0; g <= G1; g++) if (layout.breakAt(r, g)) cuts.push(g * GATE.pitch);
    for (const k of ACTIVE_SLOTS) {
      const z = z0 + (k + 0.5) * FIN.pitch;
      let start = X0;
      for (const c of [...cuts, X1 + 30]) {
        const end = Math.min(c - 30, X1);
        if (end - start > 4) fins.push({ x0: start, x1: end, z });
        start = c + 30;
      }
    }
    if (!built) continue;
    for (let g = G0; g < G1; g++) {
      const x = (g + 0.5) * GATE.pitch;
      HALVES.forEach(([a, b], half) => {
        epi.push({ x, z: z0 + (a + b) / 2, len: b - a - 16 });
        if (layout.contactAt(r, g, half)) contacts.push({ x, z: z0 + (a + b) / 2, len: b - a });
      });
    }
  }
  return { gates, fins, epi, contacts, gateContacts };
}
