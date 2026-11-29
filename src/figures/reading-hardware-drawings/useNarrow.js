import { useEffect, useRef, useState } from 'react';

/** [ref, narrow]: narrow is true while the element is narrower than `px`, so a figure can re-lay itself out. */
export function useNarrow(px = 520) {
  const ref = useRef(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < px));
    ro.observe(el);
    return () => ro.disconnect();
  }, [px]);
  return [ref, narrow];
}
