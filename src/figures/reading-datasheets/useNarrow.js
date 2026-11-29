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
