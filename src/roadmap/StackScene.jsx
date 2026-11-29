import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Label3D, Stage3D, useDamped } from '../figures/kit/three.jsx';
import { TRACK_BY_ID } from './roadmapData.js';

// The abstraction stack as 3D slabs, AI models on top and silicon at the bottom. A pulse falls from the
// top layer (where a software and AI engineer starts) down to silicon; each slab glows as it passes.
// Picking a slab slides it out like a drawer. This is a concept diagram, not a physical model.

const PITCH = 0.52;
const SLAB = [4.2, 0.26, 2.6];
const CYCLE = 5; // seconds for the pulse to fall through the stack

function Slab({ layer, index, count, active, hovered, onPick, onHover, pulseYRef }) {
  const color = layer.known ? '#3a2415' : TRACK_BY_ID[layer.stage].color;
  const y = (count - 1 - index) * PITCH;
  const out = useDamped(active ? 0.9 : hovered ? 0.3 : 0, 7);
  const group = useRef(null);
  const mat = useRef(null);
  useFrame(() => {
    if (group.current) group.current.position.z = out.current;
    if (mat.current) {
      const d = Math.abs(pulseYRef.current - y);
      mat.current.emissiveIntensity = Math.max(active ? 0.35 : 0, 0.9 * Math.max(0, 1 - d / 0.45));
    }
  });
  return (
    <group ref={group} position={[0, y, 0]}>
      <RoundedBox
        args={SLAB}
        radius={0.06}
        smoothness={3}
        onClick={(e) => {
          e.stopPropagation();
          onPick(layer);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(layer.id);
        }}
        onPointerOut={() => onHover(null)}
      >
        <meshStandardMaterial ref={mat} color={color} emissive={color} emissiveIntensity={0} roughness={0.55} metalness={0.15} />
      </RoundedBox>
      <Label3D
        position={[SLAB[0] / 2 + 0.15, 0, SLAB[2] / 2]}
        tone={layer.known ? 'accent' : 'default'}
        active={active}
        onClick={() => onPick(layer)}
      >
        {layer.known ? `You are here: ${layer.label}` : layer.label}
      </Label3D>
    </group>
  );
}

function Pulse({ top, animate, pulseYRef }) {
  const mesh = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  const clock = useRef(0);
  useFrame((_, delta) => {
    if (!animate) {
      pulseYRef.current = -10;
      if (mesh.current) mesh.current.visible = false;
      return;
    }
    clock.current = (clock.current + delta) % CYCLE;
    const f = clock.current / CYCLE;
    pulseYRef.current = top + 0.4 - f * (top + 0.8);
    if (mesh.current) {
      mesh.current.visible = true;
      mesh.current.position.y = pulseYRef.current;
    }
    invalidate();
  });
  return (
    <mesh ref={mesh} position={[-SLAB[0] / 2 - 0.35, top, 0]}>
      <sphereGeometry args={[0.13, 24, 16]} />
      <meshStandardMaterial color="#f0b323" emissive="#f0b323" emissiveIntensity={1.4} />
    </mesh>
  );
}

/** A thin rod down the left side: the path the pulse travels. */
function Rail({ top }) {
  return (
    <mesh position={[-SLAB[0] / 2 - 0.35, top / 2, 0]}>
      <cylinderGeometry args={[0.025, 0.025, top + 0.8, 8]} />
      <meshStandardMaterial color="#6a4a33" />
    </mesh>
  );
}

export default function StackScene({ layers, activeId, onPick, animate }) {
  const [hovered, setHovered] = useState(null);
  const pulseYRef = useRef(-10);
  const top = (layers.length - 1) * PITCH;
  return (
    <Stage3D
      camera={{ position: [6.4, 4.6, 8.4], fov: 30 }}
      target={[0.5, top / 2 - 0.1, 0]}
      label="A stack of eight layers, from AI models and software at the top down to silicon and manufacturing at the bottom. A glowing pulse travels from the top layer to the bottom."
      minDistance={6}
      maxDistance={18}
      enableZoom={false}
      shadowY={-0.2}
      maxPolarAngle={Math.PI / 2.05}
    >
      <Rail top={top} />
      <Pulse top={top} animate={animate} pulseYRef={pulseYRef} />
      {layers.map((layer, i) => (
        <Slab
          key={layer.id}
          layer={layer}
          index={i}
          count={layers.length}
          active={layer.id === activeId}
          hovered={layer.id === hovered}
          onPick={onPick}
          onHover={setHovered}
          pulseYRef={pulseYRef}
        />
      ))}
    </Stage3D>
  );
}
