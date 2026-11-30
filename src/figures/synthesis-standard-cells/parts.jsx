import { ui } from '../kit/theme.js';
import { act } from './helpers.js';

// Small drawing parts shared by this chapter's figures.

/** Focus and hover styles for clickable SVG groups (render once inside each svg). */
export function ClickStyle() {
  return (
    <style>{`
      .ssc-click { cursor: pointer; outline: none; }
      .ssc-click .ssc-focus { opacity: 0; }
      .ssc-click:focus-visible .ssc-focus { opacity: 1; }
      .ssc-click:hover .ssc-hover { opacity: 0.16; }
    `}</style>
  );
}

/** A rounded pill drawn in the SVG that the learner clicks (x, y is the top-left corner). */
export function Pill({ x, y, w, h = 28, label, on = false, onClick, ariaLabel, fontSize = 12.5 }) {
  return (
    <g className="ssc-click" role="button" tabIndex={0} aria-pressed={on} aria-label={ariaLabel ?? label} {...act(onClick)}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth="1.5" />
      <rect className="ssc-hover" x={x} y={y} width={w} height={h} rx={h / 2} fill={ui.ink} opacity="0" />
      <rect className="ssc-focus" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={h / 2 + 3} fill="none" stroke={ui.ink} strokeWidth="2" />
      <text x={x + w / 2} y={y + h / 2 + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="800" fill={on ? '#fff' : ui.ink}>
        {label}
      </text>
    </g>
  );
}
