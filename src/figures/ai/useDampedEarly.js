import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from '../kit/hooks.js';

// Like the kit's useDamped, but updates in a negative-priority frame callback so that child components
// reading the ref inside their own useFrame see this frame's value (child effects subscribe before the
// parent's, so with equal priority they would read last frame's value and miss the final frame).
export function useDampedEarly(target, lambda = 6) {
  const value = useRef(target);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  useFrame((_, delta) => {
    if (reduced) {
      value.current = target;
      return;
    }
    const next = THREE.MathUtils.damp(value.current, target, lambda, Math.min(delta, 0.1));
    value.current = Math.abs(next - target) < 1e-4 ? target : next;
    if (value.current !== target) invalidate();
  }, -1);
  useEffect(() => invalidate(), [target, invalidate]);
  return value;
}
