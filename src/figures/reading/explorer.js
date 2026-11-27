// State for an "explorable document": a drawing whose parts explain themselves when hovered, focused
// or clicked. Hover (or keyboard focus) previews a part; a click pins it. The figure decides what else
// lights up with the active part (`related`), for example every wire and pin on a net.
import { createContext, useCallback, useEffect, useRef, useState } from 'react';

export const ExplorerContext = createContext(null);

/**
 * useExplorer({ initial, related, track })
 *   initial  id selected at first (or null for the intro text)
 *   related  (activeId) => array of ids that light up with it (the id itself is always lit)
 *   track    ids the learner is invited to visit; `visited` counts how many have been seen
 */
export function useExplorer({ initial = null, related, track } = {}) {
  const [hover, setHoverRaw] = useState(null);
  const [selected, setSelected] = useState(initial);
  const [visited, setVisited] = useState(() => new Set(initial ? [initial] : []));
  const active = hover ?? selected;

  const visit = useCallback((id) => {
    if (id) setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  }, []);
  const setHover = useCallback(
    (id) => {
      setHoverRaw(id);
      visit(id);
    },
    [visit],
  );
  const select = useCallback(
    (id) => {
      setSelected(id);
      visit(id);
    },
    [visit],
  );
  const toggle = useCallback((id) => setSelected((s) => (s === id ? null : id)), []);

  const lit = active ? new Set([active, ...(related?.(active) ?? [])]) : new Set();
  const trackedVisited = track ? track.filter((id) => visited.has(id)).length : visited.size;

  return { hover, setHover, selected, select, toggle, active, lit, visited, visitedCount: trackedVisited, trackCount: track?.length };
}

/** Width of a DOM element, kept up to date (for choosing a layout at phone widths). */
export function useWidth(initial = 800) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}
