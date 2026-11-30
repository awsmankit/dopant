import { useEffect, useRef, useState } from 'react';

/**
 * Tracks the width of a wrapper element, so a figure can switch to a compact drawing on phones.
 * Returns [ref, narrow]: attach ref to a wrapper div; narrow is true below `limit` CSS pixels.
 */
export function useNarrow(limit = 560) {
  const ref = useRef(null);
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < limit);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < limit));
    ro.observe(el);
    return () => ro.disconnect();
  }, [limit]);
  return [ref, narrow];
}
