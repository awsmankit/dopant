import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Label3D, Stage3D, useDamped } from '../figures/kit/three.jsx';

// The course as a stack of 3D slabs, one per part: part 1 at the bottom, the last part on top. A pulse
// climbs from the bottom slab to the top one, and each slab glows as it passes. The learner's current
// part is labelled "You are here". Picking a slab slides it out like a drawer. A concept diagram only.

const PITCH = 0.52;
const SLAB = [4.2, 0.26, 2.6];
const CYCLE = 5; // seconds for the pulse to climb the stack

function Slab({ layer, index, active, hovered, onPick, onHover, pulseYRef }) {
  const { color } = layer;
  const y = index * PITCH;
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
        tone={layer.here ? 'accent' : 'default'}
        active={active}
        onClick={() => onPick(layer)}
      >
        {layer.here ? `You are here: ${layer.n}. ${layer.label}` : `${layer.n}. ${layer.label}`}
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
    pulseYRef.current = -0.4 + f * (top + 0.8);
    if (mesh.current) {
      mesh.current.visible = true;
      mesh.current.position.y = pulseYRef.current;
    }
    invalidate();
  });
  return (
    <mesh ref={mesh} position={[-SLAB[0] / 2 - 0.35, 0, 0]}>
      <sphereGeometry args={[0.13, 24, 16]} />
      <meshStandardMaterial color="#f0b323" emissive="#f0b323" emissiveIntensity={1.4} />
    </mesh>
  );
}

/** A thin rod up the left side: the path the pulse travels. */
function Rail({ top }) {
  return (
    <mesh position={[-SLAB[0] / 2 - 0.35, top / 2, 0]}>
      <cylinderGeometry args={[0.025, 0.025, top + 0.8, 8]} />
      <meshStandardMaterial color="#6a4a33" />
    </mesh>
  );
}

/** `layers`: [{ id, n, label, color, here }] in course order; the first is drawn at the bottom. */
export default function StackScene({ layers, activeId, onPick, animate }) {
  const [hovered, setHovered] = useState(null);
  const pulseYRef = useRef(-10);
  const top = (layers.length - 1) * PITCH;
  return (
    <Stage3D
      camera={{ position: [6.4, 4.6, 8.4], fov: 30 }}
      target={[0.5, top / 2 - 0.1, 0]}
      label={`The course as a stack of ${layers.length} parts, part 1 at the bottom and part ${layers.length} on top. A glowing pulse climbs from the bottom to the top.`}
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
