import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { FORMAT_BY_ID, positiveValues, quantise, stats, showValue } from './formatsModel.js';
import { LogTicksX, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Every positive value of FP4 E2M1, FP8 E4M3 and INT8 (scale 1) on one log axis. The learner drags a
// probe value; each format rounds it (round to nearest even, via formatsModel) and shows its error.

const X_MIN = 0.01;
const X_MAX = 500;
const LINES = [
  { f: FORMAT_BY_ID.e2m1, label: 'FP4 E2M1', color: series[4], values: positiveValues(FORMAT_BY_ID.e2m1) },
  { f: FORMAT_BY_ID.e4m3, label: 'FP8 E4M3', color: series[2], values: positiveValues(FORMAT_BY_ID.e4m3) },
  { f: FORMAT_BY_ID.int8, label: 'INT8, scale 1', color: series[3], values: Array.from({ length: 127 }, (_, i) => i + 1) },
];
const pctErr = (e) => (e >= 0.995 ? '100%' : e < 0.0005 ? '0%' : `${(e * 100).toPrecision(2)}%`);

export default function RepresentableValuesNumberLine() {
  const [logV, setLogV] = useState(Math.log10(0.3));
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const M = { l: narrow ? 14 : 18, r: 18, t: 46 };
  const rowH = narrow ? 92 : 80;
  const H = M.t + LINES.length * rowH + 50;
  const x = log10([X_MIN, X_MAX], [M.l, W - M.r]);
  const v = 10 ** logV;
  const q = LINES.map((L) => ({ ...L, ...quantise(L.f, v), max: stats(L.f).max }));
  const clampLog = (z) => Math.min(Math.log10(X_MAX), Math.max(Math.log10(X_MIN), z));
  const fs = narrow ? 14 : 12.5;

  return (
    <FigureFrame
      title="Where the representable values sit"
      kind="interactive"
      hint="Drag the orange probe along the axis. Floats keep roughly the same relative error everywhere in range; INT8's error explodes for small values."
      caption="Floating-point values are spaced geometrically, doubling their gap every power of two, so the relative error stays about constant. Integers are evenly spaced, so they are precise near their maximum and useless near zero unless a scale factor moves the data into their range."
      description={`Log axis from 0.01 to 500. FP4 E2M1 has seven positive values (0.5, 1, 1.5, 2, 3, 4, 6). FP8 E4M3 has 126, from 0.00195 to 448, in clusters of 8 per power of two. INT8 with scale 1 has 1 to 127, evenly spaced. Probe at ${showValue(v, 3)}: ${q.map((r) => `${r.label} rounds to ${showValue(r.value, 4)}, ${pctErr(r.relError)} error`).join('; ')}.`}
      controls={
        <>
          <Readout label="Probe value" value={showValue(v, 3)} />
          {q.map((r) => (
            <Readout key={r.label} label={r.label} value={`${showValue(r.value, 4)} (${pctErr(r.relError)} off)`} tone={r.relError > 0.2 ? 'bad' : undefined} />
          ))}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Number lines of FP4, FP8 E4M3 and INT8 values with a draggable probe">
        <LogTicksX x={x} y0={M.t - 8} y1={H - 44} label="value (log scale)" ticks={[0.01, 0.1, 1, 10, 100]} format={(t) => String(t)} fs={fs - 0.5} />
        {q.map((L, r) => {
          const yb = M.t + r * rowH + rowH - 22;
          return (
            <g key={L.label}>
              <text x={M.l} y={yb - 38} fontSize={fs + 0.5} fontWeight="800" fill={L.color}>
                {L.label}
                <tspan fontWeight="600" fill={ui.ink2} fontSize={fs - 1}>
                  {'  '}
                  {L.values.length} positive values, max {showValue(L.max, 3)}
                </tspan>
              </text>
              <line x1={M.l} x2={W - M.r} y1={yb} y2={yb} stroke={ui.ink} strokeWidth="1.5" />
              {L.values
                .filter((t) => t >= X_MIN && t <= X_MAX)
                .map((t) => (
                  <line key={t} x1={x(t)} x2={x(t)} y1={yb - 14} y2={yb} stroke={L.color} strokeWidth={L.values.length > 20 ? 1.2 : 2.5} />
                ))}
              <line x1={x(L.max)} x2={x(L.max)} y1={yb - 30} y2={yb + 6} stroke={L.color} strokeWidth="1.5" strokeDasharray="4 3" />
              <HaloText x={x(L.max) + 4} y={yb - 20} fontSize={fs - 1.5} fontWeight="700" fill={L.color}>
                max
              </HaloText>
              {L.value > 0 && <circle cx={x(Math.max(X_MIN, Math.min(X_MAX, L.value)))} cy={yb - 7} r="6" fill="none" stroke={ui.accent} strokeWidth="2.5" />}
              <HaloText x={x(v) + (v > 30 ? -10 : 10)} y={yb + 18} textAnchor={v > 30 ? 'end' : 'start'} fontSize={fs - 0.5} fontWeight="800" fill={L.relError > 0.2 ? ui.bad : ui.ink}>
                → {showValue(L.value, 4)} ({pctErr(L.relError)} error)
              </HaloText>
            </g>
          );
        })}
        <line x1={x(v)} x2={x(v)} y1={M.t - 22} y2={H - 44} stroke={ui.accent} strokeWidth="1.5" />
        <DragHandle
          svgRef={svgRef}
          x={x(v)}
          y={M.t - 22}
          axis="x"
          label="Probe value"
          valueText={`${showValue(v, 3)}: ${q.map((r) => `${r.label} ${showValue(r.value, 4)}`).join(', ')}`}
          onDrag={(p) => setLogV(clampLog(Math.log10(x.invert(p.x))))}
          onStep={(dir, big) => setLogV(clampLog(logV + dir * (big ? 1 : 0.05)))}
        />
        <HaloText x={x(v) + (v > 30 ? -14 : 14)} y={M.t - 17} textAnchor={v > 30 ? 'end' : 'start'} fontSize={fs + 0.5} fontWeight="800" fill={ui.accent}>
          {showValue(v, 3)}
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
