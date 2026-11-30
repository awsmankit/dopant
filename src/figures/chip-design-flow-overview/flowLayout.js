import { useEffect, useRef, useState } from 'react';
import { ui } from '../kit/theme.js';
import { FLOW, GROUPS } from './flowModel.js';

// Layout helpers shared by this chapter's figures (kept out of the .jsx files so fast refresh works).

export const COL = { W: 340, BX: 24, BW: 196, RH: 23, GH: 21, TOP: 4 };

export function flowLayout() {
  let y = COL.TOP;
  const pos = {};
  const headers = [];
  for (const g of GROUPS) {
    headers.push({ id: g.id, name: g.name, y });
    y += COL.GH;
    for (const s of FLOW.filter((x) => x.group === g.id)) {
      pos[s.id] = y;
      y += COL.RH;
    }
    y += 5;
  }
  return { pos, headers, H: y + COL.TOP };
}

export const TONES = {
  normal: { fill: ui.paper, stroke: '#c9a77a', text: ui.ink },
  active: { fill: ui.accent, stroke: ui.accent, text: '#fff' },
  redo: { fill: '#f7cfae', stroke: ui.accent, text: ui.ink },
  seen: { fill: '#f6d3d6', stroke: ui.bad, text: ui.ink },
  fix: { fill: '#d6ecdc', stroke: ui.ok, text: ui.ink },
  dim: { fill: ui.paper, stroke: '#dcc39b', text: '#9c8269' },
};

/** Keyboard and pointer props that make an SVG group act as a button. */
export function pressable(onPress, label, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': pressed,
    style: { cursor: 'pointer' },
    onClick: onPress,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPress();
      }
    },
  };
}

/** Width of a wrapper element, so a figure can switch to a phone layout. */
export function useWidth(initial = 800) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

