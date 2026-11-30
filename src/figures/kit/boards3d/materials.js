// Shared materials and geometries for the 3D boards. Physically based finishes follow
// hardware3d/realismKit.js (same studio, same look as the package scenes). One instance of each is
// made on first use and shared by every part and every board, so a board of a few hundred meshes
// costs a handful of shader programs. They are never disposed (they are small and reused).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { finish as F, stippleMap } from '../../hardware3d/realismKit.js';

let mats = null;
/** The shared materials, made on first call. */
export function M() {
  if (mats) return mats;
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const brushed = brushedMap();
  mats = {
    tin: phys({ ...F.tin }),
    // Nickel-plated steel shells of connectors: bright satin metal with fine streaks.
    shell: phys({ color: '#dfe4ec', metalness: 0.92, roughness: 0.3, roughnessMap: brushed }),
    shellDark: phys({ color: '#9ea3a9', metalness: 1, roughness: 0.38 }),
    gold: phys({ ...F.gold }),
    // Brass pins under gold flash (headers).
    pin: phys({ color: '#e0b864', metalness: 1, roughness: 0.27 }),
    copper: phys({ ...F.copper }),
    solder: phys({ ...F.solder, roughness: 0.32 }),
    mold: phys({ ...F.mold, roughnessMap: stippleMap() }),
    // Glass-filled nylon of headers and connector housings: black, satin.
    nylon: phys({ color: '#141416', metalness: 0, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
    nylonWhite: phys({ color: '#eee6d2', metalness: 0, roughness: 0.6 }),
    nylonBlue: phys({ color: '#1f55c9', metalness: 0, roughness: 0.5 }),
    nylonBeige: phys({ color: '#d9cba3', metalness: 0, roughness: 0.6 }),
    // The inside of a socket: near-black so the opening reads as a hole.
    cavity: new THREE.MeshStandardMaterial({ color: '#060607', roughness: 1, metalness: 0 }),
    // Aluminium can of an electrolytic capacitor.
    alu: phys({ color: '#e6eaf0', metalness: 0.9, roughness: 0.34, roughnessMap: brushed }),
    // Ceramic resonator / capacitor bodies.
    ceramic: phys({ color: '#c5a676', metalness: 0, roughness: 0.55 }),
    mlcc: phys({ color: '#b89a6e', metalness: 0, roughness: 0.6 }),
    resistor: phys({ color: '#18181a', metalness: 0, roughness: 0.5 }),
    // FR-4 laminate seen at the board's routed edge.
    fr4: phys({ color: '#b7a77a', metalness: 0, roughness: 0.7 }),
    // Package substrate of a lidded processor (dark green laminate under solder mask).
    substrate: phys({ ...F.substrate }),
    // Flexible-cable connector actuators (tan) and the white LED body.
    latch: phys({ color: '#7c5b3a', metalness: 0, roughness: 0.55 }),
    ledBody: phys({ color: '#f3f1ea', metalness: 0, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
  };
  return mats;
}

let brushedTex = null;
function brushedMap() {
  if (brushedTex) return brushedTex;
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let y = 0; y < h; y++) {
    const v = 120 + Math.round(rnd() * 60);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, w, 1);
  }
  brushedTex = new THREE.CanvasTexture(c);
  brushedTex.wrapS = brushedTex.wrapT = THREE.RepeatWrapping;
  return brushedTex;
}

const geos = new Map();
/** A shared box geometry (rounded when r > 0), keyed by size. */
export function boxGeo(w, h, d, r = 0) {
  const rr = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const key = `b|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${rr > 0 ? rr.toFixed(3) : 0}`;
  if (!geos.has(key)) geos.set(key, rr > 0 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d));
  return geos.get(key);
}

/** A shared cylinder geometry (axis along y). */
export function cylGeo(rTop, rBottom, h, seg = 24, open = false, thetaStart = 0, thetaLength = Math.PI * 2) {
  const key = `c|${rTop}|${rBottom}|${h}|${seg}|${open}|${thetaStart}|${thetaLength}`;
  if (!geos.has(key)) geos.set(key, new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open, thetaStart, thetaLength));
  return geos.get(key);
}

/** A shared geometry built by `make()` under `key`. */
export function sharedGeo(key, make) {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
}
