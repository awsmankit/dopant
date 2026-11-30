import { ui } from '../kit/theme.js';
import { clamp, signedPs } from './format.js';

// Small drawing pieces and formats shared by the timing-closure figures.

/** A vertical grab bar used as the look of a DragHandle on the end of a bar or on a clock edge. */
export function BarHandle({ h = 26 }) {
  return (
    <>
      <rect x={-7} y={-h / 2 - 4} width={14} height={h + 8} rx={5} fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
      <rect x={-3} y={-h / 2} width={6} height={h} rx={3} fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
    </>
  );
}

/** A labelled bar segment. Hides the label when the segment is too narrow for it. */
export function Seg({ x, y, w, h, fill, label, color = ui.ink, fs = 10.5, stroke }) {
  const show = label && w > label.length * fs * 0.56 + 4;
  return (
    <g>
      <rect x={x} y={y} width={Math.max(0, w)} height={h} fill={fill} stroke={stroke ?? 'none'} strokeWidth={stroke ? 1.5 : 0} />
      {show && (
        <text x={x + w / 2} y={y + h / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="700" fill={color}>
          {label}
        </text>
      )}
    </g>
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

/** A horizontal slack meter: a bar from zero, green to the right (spare time), red to the left (violation). */
export function SlackBar({ x, y, w, h = 16, slack, range = 200, label, fs = 11 }) {
  const mid = x + w / 2;
  const k = (w / 2) / range;
  const len = clamp(slack, -range, range) * k;
  const ok = slack >= 0;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#fffaf0" stroke={ui.grid} />
      <rect x={Math.min(mid, mid + len)} y={y} width={Math.abs(len)} height={h} rx={2} fill={ok ? ui.ok : ui.bad} opacity="0.85" />
      <line x1={mid} x2={mid} y1={y - 3} y2={y + h + 3} stroke={ui.ink} strokeWidth="1.4" />
      <text x={x} y={y - 5} fontSize={fs} fontWeight="700" fill={ui.ink}>{label}</text>
      <text x={x + w} y={y - 5} textAnchor="end" fontSize={fs} fontWeight="800" fill={ok ? ui.ok : ui.bad} className="fk-num">
        {signedPs(slack)} {ok ? 'MET' : 'VIOLATED'}
      </text>
    </g>
  );
}

/** A flip-flop box with a clock triangle. */
export function Flop({ x, y, w = 44, h = 46, label, fs = 12, hot = false }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill="#fffaf0" stroke={hot ? ui.accent : ui.ink} strokeWidth={hot ? 2.4 : 1.8} />
      <text x={x + w / 2} y={y + h / 2 + 2} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{label}</text>
      <path d={`M${x},${y + h - 14} l7,5 l-7,5`} fill="none" stroke={ui.ink2} strokeWidth="1.3" />
    </g>
  );
}
