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
};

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
