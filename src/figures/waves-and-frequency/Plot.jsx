import { useId } from 'react';
import { ui } from '../kit/theme.js';

// A plain voltage-against-time graph for beginners: a white plot area, light grid, labelled axes.
//
//   const P = plotLayout (from plotModel.js)({ x, y, w, h, t: [0, 0.04], v: [-6, 6] });
//   <Axes P={P} tTicks={[...]} vTicks={[...]} fmtT={...} fmtV={...} tLabel="time" vLabel="volts" />
//   <Curve P={P} points={[[t, v], ...]} />

export function Axes({ P, tTicks = [], vTicks = [], fmtT = String, fmtV = String, tLabel, vLabel, fs = 13, zero = true, children }) {
  const clip = useId().replace(/:/g, '');
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={P.x} y={P.y - 4} width={P.w} height={P.h + 8} />
        </clipPath>
      </defs>
      <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="#fffaf0" stroke={ui.ink2} strokeWidth="1" />
      {tTicks.map((t) => (
        <g key={`t${t}`}>
          <line x1={P.sx(t)} x2={P.sx(t)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} />
          <text x={P.sx(t)} y={P.y + P.h + fs + 3} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{fmtT(t)}</text>
        </g>
      ))}
      {vTicks.map((v) => (
        <g key={`v${v}`}>
          <line x1={P.x} x2={P.x + P.w} y1={P.sy(v)} y2={P.sy(v)} stroke={ui.grid} />
          <text x={P.x - 6} y={P.sy(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{fmtV(v)}</text>
        </g>
      ))}
      {zero && P.v[0] < 0 && P.v[1] > 0 && <line x1={P.x} x2={P.x + P.w} y1={P.sy(0)} y2={P.sy(0)} stroke={ui.ink2} strokeWidth="1.2" />}
      {tLabel && (
        <text x={P.x + P.w} y={P.y + P.h + 2 * fs + 8} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{tLabel}</text>
      )}
      {vLabel && (
        <text x={P.x} y={P.y - 8} fontSize={fs - 1} fill={ui.ink2}>{vLabel}</text>
      )}
      <g clipPath={`url(#${clip})`}>{children}</g>
    </g>
  );
}

export function Curve({ P, points, color = ui.ink, width = 2.4, dash, opacity = 1 }) {
  const d = points.map(([t, v], i) => `${i ? 'L' : 'M'}${P.sx(t).toFixed(1)},${P.sy(v).toFixed(1)}`).join('');
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash} opacity={opacity} strokeLinejoin="round" strokeLinecap="round" />;
}

/** A dimension line with end ticks. Horizontal when y1 === y2, vertical when x1 === x2. */
export function Dim({ x1, y1, x2, y2, color = ui.ink, tick = 5 }) {
  const horiz = y1 === y2;
  return (
    <g aria-hidden="true" stroke={color} strokeWidth="1.3">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      {horiz ? (
        <>
          <line x1={x1} x2={x1} y1={y1 - tick} y2={y1 + tick} />
          <line x1={x2} x2={x2} y1={y2 - tick} y2={y2 + tick} />
        </>
      ) : (
        <>
          <line x1={x1 - tick} x2={x1 + tick} y1={y1} y2={y1} />
          <line x1={x2 - tick} x2={x2 + tick} y1={y2} y2={y2} />
        </>
      )}
    </g>
  );
}

/** Text with a paper-coloured outline so it stays readable over grid lines and curves. */
export function Txt({ x, y, children, fs = 13, color = ui.ink, anchor = 'start', weight = 600 }) {
  return (
    <text x={x} y={y} fontSize={fs} fill={color} textAnchor={anchor} fontWeight={weight} stroke="#fffaf0" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
      {children}
    </text>
  );
}
