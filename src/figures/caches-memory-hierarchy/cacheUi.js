import { useEffect, useRef, useState } from 'react';
import { ui } from '../kit/theme.js';

// Shared look for the cache figures: the address-field colours, the miss-kind colours, and a hook that
// reports the figure's width so each drawing can switch to a narrow layout on phones.

export const FIELD = {
  tag: { color: ui.blue, fill: '#dbe5f7', name: 'tag' },
  index: { color: ui.accent, fill: '#f9dcc4', name: 'index' },
  offset: { color: ui.ok, fill: '#d6eadb', name: 'offset' },
};

export const KIND = {
  hit: { label: 'hit', color: ui.ok, fill: '#d6eadb', letter: 'H' },
  compulsory: { label: 'compulsory miss', color: ui.blue, fill: '#dbe5f7', letter: 'C' },
  conflict: { label: 'conflict miss', color: ui.bad, fill: '#f6d5d0', letter: 'X' },
  capacity: { label: 'capacity miss', color: '#8e1f6b', fill: '#efd6e6', letter: 'P' },
};

/** Width in CSS pixels of the element the returned ref is attached to. */
export function useWidth(initial = 800) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
    setW(ref.current.getBoundingClientRect().width || initial);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [initial]);
  return [ref, w];
}

/** Keyboard handler for an SVG element that acts as a button. */
export const pressKeys = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};
