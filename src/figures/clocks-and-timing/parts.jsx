import { ui } from '../kit/theme.js';

// Small drawing pieces shared by the "Clocks and timing" figures.

/** A vertical grab bar used as the look of a DragHandle on the end of a delay bar. */
export function BarHandle({ h = 26 }) {
  return (
    <>
      <rect x={-6} y={-h / 2 - 4} width={12} height={h + 8} rx={5} fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
      <rect x={-3} y={-h / 2} width={6} height={h} rx={3} fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
    </>
  );
}

/** A bracket between two x positions with a label underneath, green when ok and red when not. */
export function Bracket({ x1, x2, y, ok, label, size = 11.5, anchorX }) {
  const c = ok ? ui.ok : ui.bad;
  const a = Math.min(x1, x2);
  const b = Math.max(x1, x2);
  return (
    <g>
      <path d={`M${a},${y - 5} V${y} H${b} V${y - 5}`} fill="none" stroke={c} strokeWidth="2" />
      <text x={anchorX ?? (a + b) / 2} y={y + 14} textAnchor="middle" fontSize={size} fontWeight="800" fill={c} stroke="#fbeed6" strokeWidth="3" paintOrder="stroke">
        {label}
      </text>
    </g>
  );
}

/** A flip-flop box with a clock triangle. */
export function Flop({ x, y, w = 46, h = 50, label, sub, fs = 12 }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
      <text x={x + w / 2} y={y + h / 2 + (sub ? -1 : 4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{label}</text>
      {sub && <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>{sub}</text>}
      <path d={`M${x},${y + h - 14} l8,6 l-8,6`} fill="none" stroke={ui.ink2} strokeWidth="1.3" />
    </g>
  );
}

/** Time-axis tick labels and faint grid lines. */
export function TimeAxis({ x, t0, t1, step, y, y2, label, labelX }) {
  const ticks = [];
  for (let t = t0; t <= t1 + 1e-9; t += step) ticks.push(Number(t.toFixed(2)));
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y + 5} y2={y2} stroke={ui.grid} />
          <text x={x(t)} y={y} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{String(t)}</text>
        </g>
      ))}
      {label && <text x={labelX} y={y - 14} textAnchor="end" fontSize="10" fill={ui.ink2}>{label}</text>}
    </g>
  );
}
