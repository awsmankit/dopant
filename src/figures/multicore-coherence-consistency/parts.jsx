import { ui } from '../kit/theme.js';

// Small drawing pieces shared by this chapter's figures.

const onKey = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};

/** A clickable, focusable button drawn inside an SVG. */
export function SvgButton({ x, y, w, h, label, onClick, ariaLabel, tone = ui.accent, text = '#fff', fontSize = 13, pressed, stroke = ui.ink, dashed }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={ariaLabel ?? label}
      aria-pressed={pressed}
      onClick={onClick}
      onKeyDown={onKey(onClick)}
      style={{ cursor: 'pointer' }}
      className="fk-drag"
    >
      <rect x={x} y={y} width={w} height={h} rx="7" fill={tone} stroke={stroke} strokeWidth="1.2" strokeDasharray={dashed ? '5 4' : undefined} />
      <text x={x + w / 2} y={y + h / 2 + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="800" fill={text}>
        {label}
      </text>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="9" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
    </g>
  );
}

/** Arrowhead markers, one per colour, with ids prefixed by `prefix`. */
export function Arrowheads({ prefix, colors }) {
  return (
    <defs>
      {Object.entries(colors).map(([k, c]) => (
        <marker key={k} id={`${prefix}-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill={c} />
        </marker>
      ))}
    </defs>
  );
}
