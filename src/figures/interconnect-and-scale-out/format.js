import { useEffect, useState } from 'react';

// Shared helpers for this chapter's figures: a narrow-screen hook and number formatting.

/** True on narrow screens (phones), so a figure can switch to a taller layout with larger text. */
export function useNarrow(maxWidth = 560) {
  const query = `(max-width: ${maxWidth}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return narrow;
}

/** Bytes as a short, readable string: 67 MB, 3.2 GB. */
export function bytesText(b) {
  if (b >= 1e9) return `${Number((b / 1e9).toPrecision(3))} GB`;
  if (b >= 1e6) return `${Number((b / 1e6).toPrecision(3))} MB`;
  if (b >= 1e3) return `${Number((b / 1e3).toPrecision(3))} kB`;
  return `${b} B`;
}

/** Seconds as µs or ms. */
export function timeText(s) {
  if (s >= 1) return `${Number(s.toPrecision(3))} s`;
  if (s >= 1e-3) return `${Number((s * 1e3).toPrecision(3))} ms`;
  return `${Number((s * 1e6).toPrecision(3))} µs`;
}

export function gbpsText(v) {
  if (v >= 100) return `${Math.round(v)} GB/s`;
  return `${Number(v.toPrecision(3))} GB/s`;
}
