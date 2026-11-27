// Hooks and small helpers shared by the hardware3d scenes (kept apart from sceneKit.jsx so that file
// only exports components).
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from '../kit/three.jsx';

/** Sets the canvas cursor (grab / grabbing / default). */
export function setCursor(gl, cursor) {
  gl.domElement.style.cursor = cursor;
}

/** Records (or forgets) a layer's group in a ref'd map, so a scene's driver can move it. */
export function setGroup(groups, id, el) {
  if (el) groups.current[id] = el;
  else delete groups.current[id];
}

export const rowStyle = { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' };

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function partState(id, selected, hovered) {
  if (selected === id) return 'selected';
  if (selected) return 'dim';
  if (hovered === id) return 'hover';
  return 'normal';
}

/**
 * Damps `target` toward a value and calls `apply(value)` every rendered frame, all from ONE useFrame, so
 * everything that depends on the value moves in the same frame (no one-frame lag between parts).
 * `from` is the value on mount: one short intro motion, skipped under reduced motion.
 */
export function useDriver(target, apply, { lambda = 6, from = target } = {}) {
  const reduced = useReducedMotion();
  const value = useRef(reduced ? target : from);
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, delta) => {
    const next = reduced ? target : THREE.MathUtils.damp(value.current, target, lambda, Math.min(delta, 0.1));
    value.current = Math.abs(next - target) < 1e-4 ? target : next;
    apply(value.current);
    if (value.current !== target) invalidate();
  });
  useEffect(() => invalidate(), [target, invalidate]);
  return value;
}

/** A CanvasTexture drawn by `draw(ctx, w, h)`, disposed on unmount. */
export function useCanvasTexture(width, height, draw) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [width, height, draw]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/**
 * Keeps the camera framing a stack as it grows: moves the orbit target and the camera up together by
 * `lift` (a pan, so the learner's chosen angle is kept). Call apply(lift) from the scene's driver.
 */
export function useLift() {
  const get = useThree((s) => s.get);
  const lift = useRef(0);
  const apply = (next) => {
    const d = next - lift.current;
    if (Math.abs(d) < 1e-6) return;
    lift.current = next;
    const { camera, controls } = get();
    camera.position.y += d;
    if (controls) {
      controls.target.y += d;
      controls.update();
    }
  };
  return [lift, apply];
}


/** True on narrow screens (phones), to pick a farther camera and hide crowded labels. */
export function useNarrow() {
  const q = '(max-width: 640px)';
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}
