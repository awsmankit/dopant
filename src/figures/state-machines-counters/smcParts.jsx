import { ui } from '../kit/theme.js';
import { act } from './smcAct.js';

// Small drawing parts shared by this chapter's figures. The circuit pieces (wires, value tags, the
// focus-ring style) come from ../logic/circuitKit.jsx so these figures match the other logic figures.

/** A rounded, clickable pill drawn inside the SVG (x, y is its top-left corner). */
export function Pill({ x, y, w, h = 30, label, onClick, ariaLabel, primary = false, clock = false, disabled = false, fontSize = 13 }) {
  const fill = disabled ? '#efe2c8' : primary ? ui.accent : '#fffaf0';
  const ink = disabled ? ui.ink2 : primary ? '#fff' : ui.ink;
  const tx = clock ? x + 40 : x + w / 2;
  return (
    <g
      className="lg-click"
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel ?? label}
      aria-disabled={disabled || undefined}
      {...(disabled ? {} : act(onClick))}
      style={{ cursor: disabled ? 'default' : 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} stroke={primary ? ui.accent : ui.ink2} strokeWidth="1.5" />
      <rect className="lg-click__hover" x={x} y={y} width={w} height={h} rx={h / 2} fill={ui.ink} opacity="0" />
      <rect className="lg-click__focus" x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={h / 2 + 4} fill="none" stroke={ui.ink} strokeWidth="2" />
      {clock && <path d={`M${x + 12},${y + h * 0.72} h7 v-${h * 0.44} h7 v${h * 0.44} h7`} fill="none" stroke={ink} strokeWidth="2" />}
      <text x={tx} y={y + h / 2 + fontSize * 0.36} textAnchor={clock ? 'start' : 'middle'} fontSize={fontSize} fontWeight="800" fill={ink}>
        {label}
      </text>
    </g>
  );
}

/** Arrowhead markers used by the figures (ids are prefixed so several figures can share a page). */
export function Arrows({ prefix }) {
  const m = (id, color) => (
    <marker id={`${prefix}-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" fill={color} />
    </marker>
  );
  return (
    <defs>
      {m('ink', ui.ink)}
      {m('soft', ui.ink2)}
      {m('hot', ui.accent)}
      {m('bad', ui.bad)}
    </defs>
  );
}
