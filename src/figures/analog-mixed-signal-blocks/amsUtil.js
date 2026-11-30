// Hooks and helpers shared by this chapter's figures.
import { useEffect, useState } from 'react';

/** Width of the element's parent in CSS px, so a figure can switch to its phone layout. */
export function useParentWidth(ref, fallback = 720) {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((e) => setW(e[0].contentRect.width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Keyboard + pointer props that make an SVG group act as a button. */
export function clickable(onActivate, label, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    ...(pressed === undefined ? {} : { 'aria-pressed': pressed }),
    style: { cursor: 'pointer' },
    onClick: onActivate,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    },
  };
}

export const fmtHz = (f) => {
  if (f >= 1e9) return `${(f / 1e9).toFixed(f % 1e9 === 0 ? 0 : 2)} GHz`;
  if (f >= 1e6) return `${Number((f / 1e6).toPrecision(4))} MHz`;
  if (f >= 1e3) return `${Number((f / 1e3).toPrecision(4))} kHz`;
  return `${f} Hz`;
};
