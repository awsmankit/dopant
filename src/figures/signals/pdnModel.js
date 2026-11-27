// Model for pdn-impedance-profile (illustrative). The PDN seen from the die is the parallel combination
// of a regulator (a small resistance plus the inductance of its control loop giving way) and groups of N
// identical capacitors, each a series R-L-C (ESR, 1 nH mounted inductance, as in the chapter's worked
// example 3). N in parallel divides ESR and L by N and multiplies C by N, so the dip stays at the same
// frequency and gets N times deeper. Target impedance from the chapter: 0.8 V × 5 % / (0.5 × 875 A).

export const TARGET = (0.8 * 0.05) / (0.5 * 875); // 91 µΩ
export const L_MOUNT = 1e-9;
export const VRM = { r: 40e-6, l: 0.4e-9 }; // illustrative: 40 µΩ, inductive above ~16 kHz
export const GROUPS = [
  { key: 'bulk', name: '10 µF', c: 10e-6, esr: 3e-3, n: 40 },
  { key: 'mid', name: '100 nF', c: 100e-9, esr: 15e-3, n: 200 },
];

const cAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const cInv = ([re, im]) => {
  const d = re * re + im * im;
  return [re / d, -im / d];
};

/** Complex impedance of N parallel capacitors (each ESR + jωL + 1/jωC) at frequency f. */
export function groupZ(g, n, f) {
  const w = 2 * Math.PI * f;
  return [g.esr / n, (w * L_MOUNT) / n - 1 / (w * g.c * n)];
}
export const vrmZ = (f) => [VRM.r, 2 * Math.PI * f * VRM.l];

/** |Z| of the whole network. counts: { bulk, mid }. */
export function pdnZ(f, counts) {
  let y = cInv(vrmZ(f));
  for (const g of GROUPS) if (counts[g.key] > 0) y = cAdd(y, cInv(groupZ(g, counts[g.key], f)));
  const z = cInv(y);
  return Math.hypot(z[0], z[1]);
}

export const srf = (c, l = L_MOUNT) => 1 / (2 * Math.PI * Math.sqrt(l * c));
export const inductiveZ = (f, l) => 2 * Math.PI * f * l;

/** Log-spaced sweep from f0 to f1: [[f, |Z|]]. */
export function sweep(counts, f0 = 1e3, f1 = 1e9, n = 400) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = f0 * (f1 / f0) ** (i / n);
    out.push([f, pdnZ(f, counts)]);
  }
  return out;
}

/** Lowest frequency above which |Z| stays over the target (the band the board cannot cover). */
export function boardLimit(pts, target = TARGET) {
  for (let i = pts.length - 1; i >= 0; i--) if (pts[i][1] <= target) return i + 1 < pts.length ? pts[i + 1][0] : null;
  return pts[0][0];
}
