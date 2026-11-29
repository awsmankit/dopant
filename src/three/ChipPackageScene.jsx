import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei';
import { GAP, LAYERS } from './packageLayers.js';

// ---------- Procedural textures (illustrative, drawn in code so there are no external assets) ----------

function makeCanvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Substrate top: solder-mask green with copper traces fanning out from the middle.
function drawSubstrate(ctx, s) {
  ctx.fillStyle = '#1d5c3a';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#3f8f60';
  ctx.lineWidth = 2;
  const c = s / 2;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const r0 = s * 0.2;
    const r1 = s * 0.49;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = '#7bbf94';
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      const px = c + (x - 7.5) * (s * 0.028);
      const py = c + (y - 7.5) * (s * 0.028);
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
  }
}

// Die underside: a simplified floorplan (cores, cache, I/O ring). Illustrative, not a real chip.
function drawFloorplan(ctx, s) {
  ctx.fillStyle = '#16243d';
  ctx.fillRect(0, 0, s, s);
  const block = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x * s, y * s, w * s, h * s);
  };
  block(0.04, 0.04, 0.92, 0.07, '#2c4a7a'); // I/O ring
  block(0.04, 0.89, 0.92, 0.07, '#2c4a7a');
  block(0.04, 0.11, 0.07, 0.78, '#2c4a7a');
  block(0.89, 0.11, 0.07, 0.78, '#2c4a7a');
  for (const [x, y] of [[0.14, 0.14], [0.52, 0.14], [0.14, 0.52], [0.52, 0.52]]) {
    block(x, y, 0.34, 0.2, '#7b5fc4'); // cores
    block(x, y + 0.22, 0.34, 0.14, '#3e86c9'); // cache
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 64; i++) {
    ctx.beginPath();
    ctx.moveTo((i / 64) * s, 0);
    ctx.lineTo((i / 64) * s, s);
    ctx.stroke();
  }
}

// ---------- Layer materials ----------

// `state`: 'normal' | 'hover' | 'selected' | 'dim'. Keyed by state so three rebuilds the material,
// because toggling `transparent` on a live material is not reliably picked up.
function M({ state, opacity = 1, transparent = false, ...props }) {
  const dim = state === 'dim';
  const lit = state === 'selected' ? 0.2 : state === 'hover' ? 0.12 : 0;
  return (
    <meshStandardMaterial
      key={state}
      {...props}
      transparent={dim || transparent}
      opacity={dim ? 0.32 : opacity}
      depthWrite={!dim}
      emissive={lit ? '#f0b323' : '#000000'}
      emissiveIntensity={lit}
    />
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
  }, [nx, nz, pitch]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, nx * nz]} position-y={y}>
      {children}
    </instancedMesh>
  );
}

function LayerShapes({ id, state, textures }) {
  switch (id) {
    case 'balls':
      return (
        <GridInstances nx={12} nz={12} pitch={0.22} y={0.08}>
          <sphereGeometry args={[0.08, 20, 14]} />
          <M state={state} color="#c8ccd2" metalness={1} roughness={0.28} />
        </GridInstances>
      );
    case 'substrate':
      return (
        <mesh position-y={0.21}>
          <boxGeometry args={[3, 0.1, 3]} />
          <M attach="material-0" state={state} color="#1d5c3a" roughness={0.55} />
          <M attach="material-1" state={state} color="#1d5c3a" roughness={0.55} />
          <M attach="material-2" state={state} color="#ffffff" map={textures.substrate} roughness={0.5} />
          <M attach="material-3" state={state} color="#1d5c3a" roughness={0.55} />
          <M attach="material-4" state={state} color="#1d5c3a" roughness={0.55} />
          <M attach="material-5" state={state} color="#1d5c3a" roughness={0.55} />
        </mesh>
      );
    case 'bumps':
      return (
        <>
          <GridInstances nx={14} nz={14} pitch={0.085} y={0.285}>
            <cylinderGeometry args={[0.028, 0.028, 0.05, 12]} />
            <M state={state} color="#d4d7dc" metalness={1} roughness={0.3} />
          </GridInstances>
          <mesh position-y={0.285}>
            <boxGeometry args={[1.42, 0.046, 1.42]} />
            <M state={state} color="#d9a441" transparent opacity={0.45} roughness={0.4} />
          </mesh>
        </>
      );
    case 'die':
      return (
        <mesh position-y={0.38}>
          <boxGeometry args={[1.3, 0.14, 1.3]} />
          <M attach="material-0" state={state} color="#8793a6" metalness={0.8} roughness={0.35} />
          <M attach="material-1" state={state} color="#8793a6" metalness={0.8} roughness={0.35} />
          <M attach="material-2" state={state} color="#6c7b92" metalness={0.85} roughness={0.18} />
          <M attach="material-3" state={state} color="#ffffff" map={textures.floorplan} metalness={0.3} roughness={0.45} />
          <M attach="material-4" state={state} color="#8793a6" metalness={0.8} roughness={0.35} />
          <M attach="material-5" state={state} color="#8793a6" metalness={0.8} roughness={0.35} />
        </mesh>
      );
    case 'tim':
      return (
        <mesh position-y={0.465}>
          <boxGeometry args={[1.3, 0.03, 1.3]} />
          <M state={state} color="#b7bdc7" metalness={0.3} roughness={0.55} />
        </mesh>
      );
    case 'lid':
      return (
        <group>
          <RoundedBox args={[2.6, 0.12, 2.6]} radius={0.04} smoothness={3} position-y={0.54}>
            <M state={state} color="#d3d6db" metalness={0.9} roughness={0.38} />
          </RoundedBox>
          {[
            [[1.25, 0.37, 0], [0.1, 0.22, 2.6]],
            [[-1.25, 0.37, 0], [0.1, 0.22, 2.6]],
            [[0, 0.37, 1.25], [2.4, 0.22, 0.1]],
            [[0, 0.37, -1.25], [2.4, 0.22, 0.1]],
          ].map(([position, size], i) => (
            <mesh key={i} position={position}>
              <boxGeometry args={size} />
              <M state={state} color="#d3d6db" metalness={0.9} roughness={0.38} />
            </mesh>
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
      substrate: makeCanvasTexture(1024, drawSubstrate),
      floorplan: makeCanvasTexture(1024, drawFloorplan),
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

export default function ChipPackageScene({ explode, selected, hovered, onSelect, onHover, reducedMotion }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [7.8, 5.6, 9.4], fov: 30 }}
      onPointerMissed={() => onSelect(null)}
      role="img"
      aria-label="Interactive 3D model of a chip package. Drag to rotate. The layer list beside it does the same job with a keyboard."
    >
      <color attach="background" args={['#ead0a5']} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3.2} position={[0, 5, 3]} scale={[9, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-5, 2, -2]} scale={[4, 4, 1]} color="#8fd6ff" />
        <Lightformer form="rect" intensity={1.8} position={[5, 1, 2]} scale={[3, 5, 1]} color="#ffd9a0" />
        <Lightformer form="rect" intensity={1.5} position={[0, 2, 8]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[0, 2, -8]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.0} position={[0, -4, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
      </Environment>
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 6, 4]} intensity={1.1} />

      <Stack
        explode={explode}
        selected={selected}
        hovered={hovered}
        onSelect={onSelect}
        onHover={onHover}
        reducedMotion={reducedMotion}
      />

      <ContactShadows position={[0, -0.37, 0]} opacity={0.55} scale={9} blur={2.6} far={3} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={5}
        maxDistance={18}
        target={[0, 0.95, 0]}
      />
    </Canvas>
  );
}
