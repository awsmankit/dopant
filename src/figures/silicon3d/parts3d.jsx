// Small building blocks shared by the silicon3d figures. Only 3D figures import this file.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from '../kit/three.jsx';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materials, ui } from '../kit/theme.js';
import { siFinish } from './realismSiliconKit.js';

// Rounded-box geometries, shared by every slab of the same size (built once, never disposed).
const rounded = new Map();
function roundedBox(w, h, d) {
  const r = Math.min(0.04, w * 0.18, h * 0.18, d * 0.18);
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}`;
  if (!rounded.has(key)) {
    if (rounded.size > 400) rounded.clear();
    rounded.set(key, new RoundedBoxGeometry(w, h, d, 2, r));
  }
  return rounded.get(key);
}

/**
 * An axis-aligned box given by its min and max corners, so section cuts and stacks can be written as
 * coordinates. `mat` is a name from siFinish (realismSiliconKit.js) or the theme's materials, or a finish
 * object. Edges are slightly rounded, as real structures are; `round={false}` gives a sharp box (a
 * scaled unit cube, so slabs that move with a drag never rebuild geometry), for cut faces.
 */
export function Slab({ min, max, mat = 'silicon', color, opacity, emissive, emissiveIntensity = 0, onClick, onPointerOver, onPointerOut, highlight = false, round = true, ...rest }) {
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos = [(max[0] + min[0]) / 2, (max[1] + min[1]) / 2, (max[2] + min[2]) / 2];
  const base = typeof mat === 'string' ? (siFinish[mat] ?? materials[mat]) : mat;
  const transparent = base.transparent || opacity !== undefined;
  if (size.some((s) => s <= 1e-4)) return null;
  const geo = round ? roundedBox(...size) : null;
  return (
    <mesh
      position={pos}
      scale={round ? 1 : size}
      {...(geo ? { geometry: geo, dispose: null } : {})}
      castShadow={!transparent}
      receiveShadow
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      {...rest}
    >
      {!round && <boxGeometry />}
      <meshPhysicalMaterial
        key={transparent ? 't' : 'o'}
        {...base}
        color={color ?? base.color}
        transparent={transparent}
        opacity={opacity ?? base.opacity ?? 1}
        depthWrite={!transparent}
        emissive={highlight ? ui.accent : (emissive ?? '#000000')}
        emissiveIntensity={highlight ? 0.35 : emissiveIntensity}
      />
    </mesh>
  );
}

/** A straight dimension line with end ticks, drawn as thin boxes (WebGL lines are 1 px). */
export function Dimension({ from, to, color = ui.ink, thickness = 0.02, tick = 0.18 }) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());
  return (
    <group position={mid} quaternion={q}>
      <mesh scale={[len, thickness, thickness]}>
        <boxGeometry />
        <meshBasicMaterial color={color} />
      </mesh>
      {[-len / 2, len / 2].map((x) => (
        <mesh key={x} position={[x, 0, 0]} scale={[thickness, tick, thickness]}>
          <boxGeometry />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

/** A solid arrow from `from` to `to` (shaft and cone). */
export function Arrow({ from, to, color = ui.accent, radius = 0.05, head = 0.22 }) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-3) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const shaft = Math.max(0, len - head);
  return (
    <group position={a} quaternion={q}>
      <mesh position={[0, shaft / 2, 0]}>
        <cylinderGeometry args={[radius, radius, shaft, 12]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]}>
        <coneGeometry args={[radius * 2.4, head, 16]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </group>
  );
}

/**
 * Moves the camera to a preset (position and orbit target) whenever `preset` changes, with a short
 * damped glide (a jump under reduced motion). The user can orbit freely in between.
 */
export function CameraRig({ preset }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const goal = useRef(null);
  const latest = useRef(preset);
  useLayoutEffect(() => {
    latest.current = preset;
  });
  const key = preset ? `${preset.position.join(',')}|${preset.target.join(',')}` : '';
  const first = useRef(true);

  useEffect(() => {
    const p = latest.current;
    if (!p) return;
    // The first preset is the Stage3D starting view; only later changes move the camera.
    if (first.current) {
      first.current = false;
      return;
    }
    goal.current = { pos: new THREE.Vector3(...p.position), target: new THREE.Vector3(...p.target) };
    invalidate();
  }, [key, invalidate]);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    const t = reduced ? 1 : 1 - Math.exp(-6 * delta);
    camera.position.lerp(g.pos, t);
    controls.target.lerp(g.target, t);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.01 && controls.target.distanceTo(g.target) < 0.01) {
      camera.position.copy(g.pos);
      controls.target.copy(g.target);
      goal.current = null;
    }
    invalidate();
  });
  return null;
}

/** Instanced spheres at given positions (dots for electrons, holes, vias). */
export function Dots({ points, radius = 0.05, color, emissive = 0, segments = 10 }) {
  const ref = useRef();
  const geo = useMemo(() => new THREE.SphereGeometry(1, segments, Math.max(6, segments - 2)), [segments]);
  useEffect(() => () => geo.dispose(), [geo]);
  const cap = Math.max(1, points.length);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    points.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.scale.setScalar(radius);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.count = points.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [points, radius]);
  return (
    <instancedMesh key={cap} ref={ref} args={[geo, undefined, cap]}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} roughness={0.4} />
    </instancedMesh>
  );
}
