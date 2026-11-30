// Small drawing pieces shared by this chapter's figures.
import { ui } from '../kit/theme.js';

/** A rounded block with a centred one- or two-line label. */
export function Box({ x, y, w, h, lines, fill = ui.paper, stroke = ui.ink, fs = 13, weight = 600, color = ui.ink, dash, strokeWidth = 1.8 }) {
  const ls = Array.isArray(lines) ? lines : [lines];
  const lh = fs * 1.15;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="7" fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={dash} />
      {ls.map((t, i) => (
        <text key={i} x={x + w / 2} y={y + h / 2 + (i - (ls.length - 1) / 2) * lh + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={weight} fill={color}>
          {t}
        </text>
      ))}
    </g>
  );
}

/** A line with an arrowhead at its end. */
export function Arrow({ pts, color = ui.ink, width = 2, head = 7 }) {
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');
  const [x1, y1] = pts[pts.length - 2];
  const [x2, y2] = pts[pts.length - 1];
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hx = (s, t) => `${x2 - head * Math.cos(a) + t * head * 0.55 * Math.sin(a)},${y2 - head * Math.sin(a) - t * head * 0.55 * Math.cos(a)}`;
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
      <path d={`M${x2},${y2} L${hx(0, 1)} L${hx(0, -1)} Z`} fill={color} />
    </g>
  );
}
