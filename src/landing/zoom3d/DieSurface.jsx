// The top of the Vega 10 die, in nanometres around the zoom spot (x along the die, z down it, y up).
// One plane, one shader, every scale:
// - from the board down to the die step it fades from the die's polished back (what you would see on
//   the card) to the CC0 die photo, which shows the chip etched down to its transistor layer;
// - closer than the photo's own resolution (25 µm per pixel) the photo hands over, pixel by pixel, to
//   a drawing of that same layer: rows of standard cells 576 nm tall, gates every 84 nm, fins every
//   48 nm, contacts between the gates ([WC18], [WP14] in vega10.js). Every pattern is box-filtered to
//   the pixel's footprint, so at any zoom the colour is the true average of what lies under the pixel
//   instead of shimmering. Which cells get a contact or a break is a hash, the same one the 3D
//   transistors use (FinFets.jsx), so the drawing and the 3D patch line up exactly.
// The face of a flip-chip die really points down into the package; it is shown face up.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { usePhotoTexture } from '../../figures/hardware3d/realismKit.js';
import diePhoto from '../assets/zoom-die-vega10.webp';
import { DIE, SPOT_UV, ROW, FIN, GATE } from './vega10.js';
import { BARE } from './finfetPatch.js';

const NM = 1e6; // nm per mm
/** A number as a GLSL float literal. */
const f = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

const COMMON = /* glsl */ `
uniform sampler2D uPhoto;
uniform float uReveal;
uniform vec4 uBare; // x0, x1, z0, z1 of the 3D patch's cutaway rows (no source/drain, no contacts)
uniform float uBareOn;
varying vec2 vLay;
varying vec2 vPhotoUv;

float hash2i(int a, int b) {
  uint h = uint(a) * 374761393u + uint(b) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h) / 4294967296.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  int ix = int(i.x), iy = int(i.y);
  return mix(mix(hash2i(ix, iy), hash2i(ix + 1, iy), t.x), mix(hash2i(ix, iy + 1), hash2i(ix + 1, iy + 1), t.x), t.y);
}
// Running integral of a repeating interval [lo, hi) of period p.
float bandI(float x, float p, float lo, float hi) {
  return floor(x / p) * (hi - lo) + clamp(mod(x, p) - lo, 0.0, hi - lo);
}
// Fraction of the pixel footprint [x - w/2, x + w/2] covered by the interval.
float band(float x, float p, float lo, float hi, float w) {
  w = max(w, 0.05);
  return (bandI(x + 0.5 * w, p, lo, hi) - bandI(x - 0.5 * w, p, lo, hi)) / w;
}
`;

const SURFACE = /* glsl */ `
  float x = vLay.x;
  float z = vLay.y;
  float w = max(max(fwidth(x), fwidth(z)), 0.05); // nm per pixel
  float far = smoothstep(${f(GATE.pitch * 0.4)}, ${f(GATE.pitch * 1.6)}, w); // hashed details average out
  int row = int(floor(z / ${f(ROW)}));
  int g = int(floor(x / ${f(GATE.pitch)} + 0.5));
  int gap = int(floor(x / ${f(GATE.pitch)}));

  // Blocks of 60 × 45 µm, each inset by its own margin so the channels between them vary; three in
  // ten are memory (SRAM) arrays, the rest logic of varying density (ILLUSTRATIVE floorplan).
  vec2 bp = vec2(x + 20000.0, z + 15000.0);
  vec2 bc = floor(bp / vec2(60000.0, 45000.0));
  vec2 bl = bp - bc * vec2(60000.0, 45000.0);
  float m0 = 700.0 + 2600.0 * hash2i(int(bc.x) + 5000, int(bc.y) + 7000);
  float m1 = 700.0 + 2600.0 * hash2i(int(bc.x) + 9000, int(bc.y) + 3000);
  float inX = clamp(min(bl.x - m0, 60000.0 - m1 - bl.x) / w + 0.5, 0.0, 1.0);
  float inZ = clamp(min(bl.y - m1, 45000.0 - m0 - bl.y) / w + 0.5, 0.0, 1.0);
  float chan = 1.0 - inX * inZ;
  float sram = (hash2i(int(bc.x) + 77, int(bc.y) + 99) < 0.3 && (bc.x != 0.0 || bc.y != 0.0)) ? 1.0 : 0.0;
  float dens = 0.62 * vnoise(vec2(x, z) / 9000.0) + 0.38 * mix(vnoise(vec2(x, z) / 2600.0 + 31.0), 0.5, smoothstep(900.0, 2600.0, w));
  float tone = mix(0.7 + 0.6 * dens, 1.18, sram) * (0.92 + 0.16 * hash2i(int(bc.x) + 1, int(bc.y) + 2));

  // Fins: three n-type and three p-type per row, cut under a diffusion-break gate.
  float act = band(z, ${f(ROW)}, 96.0, 240.0, w) + band(z, ${f(ROW)}, 336.0, 480.0, w);
  float fz = band(z, ${f(FIN.pitch)}, ${f(FIN.pitch / 2 - FIN.w / 2)}, ${f(FIN.pitch / 2 + FIN.w / 2)}, w);
  float isBreak = hash2i(row * 7 + 3, g) < 0.17 && sram < 0.5 ? 1.0 : 0.0;
  float brk = mix(isBreak * band(x + 30.0, ${f(GATE.pitch)}, 0.0, 60.0, w), 0.17 * 60.0 / ${f(GATE.pitch)}, far);
  float fin = fz * act * (1.0 - brk) * (1.0 - chan);

  // Gates, cut at the power rails between rows.
  float gate = band(x + ${f(GATE.pitch / 2)}, ${f(GATE.pitch)}, ${f(GATE.pitch / 2 - GATE.len / 2)}, ${f(GATE.pitch / 2 + GATE.len / 2)}, w)
    * band(z, ${f(ROW)}, 28.0, 548.0, w) * (1.0 - chan);

  // Trench contacts between gates, gate contacts mid-row.
  float bare = uBareOn * step(uBare.x, x) * step(x, uBare.y) * step(uBare.z, z) * step(z, uBare.w);
  float c0 = (hash2i(row * 13 + 11, gap) < 0.62 || sram > 0.5) && bare < 0.5 ? 1.0 : 0.0;
  float c1 = (hash2i(row * 13 + 16, gap) < 0.62 || sram > 0.5) && bare < 0.5 ? 1.0 : 0.0;
  float cont = band(x, ${f(GATE.pitch)}, 30.0, 54.0, w)
    * (mix(c0, 0.62, far) * band(z, ${f(ROW)}, 92.0, 244.0, w) + mix(c1, 0.62, far) * band(z, ${f(ROW)}, 332.0, 484.0, w));
  float gc = hash2i(row * 17 + 1, g) < 0.22 && bare < 0.5 ? 1.0 : 0.0;
  cont += band(x + ${f(GATE.pitch / 2)}, ${f(GATE.pitch)}, 30.0, 54.0, w) * band(z, ${f(ROW)}, 270.0, 306.0, w) * mix(gc, 0.22, far);
  cont *= 1.0 - chan;

  // Materials, linear colour (the 3D transistors' finishes): oxide over silicon, fin, gate, tungsten.
  vec3 col = vec3(0.075, 0.088, 0.112);
  float rough = 0.22, metal = 0.1;
  col = mix(col, vec3(0.11, 0.125, 0.16), fin); rough = mix(rough, 0.3, fin); metal = mix(metal, 0.22, fin);
  col = mix(col, vec3(0.46, 0.43, 0.38), gate); rough = mix(rough, 0.36, gate); metal = mix(metal, 0.6, gate);
  col = mix(col, vec3(0.37, 0.39, 0.42), cont); rough = mix(rough, 0.38, cont); metal = mix(metal, 0.75, cont);

  // Hand over from the photo: hue from the photo while the pattern is finer than a pixel, the real
  // materials' grey once single gates show.
  vec3 photo = texture2D(uPhoto, vPhotoUv).rgb;
  float detail = smoothstep(16000.0, 2500.0, w);
  float neutral = smoothstep(500.0, 90.0, w);
  vec3 tinted = col * photo / 0.13;
  vec3 surface = mix(photo, mix(tinted, col, neutral) * mix(tone, 1.0, smoothstep(60.0, 15.0, w)), detail);
  rough = mix(0.4, rough, detail * neutral);
  metal = mix(0.0, metal, detail * neutral);

  // Before the reveal: the die's polished back.
  diffuseColor.rgb = mix(vec3(0.024, 0.028, 0.037), surface, uReveal);
  float surfRough = mix(0.12, rough, uReveal);
  float surfMetal = mix(0.35, metal, uReveal);
`;

function makeSurfaceMaterial(photo) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
  const uniforms = {
    uPhoto: { value: photo },
    uReveal: { value: 0 },
    uBare: { value: new THREE.Vector4(...BARE) },
    uBareOn: { value: 0 },
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLay;\nvarying vec2 vPhotoUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = position.xz;\nvPhotoUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}`)
      .replace('#include <map_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surfRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = surfMetal;');
  };
  m.customProgramCacheKey = () => 'vega10-die-surface';
  return m;
}

export default function DieSurface({ live, selected, onPick }) {
  const photo = usePhotoTexture(diePhoto);
  const ref = useRef(null);
  const material = useMemo(() => makeSurfaceMaterial(photo), [photo]);
  useEffect(() => () => material.dispose(), [material]);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(DIE.w * NM, DIE.d * NM, 64, 48);
    g.rotateX(-Math.PI / 2);
    g.translate((0.5 - SPOT_UV[0]) * DIE.w * NM, 0, (0.5 - SPOT_UV[1]) * DIE.d * NM);
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const m = ref.current?.material;
    if (!m) return;
    m.userData.uniforms.uReveal.value = live.current.reveal;
    m.userData.uniforms.uBareOn.value = live.current.grow > 0.01 ? 1 : 0;
    const lit = selected === 'surface' || selected === 'oxide' || selected === 'die';
    m.emissive.set(lit ? '#f0b323' : '#000000');
    m.emissiveIntensity = lit ? 0.16 : 0;
  });

  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={material}
      receiveShadow
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        // the same plane is the die's back, its photographed face, and the oxide between fins
        const { reveal, grow } = live.current;
        onPick(reveal < 0.5 ? 'die' : grow > 0.5 ? 'oxide' : 'surface');
      }}
    />
  );
}
