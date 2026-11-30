import { ui } from '../kit/theme.js';
import { COMB_FILL, CTRL, HOT, IDLE, act } from './dpTheme.js';

// Small drawing pieces shared by the datapath-alu figures.

/** Focus and hover styles for clickable SVG parts. */
export function DpStyle() {
  return (
    <style>{`
      .dp-click { cursor: pointer; outline: none; }
      .dp-click .dp-focus { opacity: 0; }
      .dp-click:focus-visible .dp-focus { opacity: 1; }
      .dp-click:hover .dp-hover { opacity: 0.16; }
    `}</style>
  );
}

/** Arrowhead markers, prefixed so several figures can share a page. */
export function Arrows({ prefix }) {
  const m = (id, color) => (
    <marker id={`${prefix}-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" fill={color} />
    </marker>
  );
  return (
    <defs>
      {m('ink', ui.ink)}
      {m('hot', HOT)}
      {m('idle', IDLE)}
      {m('ctrl', CTRL)}
      {m('bad', ui.bad)}
    </defs>
  );
}

/** A clickable rounded pill drawn inside the SVG (x, y = top-left). */
export function Pill({ x, y, w, h = 28, label, onClick, ariaLabel, primary = false, active = false, fontSize = 12.5, pressed }) {
  const fill = primary || active ? ui.accent : '#fffaf0';
  const ink = primary || active ? '#fff' : ui.ink;
  return (
    <g className="dp-click" role="button" tabIndex={0} aria-label={ariaLabel ?? label} aria-pressed={pressed} {...act(onClick)}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} stroke={primary || active ? ui.accent : ui.ink2} strokeWidth="1.5" />
      <rect className="dp-hover" x={x} y={y} width={w} height={h} rx={h / 2} fill={ui.ink} opacity="0" />
      <rect className="dp-focus" x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={h / 2 + 4} fill="none" stroke={ui.ink} strokeWidth="2" />
      <text x={x + w / 2} y={y + h / 2 + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="800" fill={ink}>
        {label}
      </text>
    </g>
  );
}

/** The small clock-edge triangle drawn on a state element's edge. */
export function ClockMark({ x, y, dir = 'up' }) {
  const d = dir === 'up' ? `M${x - 8},${y} L${x},${y - 9} L${x + 8},${y}` : `M${x},${y - 8} L${x + 9},${y} L${x},${y + 8}`;
  return <path d={d} fill="none" stroke={ui.ink} strokeWidth="1.5" />;
}

/** A multiplexer drawn as a trapezoid, inputs on the long left side, output on the right. */
export function Mux({ x, y, w = 26, h, inputs, sel, hot = true, label }) {
  const step = h / (inputs.length + 1);
  return (
    <g>
      <path d={`M${x},${y} L${x + w},${y + 9} L${x + w},${y + h - 9} L${x},${y + h} Z`} fill={COMB_FILL} stroke={hot ? ui.ink : IDLE} strokeWidth="1.6" />
      {inputs.map((t, i) => (
        <text key={t} x={x + 4} y={y + step * (i + 1) + 3.5} fontSize="10" fontWeight={i === sel ? 800 : 400} fill={i === sel ? HOT : ui.ink2}>
          {t}
        </text>
      ))}
      {label && (
        <text x={x + w / 2} y={y - 4} textAnchor="middle" fontSize="10" fill={CTRL} fontWeight="700">
          {label}
        </text>
      )}
    </g>
  );
}

/** A value label on a wire: text with a cream halo so it stays readable over lines. */
export function WireLabel({ x, y, text, hot = true, anchor = 'middle', size = 11 }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight="800" fill={hot ? ui.ink : ui.ink2} stroke="#fbeed6" strokeWidth="3.5" paintOrder="stroke" className="fk-num">
      {text}
    </text>
  );
}

/** Lets a wide drawing scroll sideways on phones instead of shrinking its text. */
export function ScrollOnPhone({ narrow, min, children }) {
  if (!narrow) return children;
  return (
    <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <div style={{ minWidth: min }}>{children}</div>
    </div>
  );
}
