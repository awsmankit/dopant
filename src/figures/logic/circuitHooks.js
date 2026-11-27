import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../kit/hooks.js';

/**
 * Integer playhead for "watch it ripple" animations. Each time `key` changes, time restarts at 0 and
 * advances one unit every `msPerUnit` until `end`. The first key (on mount) shows the end state without
 * animating. Under reduced motion it jumps straight to `end`. Returns [t, setT, playing].
 */
export function usePlayhead(end, key, msPerUnit = 380) {
  const reduced = useReducedMotion();
  const [firstKey] = useState(key);
  const [state, setState] = useState({ key, t: end, auto: false });
  const timer = useRef(null);
  const fresh = state.key !== key;
  const animate = !reduced && key !== firstKey;
  const t = fresh ? (animate ? 0 : end) : state.t;

  useEffect(() => {
    if (!animate) return undefined;
    let cur = 0;
    timer.current = setInterval(() => {
      cur += 1;
      setState({ key, t: Math.min(cur, end), auto: cur < end });
      if (cur >= end) clearInterval(timer.current);
    }, msPerUnit);
    return () => clearInterval(timer.current);
  }, [key, end, msPerUnit, animate]);

  const setT = (v) => {
    clearInterval(timer.current);
    setState({ key, t: v, auto: false });
  };
  const playing = (fresh && animate && end > 0) || state.auto;
  return [Math.min(t, end), setT, playing];
}

/**
 * [ref, width]: CSS width of the element the ref is attached to, so a figure can switch to a
 * touch-friendly layout on narrow screens.
 */
export function useWidth(initial = 800) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
