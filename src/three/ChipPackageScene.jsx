import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RealBox, RealMat } from '../figures/hardware3d/realism.jsx';
import { finish as F } from '../figures/hardware3d/realismKit.js';
import { GAP, LAYERS } from './packageLayers.js';

// The look follows the course's photographic 3D kit (src/figures/hardware3d/realism.jsx): physically
// based silicon, solder, solder mask, indium and a nickel-plated lid, lit by the Studio rig in
// HeroChip.jsx. Textures are drawn in code (no downloads) and are illustrative.

// ---------- Procedural textures ----------

function makeCanvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Substrate top: dark green solder mask; the copper escape wiring under it shows as slightly lighter
// green lines that leave the die's bump field in parallel groups and fan out at 45°; plated bump pads
// in the middle (hidden under the die until the package is pulled apart) and a gold pin-1 triangle.
function drawSubstrate(ctx, s) {
  ctx.fillStyle = '#183b26';
  ctx.fillRect(0, 0, s, s);
  const c = s / 2;
  const field = s * 0.215; // half-width of the bump field (the die is 1.3 of the 3.0 substrate)
  ctx.strokeStyle = '#24543a';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((side * Math.PI) / 2);
    for (let i = -11; i <= 11; i++) {
      const o = i * s * 0.016;
      ctx.beginPath();
      ctx.moveTo(o, field);
      ctx.lineTo(o, field + s * 0.03);
      ctx.lineTo(o * 1.9, field + s * 0.03 + Math.abs(o * 0.9));
      ctx.lineTo(o * 1.9, c);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#b98f55'; // plated bump pads
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      ctx.beginPath();
      ctx.arc(c + (x - 7.5) * (s * 0.028), c + (y - 7.5) * (s * 0.028), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#d8ad55'; // pin-1 (A1) mark in a corner
  ctx.beginPath();
  ctx.moveTo(s * 0.015, s * 0.015);
  ctx.lineTo(s * 0.06, s * 0.015);
  ctx.lineTo(s * 0.015, s * 0.06);
  ctx.closePath();
  ctx.fill();
}

// Substrate edge: solder mask, build-up layers with thin copper, and the darker glass-fibre core.
function drawSubstrateEdge(ctx, w, h) {
  ctx.fillStyle = '#4c4636'; // core laminate
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#6b6853'; // build-up dielectric
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  ctx.fillStyle = '#183b26'; // solder mask
  ctx.fillRect(0, 0, w, h * 0.09);
  ctx.fillRect(0, h * 0.91, w, h * 0.09);
  ctx.fillStyle = '#a87a52'; // copper planes and traces, seen edge-on
  for (const y of [0.14, 0.23, 0.74, 0.83]) {
    for (let x = 0; x < w; x += 23) ctx.fillRect(x, y * h, 16 + ((x * 7) % 9), Math.max(1, h * 0.04));
  }
}

// Die underside: a simplified floorplan (cores, cache, I/O ring). Illustrative, not a real chip.
function drawFloorplan(ctx, s) {
  ctx.fillStyle = '#1b2333';
  ctx.fillRect(0, 0, s, s);
  const block = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x * s, y * s, w * s, h * s);
  };
  block(0.04, 0.04, 0.92, 0.07, '#2e3c55'); // I/O ring
  block(0.04, 0.89, 0.92, 0.07, '#2e3c55');
  block(0.04, 0.11, 0.07, 0.78, '#2e3c55');
  block(0.89, 0.11, 0.07, 0.78, '#2e3c55');
  for (const [x, y] of [[0.14, 0.14], [0.52, 0.14], [0.14, 0.52], [0.52, 0.52]]) {
    block(x, y, 0.34, 0.2, '#4b4470'); // cores
    block(x, y + 0.22, 0.34, 0.14, '#2f5878'); // cache
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 64; i++) {
    ctx.beginPath();
    ctx.moveTo((i / 64) * s, 0);
    ctx.lineTo((i / 64) * s, s);
    ctx.stroke();
  }
}

// ---------- Shapes ----------

// Rounded-edge boxes, shared between meshes of the same size. Box faces: 0 +x, 1 -x, 2 top, 3 bottom,
// 4 +z, 5 -z.
const boxes = new Map();
function rounded(w, h, d, r) {
  const key = `${w}|${h}|${d}|${r}`;
  if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, 2, r));
  return boxes.get(key);
}

/** A rounded box centred at `at`, with one finish, or per-face finishes from `faces(i)`. */
function Slab({ size, at, r = 0.015, state, look, faces }) {
  const geometry = rounded(size[0], size[1], size[2], r);
  return (
    <mesh geometry={geometry} position={at} castShadow={!look?.transparent} receiveShadow>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <RealMat key={i} attach={`material-${i}`} state={state} {...(faces ? faces(i) : look)} />
      ))}
    </mesh>
  );
}

function GridInstances({ nx, nz, pitch, y, children }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    let i = 0;
    for (let x = 0; x < nx; x++) {
      for (let z = 0; z < nz; z++) {
        dummy.position.set((x - (nx - 1) / 2) * pitch, 0, (z - (nz - 1) / 2) * pitch);
        dummy.updateMatrix();
        ref.current.setMatrixAt(i++, dummy.matrix);
      }
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [nx, nz, pitch]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, nx * nz]} position-y={y} castShadow receiveShadow>
      {children}
    </instancedMesh>
  );
}

const MASK = { ...F.substrate, color: '#143322' };
// Nickel-plated lid, a shade darker than the figures' so the overhead softbox does not wash it to white
// against the dark hero.
const LID = { ...F.lid, color: '#a9adb2', roughness: 0.34 };

function LayerShapes({ id, state, textures }) {
  switch (id) {
    case 'balls':
      return (
        <GridInstances nx={12} nz={12} pitch={0.22} y={0.08}>
          <sphereGeometry args={[0.08, 20, 14]} />
          <RealMat state={state} {...F.solder} />
        </GridInstances>
      );
    case 'substrate':
      return (
        <Slab
          size={[3, 0.1, 3]}
          at={[0, 0.21, 0]}
          r={0.012}
          state={state}
          faces={(i) => (i === 2 ? { ...MASK, color: '#ffffff', map: textures.substrate } : i === 3 ? MASK : { ...F.substrate, color: '#ffffff', clearcoat: 0.2, map: textures.edge })}
        />
      );
    case 'bumps':
      return (
        <>
          <GridInstances nx={14} nz={14} pitch={0.085} y={0.285}>
            <cylinderGeometry args={[0.028, 0.028, 0.05, 12]} />
            <RealMat state={state} {...F.solder} />
          </GridInstances>
          <mesh position-y={0.285}>
            <boxGeometry args={[1.42, 0.046, 1.42]} />
            <RealMat state={state} {...F.underfill} />
          </mesh>
        </>
      );
    case 'die':
      return (
        <Slab
          size={[1.3, 0.14, 1.3]}
          at={[0, 0.38, 0]}
          r={0.01}
          state={state}
          faces={(i) => (i === 2 ? F.silicon : i === 3 ? { ...F.diePhoto, map: textures.floorplan } : F.siliconEdge)}
        />
      );
    case 'tim':
      return <Slab size={[1.3, 0.03, 1.3]} at={[0, 0.465, 0]} r={0.008} state={state} look={F.indium} />;
    case 'lid':
      return (
        <group>
          <RealBox size={[2.6, 0.12, 2.6]} y={0.48} z={1.3} radius={0.04} state={state} look={LID} />
          {[
            [[1.25, 0.37, 0], [0.1, 0.22, 2.6]],
            [[-1.25, 0.37, 0], [0.1, 0.22, 2.6]],
            [[0, 0.37, 1.25], [2.4, 0.22, 0.1]],
            [[0, 0.37, -1.25], [2.4, 0.22, 0.1]],
          ].map(([position, size], i) => (
            <RealBox key={i} size={size} x={position[0]} y={position[1] - size[1] / 2} z={position[2] + size[2] / 2} radius={0.02} state={state} look={LID} />
          ))}
        </group>
      );
    default:
      return null;
  }
}

export function Stack({ explode, selected, hovered, onSelect, onHover, reducedMotion }) {
  const invalidate = useThree((s) => s.invalidate);
  const groups = useRef({});
  const t = useRef(explode);

  const textures = useMemo(
    () => ({
      substrate: makeCanvasTexture(1024, 1024, (ctx, w) => drawSubstrate(ctx, w)),
      edge: makeCanvasTexture(512, 24, drawSubstrateEdge),
      floorplan: makeCanvasTexture(1024, 1024, (ctx, w) => drawFloorplan(ctx, w)),
    }),
    [],
  );
  // Textures are passed in as props, so fiber will not dispose them for us.
  useEffect(() => () => Object.values(textures).forEach((tx) => tx.dispose()), [textures]);

  useFrame((_, delta) => {
    t.current = reducedMotion ? explode : THREE.MathUtils.damp(t.current, explode, 6, delta);
    if (Math.abs(t.current - explode) < 0.0005) t.current = explode;
    else invalidate();
    for (const layer of LAYERS) {
      const group = groups.current[layer.id];
      if (group) group.position.y = layer.index * GAP * t.current;
    }
  });

  return (
    <group position-y={-0.35}>
      {LAYERS.map((layer) => {
        const state =
          selected === layer.id ? 'selected' : selected ? 'dim' : hovered === layer.id ? 'hover' : 'normal';
        return (
          <group
            key={layer.id}
            ref={(el) => {
              groups.current[layer.id] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(selected === layer.id ? null : layer.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(layer.id);
            }}
            onPointerOut={() => onHover(null)}
          >
            <LayerShapes id={layer.id} state={state} textures={textures} />
          </group>
        );
      })}
    </group>
  );
}
