import { useRef } from 'react';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';

// A small draggable gauge drawn in SVG, for a quantity that has no natural place in the drawing (a
// defect density, a probability). The knob is a kit DragHandle, so it is a keyboard slider too.
export default function ValueTrack({
  label,
  value,
  min,
  max,
  onChange,
  format = (v) => String(v),
  ticks = [],
  tickFormat = format,
  step,
  bigStep,
  width = 260,
  ariaLabel,
}) {
  const svgRef = useRef(null);
  const H = 62;
  const pad = 14;
  const x = linear([min, max], [pad, width - pad]);
  const clamp = (v) => Math.min(max, Math.max(min, v));
  const snap = (v) => (step ? Math.round(v / step) * step : v);
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${width} ${H}`} style={{ maxWidth: width * 1.25, touchAction: 'none' }} role="group" aria-label={ariaLabel ?? label}>
      <text x={pad - 4} y={14} fontSize="13" fontWeight="700" fill={ui.ink}>{label}</text>
      <text x={width - pad + 4} y={14} fontSize="13" fontWeight="700" textAnchor="end" fill={ui.accent} className="fk-num">{format(value)}</text>
      <line x1={pad} x2={width - pad} y1={34} y2={34} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
      <line x1={pad} x2={x(value)} y1={34} y2={34} stroke={ui.accentSoft} strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={40} y2={45} stroke={ui.ink2} />
          <text x={x(t)} y={58} fontSize="11" textAnchor="middle" fill={ui.ink2}>{tickFormat(t)}</text>
        </g>
      ))}
      <DragHandle
        svgRef={svgRef}
        x={x(value)}
        y={34}
        axis="x"
        hitRadius={18}
        label={ariaLabel ?? label}
        valueText={format(value)}
        onDrag={(p) => onChange(clamp(snap(x.invert(p.x))))}
        onStep={(dir, big) => onChange(clamp(snap(value + dir * (big ? bigStep ?? (max - min) / 5 : step ?? (max - min) / 50))))}
      />
    </svg>
  );
}
