import { useId } from 'react';
import { signal, ui } from '../kit/theme.js';

// A digital trace from segments [{ t0, t1, v }] where v is 0, 1, 'X' (unknown) or 'M' (metastable).
// `x` maps time to px; the trace spans y (high) to y + h (low).

export function Trace({ segs, x, y, h = 16, width = 2.2 }) {
  const id = `h${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  let prev = null;
  const parts = [];
  segs.forEach((s, i) => {
    const x0 = x(s.t0);
    const x1 = x(s.t1);
    if (s.v === 'X' || s.v === 'M') {
      const c = s.v === 'M' ? signal.unknown : signal.highZ;
      parts.push(<rect key={`b${i}`} x={x0} y={y} width={Math.max(x1 - x0, 0)} height={h} fill={`url(#${id}${s.v})`} stroke={c} strokeWidth="1" />);
      prev = null;
      return;
    }
    const yy = s.v ? y : y + h;
    if (prev !== null && prev !== s.v) parts.push(<line key={`e${i}`} x1={x0} y1={y} x2={x0} y2={y + h} stroke={s.v ? signal.high : signal.low} strokeWidth={width} />);
    parts.push(<line key={`l${i}`} x1={x0} y1={yy} x2={x1} y2={yy} stroke={s.v ? signal.high : signal.low} strokeWidth={width} strokeLinecap="round" />);
    prev = s.v;
  });
  return (
    <g>
      <defs>
        {['X', 'M'].map((k) => (
          <pattern key={k} id={`${id}${k}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill={k === 'M' ? signal.unknown : signal.highZ} opacity="0.14" />
            <line x1="0" y1="0" x2="0" y2="6" stroke={k === 'M' ? signal.unknown : signal.highZ} strokeWidth="2" opacity="0.6" />
          </pattern>
        ))}
      </defs>
      {parts}
    </g>
  );
}

export function RowLabel({ x, y, children, color = ui.ink }) {
  return (
    <text x={x} y={y} fontSize="11" fontWeight="800" fill={color} style={{ fontFamily: 'var(--mono, ui-monospace, Menlo, monospace)' }}>
      {children}
    </text>
  );
}
