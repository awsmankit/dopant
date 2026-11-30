// Finishes for the silicon3d scenes (kept apart from realismSilicon.jsx so that file only exports
// components). Device-level materials on top of the look in ../hardware3d/realism.jsx.

/** Physically based finishes (meshPhysicalMaterial props, sRGB colours) for device-level materials. */
export const siFinish = {
  // Single-crystal silicon: dark grey with a slight sheen that mirrors the studio.
  silicon: { color: '#4a515c', metalness: 0.22, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08 },
  // Heavily doped / epitaxial source and drain silicon: the same crystal, a little lighter and less glossy.
  siliconDoped: { color: '#6b7584', metalness: 0.18, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.15 },
  // Silicon dioxide (gate oxide, trench isolation): clear glass.
  oxide: { color: '#e4eef3', metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.42, ior: 1.46 },
  // Trench-fill oxide is deposited, not grown: the same glass, slightly milky.
  sti: { color: '#d3dde2', metalness: 0, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.6, ior: 1.46 },
  // Hafnium oxide high-k: a glassy film with a faint green-grey cast.
  highK: { color: '#b5d2c8', metalness: 0, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.75, ior: 2.0 },
  // Polysilicon: grainy, matt, mid grey-brown.
  poly: { color: '#6d665e', metalness: 0.12, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 },
  // Replacement metal gate (TiN liner, tungsten fill): satin light grey metal.
  gateMetal: { color: '#b9b4ab', metalness: 0.6, roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.2 },
  tungsten: { color: '#a3a7ad', metalness: 0.75, roughness: 0.38 },
  aluminium: { color: '#cfd2d6', metalness: 1, roughness: 0.3 },
  // Titanium nitride is a golden-brown ceramic metal (SKY130's li1 local interconnect).
  titaniumNitride: { color: '#b89660', metalness: 0.85, roughness: 0.36 },
};

/** Mixes two sRGB hex colours: k = 0 gives a, k = 1 gives b. Used to tint a real metal with a layer colour. */
export function tint(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
