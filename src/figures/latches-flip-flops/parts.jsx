import { ui } from '../kit/theme.js';

// Small drawing pieces shared by this chapter's figures.

/** Q with an overbar, for SVG text (the combining overline character renders unevenly). */
export function QBar({ children = 'Q' }) {
  return <tspan style={{ textDecoration: 'overline' }}>{children}</tspan>;
}

/**
 * A D flip-flop block: D on the left (or top), Q on the right (or bottom), and the clock pin drawn with
 * the edge-triggered wedge on the left edge near the bottom.
 */
export function FlopBox({ x, y, w = 64, h = 58, label, fs = 1, stroke = ui.ink, fill = '#fffaf0', dPin = 'left', qPin = 'right' }) {
  const cy = y + h - 14;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={fill} stroke={stroke} strokeWidth="1.8" />
      <path d={`M${x},${cy - 7} L${x + 10},${cy} L${x},${cy + 7}`} fill="none" stroke={stroke} strokeWidth="1.6" />
      <text x={dPin === 'left' ? x + 6 : x + w / 2} y={dPin === 'left' ? y + 20 : y + 15} textAnchor={dPin === 'left' ? 'start' : 'middle'} fontSize={11 * fs} fontWeight="700" fill={ui.ink2}>
        D
      </text>
      <text x={qPin === 'right' ? x + w - 6 : x + w / 2} y={qPin === 'right' ? y + 20 : y + h - 6} textAnchor={qPin === 'right' ? 'end' : 'middle'} fontSize={11 * fs} fontWeight="700" fill={ui.ink2}>
        Q
      </text>
      {label && (
        <text x={x + w / 2 + 4} y={y + h / 2 + 4} textAnchor="middle" fontSize={12 * fs} fontWeight="800" fill={ui.ink}>
          {label}
        </text>
      )}
    </g>
  );
}
