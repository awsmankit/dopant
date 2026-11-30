import { useEffect, useState } from 'react';
import { series } from '../kit/theme.js';

// Shared helpers for the RISC-V figures: field colours, a container-width hook for phone layouts,
// props that make an SVG group behave as a keyboard-accessible button, and number formatting.

export const MONO = 'var(--mono)';

/** One colour per kind of field, the same in every figure of the chapter. */
export const FIELD_COLOR = {
  opcode: '#6a4a33',
  rd: series[1], // orange
  rs1: series[2], // blue
  rs2: series[3], // green
  funct: series[4], // purple
  imm: series[5], // gold
};
/** Light fills for the same kinds. */
export const FIELD_FILL = {
  opcode: '#eadcc8',
  rd: '#f9d9c0',
  rs1: '#d6e0f3',
  rs2: '#d3e7d9',
  funct: '#ecd5e4',
  imm: '#f3e6b3',
};

export const FIELD_LABEL = { opcode: 'opcode', rd: 'rd (destination)', rs1: 'rs1 (source 1)', rs2: 'rs2 (source 2)', funct: 'funct3 / funct7', imm: 'immediate' };

/** Width of the figure's container in CSS pixels. */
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

/** Props for an SVG <g> that acts as a button (click, Enter, Space). Put a <rect> first inside it. */
export function buttonProps(onActivate, label, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': pressed,
    style: { cursor: 'pointer' },
    onClick: onActivate,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate(e);
      }
    },
  };
}

/** Signed decimal of a 32-bit register value. */
export const dec = (v) => String(v | 0).replace('-', '−');
export const minus = (s) => String(s).replace(/-/g, '−');
