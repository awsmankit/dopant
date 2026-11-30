import { useEffect, useRef, useState } from 'react';
import { ui } from '../kit/theme.js';

// Formats, colours and the width hook shared by the timing-closure figures.

/** Width of a wrapper element, so a figure can switch to a phone layout. */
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

const trim = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
export const ps = (v) => `${trim(v)} ps`;
export const signedPs = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${trim(Math.abs(v))} ps`;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const snap = (v, step = 10) => Math.round(v / step) * step;

export const COLORS = {
  clock: '#9b8669',
  tcq: ui.blue,
  logic: '#d9c39b',
  wire: '#c8ad80',
  setup: '#f3b98f',
  margin: '#cdb9a5',
  credit: '#9cc7b3',
};
