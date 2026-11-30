import { useEffect, useState } from 'react';

// Layout helpers shared by this chapter's figures.

export const MONO = 'var(--mono, ui-monospace, monospace)';

/** Width of the figure's container, so the viewer can switch to a phone layout. */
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

/** Layout of the viewer for a given width. */
export function viewLayout({ narrow, rows, t0, t1, legend = true, top = 30 }) {
  const W = narrow ? 360 : 760;
  const nameW = narrow ? 104 : 170;
  const rowH = narrow ? 30 : 32;
  const right = narrow ? 10 : 16;
  const axisY = top;
  const rowsTop = axisY + 10;
  const height = rowsTop + rows * rowH + (legend ? 40 : 10);
  const x = (t) => nameW + ((t - t0) / (t1 - t0)) * (W - nameW - right);
  x.invert = (px) => t0 + ((px - nameW) / (W - nameW - right)) * (t1 - t0);
  return { W, H: height, nameW, rowH, axisY, rowsTop, x, t0, t1, right, fs: narrow ? 11 : 12 };
}

