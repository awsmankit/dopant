import { useEffect, useRef, useState } from 'react';

// True when the element is narrower than `limit` CSS pixels, so a figure can switch to a narrower
// viewBox (and keep its text readable on a phone) instead of shrinking a wide drawing.
export function useNarrow(limit = 520) {
  const ref = useRef(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < limit));
    ro.observe(el);
    return () => ro.disconnect();
  }, [limit]);
  return [ref, narrow];
}

/** True when the window is at least `min` CSS pixels wide (used to widen a figure only on large screens). */
export function useWideScreen(min = 1024) {
  const query = `(min-width: ${min}px)`;
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return wide;
}
