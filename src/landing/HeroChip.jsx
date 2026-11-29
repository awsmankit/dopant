import { useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Stack } from '../three/ChipPackageScene.jsx';

// The landing hero: the course's chip package (the same teaching model used across the course) floating on the
// dark stage. It turns slowly; scrolling the hero pulls its layers apart. Hover or tap a layer to name it.

function Turntable({ children, reduced }) {
  const group = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((state, delta) => {
    if (reduced || !group.current) return;
    group.current.rotation.y += delta * 0.18;
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.05;
    invalidate();
  });
  return (
    <group ref={group} rotation-y={-0.6}>
      {children}
    </group>
  );
}

function LookAt({ target }) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.lookAt(...target);
  }, [camera, target]);
  return null;
}

const TARGET = [0, 0.5, 0];

export default function HeroChip({ explode, selected, hovered, onSelect, onHover, reduced }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [6.1, 4.6, 7.3], fov: 30 }}
      gl={{ alpha: true, antialias: true }}
      onPointerMissed={() => onSelect(null)}
      role="img"
      aria-label="A 3D chip package slowly turning. Scrolling pulls its layers apart: solder balls, substrate, bumps, the silicon die, thermal paste and the metal lid."
    >
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3.4} position={[0, 5, 3]} scale={[9, 3, 1]} />
        <Lightformer form="rect" intensity={2.2} position={[-5, 2, -2]} scale={[4, 4, 1]} color="#f08a3c" />
        <Lightformer form="rect" intensity={1.6} position={[5, 1, 2]} scale={[3, 5, 1]} color="#ffd9a0" />
        <Lightformer form="rect" intensity={1.2} position={[0, 2, 8]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, -4, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
      </Environment>
      <LookAt target={TARGET} />
      <ambientLight intensity={0.2} />
      <directionalLight position={[3, 6, 4]} intensity={1.2} />
      <group position-y={0.15 - explode * 1.55}>
        <Turntable reduced={reduced}>
          <Stack
            explode={explode}
            selected={selected}
            hovered={hovered}
            onSelect={onSelect}
            onHover={onHover}
            reducedMotion={reduced}
          />
        </Turntable>
      </group>
      <ContactShadows position={[0, -0.3, 0]} opacity={0.6} scale={10} blur={2.8} far={4} color="#000" />
    </Canvas>
  );
}
