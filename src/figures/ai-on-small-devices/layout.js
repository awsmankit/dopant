import { useRef } from 'react';
import { useContainerWidth } from '../signals/useContainerWidth.js';

/** A ref for the figure's SVG plus whether the figure is narrow (a phone). */
export function useNarrow(breakpoint = 560) {
  const ref = useRef(null);
  const narrow = useContainerWidth(ref) < breakpoint;
  return [ref, narrow];
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
