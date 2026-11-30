// Photographic look for the hardware3d scenes (trial: package-cross-section). Three parts, plus the
// finishes and texture hooks in realismKit.js:
//   finish   physically based settings for the real materials of a package (polished silicon, copper,
//            solder, solder-mask laminate, underfill, indium, nickel-plated lid);
//   RealMat / RealBox   a state-aware MeshPhysicalMaterial and a box with slightly rounded edges whose
//            front face can show a cut-face texture set and whose top can show a photo;
//   Studio   the light rig: a studio environment baked in the browser from Lightformers (nothing is
//            downloaded), a shadow-casting key light, soft contact shadows, ACES tone mapping.
// Pass <Studio /> to Stage3D's `studio` prop; the default stage lighting is then left out.

import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { finish } from './realismKit.js';

/**
 * meshPhysicalMaterial that reacts to hover / selection like sceneKit's PartMat. `state`: 'normal' |
 * 'hover' | 'selected' | 'dim'. Keyed by state so three rebuilds it.
 */
export function RealMat({ state = 'normal', opacity = 1, transparent = false, ...props }) {
  const dim = state === 'dim';
  const lit = state === 'selected' ? 0.28 : state === 'hover' ? 0.14 : 0;
  return (
    <meshPhysicalMaterial
      key={state}
      {...props}
      transparent={dim || transparent}
      opacity={dim ? Math.min(opacity, 0.38) : opacity}
      depthWrite={!(dim || transparent)}
      emissive={lit ? '#f0b323' : '#000000'}
      emissiveIntensity={lit}
    />
  );
}

// Fine streaks for brushed / lapped metal (the lid), as a roughness map. Made on first use and shared.
let brushedMap = null;
function brushed() {
  if (brushedMap) return brushedMap;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  let s = 11;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  ctx.fillStyle = 'rgb(150,150,150)';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const v = 135 + Math.round(rnd() * 40);
    ctx.fillStyle = `rgba(${v},${v},${v},0.6)`;
    ctx.fillRect(0, y, w, 1);
  }
  brushedMap = new THREE.CanvasTexture(canvas);
  brushedMap.wrapS = brushedMap.wrapT = THREE.RepeatWrapping;
  brushedMap.repeat.set(1, 2);
  brushedMap.anisotropy = 8;
  return brushedMap;
}

// Rounded box geometries are shared between boxes of the same size (the HBM dies, for example).
const geometries = new Map();
function roundedBox(w, h, d, r) {
  const key = `${w}|${h}|${d}|${r}`;
  if (!geometries.has(key)) geometries.set(key, new RoundedBoxGeometry(w, h, d, 2, r));
  return geometries.get(key);
}

/**
 * A box with softly rounded edges (outer size unchanged), placed like sceneKit's CutBox: size [w,h,d],
 * bottom at y, front (+z) face at z. `face`: { map, metalnessMap, roughnessMap } from useCutFace for the
 * front face; `top`: a photo texture for the top face, with `topFinish`. Casts and receives shadows.
 */
export function RealBox({ size, x = 0, y, z = 0, state, look: finishIn, face, top, topFinish = finish.diePhoto, radius }) {
  const [w, h, d] = size;
  const { brushed: isBrushed, ...rest } = finishIn;
  const look = isBrushed ? { ...rest, roughnessMap: brushed() } : rest;
  const r = radius ?? Math.min(0.02, h * 0.18, w * 0.1, d * 0.1);
  const geometry = useMemo(() => roundedBox(w, h, d, r), [w, h, d, r]);
  // Box faces: 0 +x, 1 -x, 2 +y (top), 3 -y, 4 +z (front, the cut), 5 -z.
  return (
    <mesh geometry={geometry} position={[x, y + h / 2, z - d / 2]} castShadow={!look.transparent} receiveShadow>
      {[0, 1, 3, 5].map((i) => (
        <RealMat key={i} attach={`material-${i}`} state={state} {...look} />
      ))}
      <RealMat attach="material-2" state={state} {...(top ? { ...topFinish, map: top } : look)} />
      <RealMat
        attach="material-4"
        state={state}
        {...look}
        {...(face ? { color: '#ffffff', metalness: 1, roughness: 1, clearcoat: 0, ...face } : {})}
      />
    </mesh>
  );
}

// A studio sweep around the environment camera: dark warm floor, a bright horizon band and a darker
// ceiling. Metals and polished silicon reflect this gradient, which is most of what makes them read as
// real rather than flat grey.
const SWEEP = [
  [-1, '#2e2822'],
  [-0.08, '#564e45'],
  [0.02, '#a3a29f'],
  [0.3, '#62656a'],
  [1, '#33363b'],
];
function Sweep() {
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(40, 48, 32);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const stops = SWEEP.map(([t, c]) => [t, new THREE.Color(c)]);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / 40;
      let k = 1;
      while (k < stops.length - 1 && t > stops[k][0]) k++;
      const [t0, c0] = stops[k - 1];
      const [t1, c1] = stops[k];
      c.lerpColors(c0, c1, Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

/**
 * The light rig. A dark studio with an overhead softbox and two strip lights (they give polished
 * silicon and metal their reflections and edge highlights), a warm bounce from the stage below, a key
 * light that casts real shadows between layers, and a soft contact shadow on the floor.
 * `span`: half-size of the shadow camera, enough to cover the scene. Optional: `contactScale` (size of
 * the contact-shadow plane), `contactFar`, `shadowSize` (shadow-map resolution; lower it for scenes that
 * redraw every frame); `contact={0}` leaves the contact shadow out.
 */
export function Studio({ shadowY = -0.01, span = 5, exposure = 1.05, contact = 0.75, contactScale = 16, contactFar = 2.5, shadowSize = 2048 }) {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const { gl, invalidate } = get();
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [get, exposure]);

  return (
    <>
      <Environment resolution={256} frames={1}>
        <Sweep />
        <Lightformer form="rect" intensity={1.4} position={[-6, 6, -9]} rotation-y={0.55} rotation-x={-0.35} scale={[12, 5, 1]} />
        <Lightformer form="rect" intensity={2.2} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={3.2} position={[-8, 3, 2]} rotation-y={Math.PI / 2} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={2.4} position={[8, 3, -1]} rotation-y={-Math.PI / 2} scale={[3, 8, 1]} color="#fff1e0" />
        <Lightformer form="rect" intensity={1.1} position={[0, 2.5, 10]} scale={[16, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} color="#ead0a5" />
      </Environment>
      <hemisphereLight args={['#ffffff', '#b89a70', 0.15]} />
      <directionalLight
        castShadow
        position={[4.5, 9, 5.5]}
        intensity={2.6}
        color="#fff6ea"
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.008}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-span, span, span, -span, 0.5, 30]} />
      </directionalLight>
      {contact > 0 && (
        <ContactShadows position={[0, shadowY, 0]} opacity={contact} scale={contactScale} blur={2.4} far={contactFar} resolution={512} color="#24170a" />
      )}
    </>
  );
}
