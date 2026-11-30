// Shared 3D stage. Import from 'src/figures/kit/three.jsx' ONLY in 3D figures: it pulls in three.js,
// which is large, so 2D figures must not import it.
//
//   <Stage3D camera={{ position: [6, 4, 7], fov: 32 }} target={[0, 0.5, 0]} label="3D model of ...">
//     ...meshes...
//     <Label3D position={[0, 1, 0]}>Gate</Label3D>
//   </Stage3D>
//
// What it gives every scene: the site's lighting and stage colour, soft contact shadows, orbit controls
// with sensible limits, render-on-demand (no battery drain when idle), device-pixel-ratio capping, a
// WebGL fallback message, and a DOM overlay for labels that works around the drei <Html> mounting issue
// documented in the threejs-react-three-fiber skill.

import { createContext, useContext, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import { hasWebGL, useReducedMotion } from './hooks.js';
import { ui } from './theme.js';

const OverlayContext = createContext(null);

export function Stage3D({
  children,
  camera = { position: [6, 4.5, 7], fov: 32 },
  target = [0, 0, 0],
  label,
  minDistance = 2,
  maxDistance = 40,
  shadows = true,
  shadowY = -0.01,
  autoRotate = false,
  enableZoom = true,
  maxPolarAngle = Math.PI,
  onPointerMissed,
  background = ui.stage,
  studio = null, // replaces the default lights and shadows (e.g. <Studio /> from hardware3d/realism.jsx)
}) {
  const overlay = useRef(null);
  const [overlayEl, setOverlayEl] = useState(null);
  const reduced = useReducedMotion();
  useEffect(() => setOverlayEl(overlay.current), []);

  if (!hasWebGL()) {
    return <p className="fk-nowebgl">This device cannot show 3D models (WebGL is unavailable). The text description below covers the same content.</p>;
  }

  return (
    <div className="fk-stage3d">
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={camera}
        role="img"
        aria-label={label}
        gl={{ antialias: true, preserveDrawingBuffer: false }}
        onPointerMissed={onPointerMissed}
      >
        <color attach="background" args={[background]} />
        {studio ?? (
          <>
            <Environment resolution={256}>
              <Lightformer form="rect" intensity={3} position={[0, 6, 3]} scale={[10, 3, 1]} />
              <Lightformer form="rect" intensity={1.5} position={[-6, 2, -2]} scale={[4, 5, 1]} color="#ffe2bd" />
              <Lightformer form="rect" intensity={1.6} position={[6, 1.5, 2]} scale={[3, 5, 1]} color="#ffd29a" />
              <Lightformer form="rect" intensity={1.2} position={[0, 2, 9]} scale={[12, 4, 1]} />
              <Lightformer form="rect" intensity={1.0} position={[0, -5, 0]} scale={[12, 12, 1]} rotation-x={Math.PI / 2} />
            </Environment>
            <ambientLight intensity={0.3} />
            <directionalLight position={[4, 7, 5]} intensity={1.1} />
          </>
        )}
        <OverlayContext.Provider value={overlayEl}>{children}</OverlayContext.Provider>
        {shadows && !studio && <ContactShadows position={[0, shadowY, 0]} opacity={0.45} scale={20} blur={2.6} far={6} />}
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={enableZoom}
          target={target}
          minDistance={minDistance}
          maxDistance={maxDistance}
          autoRotate={autoRotate && !reduced}
          autoRotateSpeed={0.6}
          maxPolarAngle={maxPolarAngle}
        />
      </Canvas>
      <div ref={overlay} className="fk-stage3d__overlay" />
    </div>
  );
}

/** A text label pinned to a 3D point. Keep labels short; put detail in the caption or a side panel. */
export function Label3D({ position, children, tone = 'default', onClick, active = false }) {
  const overlay = useContext(OverlayContext);
  if (!overlay) return null;
  return (
    <Html position={position} center portal={{ current: overlay }} zIndexRange={[10, 0]}>
      <span
        className={`fk-label3d fk-label3d--${tone}${active ? ' is-active' : ''}${onClick ? ' is-clickable' : ''}`}
        onClick={onClick}
        role={onClick ? 'button' : undefined}
      >
        {children}
      </span>
    </Html>
  );
}

/**
 * Smoothly moves a number toward `target` (critically damped), invalidating the frame while it moves.
 * Returns a ref whose .current is the animated value. Jumps immediately under reduced motion.
 */
export function useDamped(target, lambda = 6) {
  const value = useRef(target);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  // Priority -1 runs this before ordinary useFrame callbacks, so children that read the ref in their
  // own useFrame see this frame's value (not last frame's) and never miss the final step.
  useFrame((_, delta) => {
    if (reduced) {
      value.current = target;
      return;
    }
    const next = THREE.MathUtils.damp(value.current, target, lambda, delta);
    value.current = Math.abs(next - target) < 1e-4 ? target : next;
    if (value.current !== target) invalidate();
  }, -1);
  useEffect(() => invalidate(), [target, invalidate]);
  return value;
}

export { useReducedMotion };

/**
 * Drag a 3D object directly. Wrap the meshes to move; you get the pointer's position on a plane
 * through the object as it moves, and orbit controls pause while dragging.
 *
 *   <Draggable3D axis="y" onDrag={(p) => setGap(clamp(p.y))} label="Lift the lid">
 *     <mesh>...</mesh>
 *   </Draggable3D>
 *
 * axis: 'x' | 'y' | 'z' constrains motion to that axis (the drag plane faces the camera around it);
 * 'xz' drags on the horizontal plane. Always also give a keyboard route (a button or a list) for the
 * same change, because 3D canvases are not keyboard-focusable.
 */
export function Draggable3D({ axis = 'y', onDrag, onDragStart, onDragEnd, children, ...groupProps }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const gl = useThree((s) => s.gl);
  const plane = useRef(new THREE.Plane());
  const hit = useRef(new THREE.Vector3());
  const offset = useRef(new THREE.Vector3());
  const active = useRef(false);

  const planeFor = (point) => {
    const normal = new THREE.Vector3();
    if (axis === 'xz') normal.set(0, 1, 0);
    else {
      // A plane containing the drag axis that faces the camera as much as possible.
      const along = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
      const view = new THREE.Vector3().subVectors(camera.position, point);
      normal.copy(view.sub(along.clone().multiplyScalar(view.dot(along)))).normalize();
      if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
    }
    plane.current.setFromNormalAndCoplanarPoint(normal, point);
  };

  return (
    <group
      {...groupProps}
      onPointerDown={(e) => {
        e.stopPropagation();
        active.current = true;
        planeFor(e.point);
        offset.current.set(0, 0, 0);
        if (controls) controls.enabled = false;
        e.target.setPointerCapture?.(e.pointerId);
        gl.domElement.style.cursor = 'grabbing';
        onDragStart?.(e.point.clone());
      }}
      onPointerMove={(e) => {
        if (!active.current) return;
        e.stopPropagation();
        if (e.ray.intersectPlane(plane.current, hit.current)) {
          const p = hit.current.clone();
          if (axis === 'x') p.set(p.x, e.point.y, e.point.z);
          onDrag(p);
        }
      }}
      onPointerUp={(e) => {
        if (!active.current) return;
        active.current = false;
        if (controls) controls.enabled = true;
        e.target.releasePointerCapture?.(e.pointerId);
        gl.domElement.style.cursor = '';
        onDragEnd?.();
      }}
      onPointerOver={() => {
        if (!active.current) gl.domElement.style.cursor = 'grab';
      }}
      onPointerOut={() => {
        if (!active.current) gl.domElement.style.cursor = '';
      }}
    >
      {children}
    </group>
  );
}
