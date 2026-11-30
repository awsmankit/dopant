// Finishes and texture hooks for the photographic look in realism.jsx (kept apart so that file only
// exports components).
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

/** Surface finishes, for meshPhysicalMaterial. Colours are sRGB. */
export const finish = {
  // Back of a thinned, polished die: near-black grey that mirrors the studio.
  silicon: { color: '#2b2f36', metalness: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 },
  // Interposer: silicon with a passivation layer on top, a little lighter and less glossy.
  interposer: { color: '#3d424b', metalness: 0.5, roughness: 0.26, clearcoat: 0.35, clearcoatRoughness: 0.15 },
  // The die-top photo carries its own colour; a glassy coat adds the studio reflections.
  diePhoto: { color: '#ffffff', metalness: 0, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.08 },
  copper: { color: '#d9906a', metalness: 1, roughness: 0.3 },
  solder: { color: '#a8aaad', metalness: 1, roughness: 0.46 },
  // Organic substrate: dark green solder mask over brown laminate, satin.
  substrate: { color: '#213a26', metalness: 0, roughness: 0.6, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  underfill: { color: '#6e5230', metalness: 0, roughness: 0.3, transparent: true, opacity: 0.45 },
  indium: { color: '#a7abb0', metalness: 1, roughness: 0.48 },
  // Nickel-plated copper lid, lapped: bright satin metal with fine streaks (`brushed` adds them).
  lid: { color: '#d3d5d8', metalness: 1, roughness: 0.3, brushed: true },
  // ---- added for the other hardware3d scenes and the landing hero ----
  // Printed circuit board solder mask: glossy green lacquer, a little see-through over the copper.
  pcbMask: { color: '#14472a', metalness: 0, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.16, transparent: true, opacity: 0.86 },
  // FR-4 glass-epoxy laminate (prepreg, core): satin, pale; tint with `color`, add useWeaveMap() on cut faces.
  fr4: { color: '#d9c48f', metalness: 0, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.4 },
  // Black epoxy mould compound of a plastic package: fine EDM texture (stippleMap() as roughnessMap).
  mold: { color: '#202023', metalness: 0, roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.55 },
  // Matte tin plating on leads and pads.
  tin: { color: '#e1e4e8', metalness: 0.85, roughness: 0.32 },
  // Immersion gold (ENIG) pads and marks.
  gold: { color: '#e2b65a', metalness: 1, roughness: 0.24 },
  // Glass body of an axial diode, tinted; transparent so the leads and slugs show through.
  glass: { color: '#d9792a', metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.78 },
  // Diced silicon edge: grey, a little rough from the saw.
  siliconEdge: { color: '#50555d', metalness: 0.4, roughness: 0.42 },
};

let stipple = null;
/**
 * A shared roughness map of fine noise, made on first use: the spark-eroded (EDM) texture moulded into
 * the top of a plastic package, so the surface breaks up reflections the way real mould compound does.
 */
export function stippleMap() {
  if (stipple) return stipple;
  const n = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(n, n);
  let s = 23;
  for (let i = 0; i < n * n; i++) {
    s = (s * 16807) % 2147483647;
    const v = 120 + Math.round((s / 2147483647) * 90);
    img.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  stipple = new THREE.CanvasTexture(canvas);
  stipple.wrapS = stipple.wrapT = THREE.RepeatWrapping;
  stipple.repeat.set(3, 3);
  return stipple;
}

/**
 * Glass-fibre weave as seen in a polished cross-section of FR-4: each ply shows the bundles cut across
 * (ellipses) with the crossing bundles weaving over and under them, in pale glass on darker epoxy.
 * Neutral greys, so a material's `color` tints it. One tile = `tileW` × `tileH` scene units; for an
 * ExtrudeGeometry side wall (u = x, v = depth) set repeat to (1 / tileW, 1 / tileH). Shared, not disposed.
 */
const weaves = new Map();
export function weaveMap(tileW = 0.3, tileH = 0.075) {
  const key = `${tileW}|${tileH}`;
  if (weaves.has(key)) return weaves.get(key);
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgb(214,208,190)'; // epoxy resin
  ctx.fillRect(0, 0, w, h);
  const bundles = 6;
  const bw = w / bundles;
  ctx.fillStyle = 'rgb(238,235,222)'; // glass bundles cut across
  for (let i = 0; i < bundles; i++) {
    ctx.beginPath();
    ctx.ellipse((i + 0.5) * bw, h * 0.5, bw * 0.36, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the crossing bundle, running along the cut and weaving over and under
  ctx.strokeStyle = 'rgb(230,226,210)';
  ctx.lineWidth = h * 0.16;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 4) {
    const y = h * 0.5 + Math.cos((x / bw) * Math.PI) * h * 0.3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tileW, 1 / tileH);
  t.anisotropy = 8;
  weaves.set(key, t);
  return t;
}

/** Cut-face inks for useCutFace: colour, metalness, roughness of a polished cross-section. */
export const section = {
  copper: { c: '#c98a5e', metal: 1, rough: 0.25 },
  copperDark: { c: '#a8693f', metal: 1, rough: 0.3 },
  silicon: { c: '#6a7079', metal: 0.3, rough: 0.2 },
  siliconDark: { c: '#4b5059', metal: 0.3, rough: 0.2 },
  dielectric: { c: '#8f8a7c', metal: 0, rough: 0.45 },
  lowK: { c: '#3d4048', metal: 0, rough: 0.4 },
  core: { c: '#56574a', metal: 0, rough: 0.6 },
  buildUp: { c: '#77796b', metal: 0, rough: 0.55 },
  solderMask: { c: '#1f3d28', metal: 0, rough: 0.45 },
};

const grey = (v) => {
  const n = Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `rgb(${n},${n},${n})`;
};

/**
 * A cut-face texture set drawn in code: colour, metalness and roughness, so copper in a polished
 * cross-section shines like metal and the laminate around it stays dull. `draw(ctx, w, h, ink)` is run
 * once per map; it paints with `ctx.fillStyle = ink(entry)`, where entry is { c, metal, rough }
 * (see `section` above).
 */
export function useCutFace(width, height, draw) {
  const maps = useMemo(() => {
    const make = (pick) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext('2d'), width, height, pick);
      const t = new THREE.CanvasTexture(canvas);
      t.anisotropy = 8;
      return t;
    };
    const map = make((e) => e.c);
    map.colorSpace = THREE.SRGBColorSpace;
    return {
      map,
      metalnessMap: make((e) => grey(e.metal ?? 0)),
      roughnessMap: make((e) => grey(e.rough ?? 0.5)),
    };
  }, [width, height, draw]);
  useEffect(() => () => Object.values(maps).forEach((t) => t.dispose()), [maps]);
  return maps;
}

/**
 * A photo used as a colour map (sRGB), loaded without suspending: the surface shows its base colour
 * until the image arrives, then the scene repaints once.
 */
export function usePhotoTexture(url) {
  const invalidate = useThree((s) => s.invalidate);
  const texture = useMemo(() => {
    const t = new THREE.TextureLoader().load(url, () => invalidate());
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [url, invalidate]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
