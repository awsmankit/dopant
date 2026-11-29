import { useRef } from 'react';
import { ui } from '../kit/theme.js';

// A scope front-panel knob drawn in SVG. Click its − or + buttons, drag the knob up or down, or focus
// it and use the arrow keys. `options` is the list of settings; `index` the current one.
export default function Knob({ x, y, label, options, index, onChange, format, fs = 12, r = 24 }) {
  const drag = useRef(null);
  const set = (i) => onChange(Math.min(options.length - 1, Math.max(0, i)));
  const angle = -135 + (270 * index) / Math.max(1, options.length - 1);
  const rad = ((angle - 90) * Math.PI) / 180;
  const btn = (dx, dir, sym) => (
    <g
      transform={`translate(${dx} 0)`}
      onClick={() => set(index + dir)}
      style={{ cursor: 'pointer' }}
      aria-hidden="true"
      opacity={(dir < 0 ? index === 0 : index === options.length - 1) ? 0.35 : 1}
    >
      <circle r="14" fill="#fffaf0" stroke={ui.accent} strokeWidth="1.6" />
      <text y="5" textAnchor="middle" fontSize="16" fontWeight="800" fill={ui.accent}>{sym}</text>
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <text y={-r - 12} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.ink2} letterSpacing="0.06em">{label}</text>
      {btn(-r - 22, -1, '−')}
      {btn(r + 22, 1, '+')}
      <g
        tabIndex={0}
        role="spinbutton"
        aria-label={label}
        aria-valuetext={format(options[index])}
        aria-valuenow={index}
        aria-valuemin={0}
        aria-valuemax={options.length - 1}
        className="fk-drag"
        style={{ cursor: 'ns-resize', touchAction: 'none' }}
        onKeyDown={(e) => {
          const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
          if (d) {
            e.preventDefault();
            set(index + d);
          }
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          drag.current = { y: e.clientY, i: index };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          set(drag.current.i + Math.round((drag.current.y - e.clientY) / 24));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <circle r={r + 6} fill="transparent" />
        <circle r={r} fill="#3a2a1e" stroke={ui.ink} strokeWidth="1.5" />
        <circle r={r - 6} fill="#4d3a2b" />
        <line x1="0" y1="0" x2={(r - 4) * Math.cos(rad)} y2={(r - 4) * Math.sin(rad)} stroke={ui.accentSoft} strokeWidth="3.5" strokeLinecap="round" />
        <circle r={r + 4} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
      </g>
      <text y={r + 20} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{format(options[index])}</text>
    </g>
  );
}
