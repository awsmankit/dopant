// Shared pieces for the hardware3d exploded-view scenes: a state-aware material, an explode driver,
// draggable layers, camera presets, canvas textures and DOM controls (part list, detail card).
// Only the 3D figures in this folder import it, because it pulls in three.js.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Draggable3D, useReducedMotion } from '../kit/three.jsx';
import { ui } from '../kit/theme.js';
import { clamp01, rowStyle, setCursor, setGroup } from './sceneHooks.js';

/**
 * meshStandardMaterial that reacts to hover / selection. `state`: 'normal' | 'hover' | 'selected' | 'dim'.
 * Keyed by state so three rebuilds it (toggling `transparent` on a live material is unreliable).
 */
export function PartMat({ state = 'normal', opacity = 1, transparent = false, ...props }) {
  const dim = state === 'dim';
  const lit = state === 'selected' ? 0.28 : state === 'hover' ? 0.14 : 0;
  return (
    <meshStandardMaterial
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

/** A box whose front (+z) face shows a cut-face texture. size [w,h,d], placed with its front at z=0. */
export function CutBox({ size, x = 0, y, state, face, color, metalness = 0.1, roughness = 0.6, transparent, opacity }) {
  const [, h, d] = size;
  const common = { state, color, metalness, roughness, transparent, opacity };
  return (
    <mesh position={[x, y + h / 2, -d / 2]}>
      <boxGeometry args={size} />
      {[0, 1, 2, 3, 5].map((i) => (
        <PartMat key={i} attach={`material-${i}`} {...common} />
      ))}
      <PartMat attach="material-4" {...common} color={face ? '#ffffff' : color} map={face ?? null} metalness={0} roughness={0.7} />
    </mesh>
  );
}

/**
 * One layer of an exploded stack. The group registers itself in `groups` (so the driver can move it) and
 * can be grabbed and dragged vertically: the layer follows the pointer, and every other layer spreads in
 * proportion. A short click (no drag) selects it.
 */
export function ExplodeLayer({ id, groups, explode, setExplode, travel, onSelect, onHover, children }) {
  const start = useRef(null);
  const gl = useThree((s) => s.gl);
  return (
    <group
      ref={(el) => setGroup(groups, id, el)}
    >
      <Draggable3D
        axis="y"
        onDragStart={(p) => {
          start.current = { y: p.y, e: explode };
        }}
        onDrag={(p) => {
          const s = start.current;
          if (!s || travel <= 0) return;
          setExplode(clamp01(s.e + (p.y - s.y) / travel));
        }}
        onDragEnd={() => {
          start.current = null;
        }}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onSelect(id);
        }}
      >
        <group
          onPointerOver={(e) => {
            // Stop here so parts behind this one do not also light up; set the grab cursor ourselves
            // because the Draggable3D wrapper no longer sees the event.
            e.stopPropagation();
            if (!start.current) setCursor(gl, 'grab');
            onHover(id);
          }}
          onPointerOut={() => {
            if (!start.current) setCursor(gl, '');
            onHover(null);
          }}
        >
          {children}
        </group>
      </Draggable3D>
    </group>
  );
}

/**
 * Tags a sub-part inside a layer with its own id: clicks and hovers on it select / highlight `id`
 * instead of the layer. Dragging still moves the layer it sits in.
 */
export function Pick({ id, onSelect, onHover, children }) {
  const gl = useThree((s) => s.gl);
  return (
    <group
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setCursor(gl, 'grab');
        onHover(id);
      }}
      onPointerOut={() => {
        setCursor(gl, '');
        onHover(null);
      }}
    >
      {children}
    </group>
  );
}

/** Instanced copies of one shape on a grid; `keep(x, z)` can drop positions (for non-rectangular areas). */
export function GridInstances({ nx, nz, pitch, y = 0, x0 = 0, z0 = 0, keep, children, ...rest }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const out = [];
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        const x = x0 + (i - (nx - 1) / 2) * pitch;
        const z = z0 + (k - (nz - 1) / 2) * pitch;
        if (!keep || keep(x, z)) out.push([x, z]);
      }
    }
    return out;
  }, [nx, nz, pitch, x0, z0, keep]);
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    positions.forEach(([x, z], i) => {
      dummy.position.set(x, 0, z);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [positions]);
  return (
    <instancedMesh key={positions.length} ref={ref} args={[undefined, undefined, positions.length]} position-y={y} {...rest}>
      {children}
    </instancedMesh>
  );
}

/**
 * Moves the camera (and the orbit target) to a preset when `view` changes. `view`:
 * { position: [x,y,z], target: [x,y,z], n } where n is bumped to re-trigger the same preset. Stops as
 * soon as the learner starts orbiting. `liftRef.current` is added to y (scenes that rise as they explode).
 */
export function CameraRig({ view, liftRef }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const goal = useRef(null);

  useEffect(() => {
    if (!view || !controls) return undefined;
    const lift = liftRef?.current ?? 0;
    goal.current = {
      pos: new THREE.Vector3(view.position[0], view.position[1] + lift, view.position[2]),
      target: new THREE.Vector3(view.target[0], view.target[1] + lift, view.target[2]),
    };
    invalidate();
    const stop = () => {
      goal.current = null;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [view, controls, invalidate, liftRef]);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = reduced ? 1 : 1 - Math.exp(-5 * Math.min(delta, 0.1));
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.005 && controls.target.distanceTo(g.target) < 0.005) goal.current = null;
    else invalidate();
  });
  return null;
}

/**
 * A polyline drawn over the model (always on top) whose points ride with exploded layers. points:
 * [x, y, index] with y the assembled height; each point is raised by index × gap × t. `register` adds
 * an updater the scene's driver calls with t every frame.
 */
export function PathLine({ points, color, register, gap, z = 0.06, width = 4 }) {
  const line = useRef();
  const head = useRef();
  const initial = useMemo(() => points.map(([x, y]) => [x, y, z]), [points, z]);
  useEffect(
    () =>
      register((t) => {
        const flat = [];
        for (const [x, y, i] of points) flat.push(x, y + i * gap * t, z);
        line.current?.geometry.setPositions(flat);
        const n = flat.length;
        const a = new THREE.Vector3(flat[n - 6], flat[n - 5], flat[n - 4]);
        const b = new THREE.Vector3(flat[n - 3], flat[n - 2], flat[n - 1]);
        if (head.current) {
          head.current.position.copy(b);
          head.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        }
      }),
    [points, register, gap, z],
  );
  return (
    <>
      <Line ref={line} points={initial} color={color} lineWidth={width} depthTest={false} renderOrder={10} />
      <mesh ref={head} renderOrder={11}>
        <coneGeometry args={[0.08, 0.2, 16]} />
        <meshBasicMaterial color={color} depthTest={false} />
      </mesh>
    </>
  );
}

// ---------- DOM controls ----------

const panel = { display: 'grid', gap: 10, width: '100%' };
const small = { fontSize: '0.8rem', fontWeight: 700, color: ui.ink2, marginRight: 4 };

/** Buttons for every selectable part: the keyboard route to selection. */
export function PartList({ label = 'Parts', parts, selected, onSelect }) {
  return (
    <div style={rowStyle} role="group" aria-label={label}>
      <span style={small}>{label}:</span>
      {parts.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`fk-btn${selected === p.id ? ' fk-btn--primary' : ''}`}
          aria-pressed={selected === p.id}
          onClick={() => onSelect(selected === p.id ? null : p.id)}
          style={{ minHeight: 30, padding: '2px 10px', fontSize: '0.8rem' }}
        >
          {p.short ?? p.name}
        </button>
      ))}
    </div>
  );
}

/** A row of small buttons (camera presets, explode presets). items: [{ label, onClick, active }] */
export function ButtonRow({ label, items }) {
  return (
    <div style={rowStyle} role="group" aria-label={label}>
      <span style={small}>{label}:</span>
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          className={`fk-btn${it.active ? ' fk-btn--primary' : ''}`}
          aria-pressed={it.active ?? undefined}
          onClick={it.onClick}
          style={{ minHeight: 30, padding: '2px 10px', fontSize: '0.8rem' }}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** The card describing the selected part (or a prompt when nothing is selected). */
export function DetailCard({ part, empty, children }) {
  return (
    <div
      aria-live="polite"
      style={{
        border: `1.5px solid ${part ? ui.accent : '#dfc59a'}`,
        background: '#fffaf0',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: '0.9rem',
        lineHeight: 1.45,
        minHeight: '3.6em',
      }}
    >
      {part ? (
        <>
          <strong>{part.name}.</strong> {part.role ? <em>{part.role}.</em> : null} {part.detail}
          {children}
        </>
      ) : (
        <span style={{ color: ui.ink2 }}>{empty}</span>
      )}
    </div>
  );
}

export function ControlPanel({ children }) {
  return <div style={panel}>{children}</div>;
}

