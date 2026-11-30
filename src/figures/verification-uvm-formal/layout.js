import { useEffect, useState } from 'react';

// Layout helpers shared by this chapter's figures.

export const MONO = 'var(--mono, ui-monospace, monospace)';

/** Width of the element's parent, so a figure can switch to its phone layout. */
export function useWidth(ref, fallback = 720) {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return undefined;
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Enter or Space activates an SVG element that acts as a button. */
export const activate = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};
