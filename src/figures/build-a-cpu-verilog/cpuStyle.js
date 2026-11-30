import { useEffect, useRef, useState } from 'react';
import { ui } from '../kit/theme.js';

// Layout and colour helpers shared by this chapter's figures.

export const MONO = 'var(--mono, ui-monospace, monospace)';

/** Width in CSS pixels of the element the returned ref is attached to, for a phone layout. */
export function useWidth(initial = 760) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    setW(el.getBoundingClientRect().width || initial);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [initial]);
  return [ref, w];
}

/** Keyboard handler that makes an SVG element act like a button. */
export const pressable = (onPress) => ({
  role: 'button',
  tabIndex: 0,
  style: { cursor: 'pointer' },
  onClick: onPress,
  onKeyDown: (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPress();
    }
  },
});

// One colour per instruction field, used by every figure that draws an instruction word.
export const FIELD_COLOURS = {
  imm: ui.accent,
  rs1: ui.blue,
  rs2: ui.ok,
  rd: '#8e1f6b',
  funct3: '#b38600',
  funct7: '#b38600',
  opcode: ui.ink2,
};
export const fieldColour = (name) => FIELD_COLOURS[name.startsWith('imm') ? 'imm' : name] ?? ui.ink2;

