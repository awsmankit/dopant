import { useEffect, useRef, useState } from 'react';
import { series } from '../kit/theme.js';

// Non-component helpers shared by this chapter's figures.

/** One colour per pipeline stage, used in every figure of the chapter. */
export const STAGE_COLOR = { IF: series[2], ID: series[3], EX: series[1], MEM: series[4], WB: series[5] };

/** Width in CSS pixels of the element the returned ref is attached to (for a narrow-screen layout). */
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

/** Keyboard activation for an SVG element that acts as a button. */
export const pressable = (onPress) => ({
  role: 'button',
  tabIndex: 0,
  className: 'fk-drag',
  style: { cursor: 'pointer' },
  onClick: onPress,
  onKeyDown: (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPress();
    }
  },
});

