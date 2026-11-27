import { decadeTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';

// Shared SVG axes for the AI figures' log-log and log-linear plots: grid, decade labels, axis titles.
// `x` and `y` are kit scales (log10 or linear) with .domain and .range.

const decadeLabel = (v) => (v >= 1000 ? `${v / 1000}k` : String(v));

export function LogTicksX({ x, y0, y1, label, format = decadeLabel, ticks, fs = 12 }) {
  const [d0, d1] = x.domain;
  const t = ticks ?? decadeTicks(d0, d1);
  return (
    <g>
      {t.map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={y0} y2={y1} stroke={ui.grid} />
          <text x={x(v)} y={y1 + fs + 5} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
            {format(v)}
          </text>
        </g>
      ))}
      {label && (
        <text x={(x.range[0] + x.range[1]) / 2} y={y1 + 2.6 * fs + 7} textAnchor="middle" fontSize={fs + 0.5} fontWeight="600" fill={ui.ink2}>
          {label}
        </text>
      )}
    </g>
  );
}

export function LogTicksY({ y, x0, x1, label, format = decadeLabel, ticks, fs = 12, titleGap }) {
  const [d0, d1] = y.domain;
  const t = ticks ?? decadeTicks(d0, d1);
  return (
    <g>
      {t.map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={ui.grid} />
          <text x={x0 - 8} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>
            {format(v)}
          </text>
        </g>
      ))}
      {label && (
        <text transform={`translate(${x0 - (titleGap ?? 3.4 * fs + 5)} ${(y.range[0] + y.range[1]) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs + 0.5} fontWeight="600" fill={ui.ink2}>
          {label}
        </text>
      )}
    </g>
  );
}

/** Text with a paper-coloured halo so it stays legible over lines. */
export function HaloText({ children, ...props }) {
  return (
    <>
      <text {...props} stroke={ui.paper} strokeWidth="4" strokeLinejoin="round" aria-hidden="true">
        {children}
      </text>
      <text {...props}>{children}</text>
    </>
  );
}
