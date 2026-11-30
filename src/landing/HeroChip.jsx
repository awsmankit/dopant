import { useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stack } from '../three/ChipPackageScene.jsx';
import { Studio } from '../figures/hardware3d/realism.jsx';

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
      {/* The course's photographic studio (environment baked in the browser, key light with shadows,
          contact shadow); a 1024 shadow map because the turntable redraws every frame. */}
      <Studio shadowY={-0.3} span={4} exposure={1} contact={0.6} contactScale={10} contactFar={4} shadowSize={1024} />
      <LookAt target={TARGET} />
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
    </Canvas>
  );
}
