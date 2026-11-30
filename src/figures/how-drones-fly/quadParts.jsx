// Shared drawing pieces for the drone figures: the quad seen from above, props with spin arrows, and
// a keyboard-friendly clickable group. Screen y points down; the nose is at the top of the drawing.
import { ui } from '../kit/theme.js';
import { Arrowhead } from '../electronics/schematic.jsx';
import { spinColor, onKey } from './quadGeom.js';


const rad = (deg) => (deg * Math.PI) / 180;

/**
 * A curved arrow around (cx, cy). spin +1 = anticlockwise on screen (seen from above), -1 = clockwise.
 * start is in degrees, 0 = to the right, increasing clockwise on screen.
 */
export function SpinArrow({ cx, cy, r, spin, start = -130, sweep = 100, color, width = 2.6, head = 9 }) {
  const a0 = start;
  const a1 = spin > 0 ? start - sweep : start + sweep;
  const p = (a) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const large = sweep > 180 ? 1 : 0;
  const sweepFlag = spin > 0 ? 0 : 1;
  // tangent direction at the end, in the direction of travel
  const tangent = spin > 0 ? a1 - 90 : a1 + 90;
  return (
    <g>
      <path d={`M ${x0} ${y0} A ${r} ${r} 0 ${large} ${sweepFlag} ${x1} ${y1}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
      <Arrowhead x={x1} y={y1} angle={tangent} size={head} color={color} />
    </g>
  );
}

/** A propeller disc with two blades and a spin arrow. */
export function Prop({ x, y, r = 52, spin, speed = 1, removed = false, highlight = false }) {
  const c = spinColor(spin);
  if (removed) {
    return <circle cx={x} cy={y} r={r} fill="none" stroke={ui.ink2} strokeWidth="1.4" strokeDasharray="4 5" opacity="0.6" />;
  }
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={c} opacity={highlight ? 0.22 : 0.1} stroke={c} strokeWidth={highlight ? 2.4 : 1.2} />
      <g transform={`rotate(${spin > 0 ? -25 : 25} ${x} ${y})`}>
        <ellipse cx={x} cy={y - r * 0.5} rx={6} ry={r * 0.45} fill={c} opacity="0.55" />
        <ellipse cx={x} cy={y + r * 0.5} rx={6} ry={r * 0.45} fill={c} opacity="0.55" />
      </g>
      {speed > 0 && <SpinArrow cx={x} cy={y} r={r + 7} spin={spin} color={c} width={1.6 + 1.6 * Math.min(1.5, speed)} />}
    </g>
  );
}

/** The frame: two arms in an X, a centre plate and a nose marker. */
export function Frame({ cx, cy, d, highlight = false }) {
  const k = d * 0.7071;
  const col = highlight ? ui.accent : '#4a3a2c';
  return (
    <g>
      <line x1={cx - k} y1={cy - k} x2={cx + k} y2={cy + k} stroke={col} strokeWidth="11" strokeLinecap="round" />
      <line x1={cx + k} y1={cy - k} x2={cx - k} y2={cy + k} stroke={col} strokeWidth="11" strokeLinecap="round" />
      <rect x={cx - 44} y={cy - 62} width={88} height={124} rx="14" fill="#5b4a3a" stroke={col} strokeWidth={highlight ? 3 : 1} />
      <path d={`M ${cx - 12} ${cy - 70} L ${cx} ${cy - 84} L ${cx + 12} ${cy - 70} Z`} fill={ui.accent} />
    </g>
  );
}

/** A brushless motor seen from above. */
export function Motor({ x, y, highlight = false }) {
  return (
    <g>
      <circle cx={x} cy={y} r="15" fill="#3a3a3e" stroke={highlight ? ui.accent : '#1d1d20'} strokeWidth={highlight ? 3.5 : 1.5} />
      <circle cx={x} cy={y} r="6" fill="#9aa0a8" />
    </g>
  );
}


/** A clickable, focusable group in an SVG. */
export function Hit({ label, pressed, onClick, children, cursor = 'pointer' }) {
  return (
    <g role="button" tabIndex={0} aria-label={label} aria-pressed={pressed} onClick={onClick} onKeyDown={onKey(onClick)} style={{ cursor }}>
      {children}
    </g>
  );
}
