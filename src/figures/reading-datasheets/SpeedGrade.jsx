import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useNarrow } from './useNarrow.js';
import { SPEED_POINTS, VCC_MAX, VCC_MIN, maxFreq, minVcc, speedVerdict } from './datasheetModel.js';

// The ATmega328P speed-grade graph (DS40002061B Figure 29-1), redrawn. Drag the operating point (supply
// voltage, clock) anywhere: inside the shaded area the part is specified to run; outside it is not.
// Guide marks read the two answers off the graph: the fastest clock at this supply, and the lowest
// supply for this clock.

const H = 360;
// Wide and narrow (phone) layouts: the narrow one keeps the text readable instead of shrinking it.
function layout(narrow) {
  const W = narrow ? 380 : 560;
  const M = { l: narrow ? 44 : 58, r: narrow ? 12 : 22, t: 26, b: 54 };
  return { W, M, xs: linear([1.5, 6.0], [M.l, W - M.r]), ys: linear([0, 24], [H - M.b, M.t]) };
}
const PRESETS = [
  { v: 5, f: 16, label: '5 V, 16 MHz' },
  { v: 3.3, f: 16, label: '3.3 V, 16 MHz' },
  { v: 3.3, f: 8, label: '3.3 V, 8 MHz' },
];

// Where each corner label sits, clear of the axis and of the moving read-out labels.
const CORNER_LABEL = {
  1.8: (x, y) => ({ x: x + 9, y: y + 4, textAnchor: 'start' }),
  2.7: (x, y, narrow) => (narrow ? { x: x + 9, y: y + 16, textAnchor: 'start' } : { x: x - 7, y: y - 7, textAnchor: 'end' }),
  4.5: (x, y) => ({ x, y: y - 10, textAnchor: 'middle' }),
};
const clampV = (v) => Math.min(6.0, Math.max(1.5, Math.round(v * 20) / 20));
const clampF = (f) => Math.min(24, Math.max(0.5, Math.round(f * 2) / 2));
const fmtV = (v) => `${v.toFixed(2).replace(/0$/, '')} V`;
const fmtF = (f) => `${Number(f.toFixed(1))} MHz`;

export default function SpeedGrade() {
  const svgRef = useRef(null);
  const [boxRef, narrow] = useNarrow();
  const { W, M, xs, ys } = layout(narrow);
  const [pt, setPt] = useState({ v: 5, f: 16 });
  const { v, f } = pt;
  const verdict = speedVerdict(v, f);
  const fMax = maxFreq(v);
  const vMin = minVcc(f);
  const area = [
    [VCC_MIN, 0],
    ...SPEED_POINTS.map((p) => [p.v, p.f]),
    [VCC_MAX, 0],
  ]
    .map(([a, b]) => `${xs(a)},${ys(b)}`)
    .join(' ');

  const verdictText = verdict.ok ? 'Inside the specification' : verdict.why === 'supply' ? 'Supply outside 1.8 V to 5.5 V' : 'Clock too fast for this supply';

  const onKeyDown = (e) => {
    const big = e.shiftKey;
    const moves = {
      ArrowRight: [0.1, 0],
      ArrowLeft: [-0.1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const [dv, df] = moves[e.key];
    setPt((p) => ({ v: clampV(p.v + dv * (big ? 5 : 1)), f: clampF(p.f + df * (big ? 4 : 1)) }));
  };

  return (
    <FigureFrame
      title="Reading a limit off the speed-grade graph"
      kind="interactive"
      hint="Drag the orange dot to a supply voltage and clock, or use the arrow keys (left and right for volts, up and down for MHz)."
      caption="Inside the green area the chip is specified to run. A 16 MHz clock needs at least 3.78 V, so a 3.3 V board must run slower, for example at 8 MHz."
      description={`ATmega328P maximum clock against supply: 4 MHz at 1.8 V, 10 MHz at 2.7 V, 20 MHz from 4.5 V to 5.5 V, straight lines between. Operating point ${fmtV(v)}, ${fmtF(f)}: ${verdictText}.${fMax ? ` Fastest clock at this supply: ${fmtF(fMax)}.` : ''}${Number.isFinite(vMin) ? ` Lowest supply for this clock: ${fmtV(vMin)}.` : ''}`}
      controls={
        <>
          <Readout label={verdict.ok ? 'In spec' : verdict.why === 'supply' ? 'Supply out of range' : 'Clock too fast'} value={`${fmtV(v)}, ${fmtF(f)}`} tone={verdict.ok ? 'good' : 'bad'} />
          <Readout label="Fastest clock at this supply" value={fMax ? fmtF(fMax) : 'not specified'} />
          <Readout label="Lowest supply for this clock" value={Number.isFinite(vMin) ? fmtV(vMin) : 'none: above 20 MHz'} />
          {PRESETS.map((p) => (
            <Button key={p.label} onClick={() => setPt({ v: p.v, f: p.f })}>{p.label}</Button>
          ))}
        </>
      }
    >
      <div ref={boxRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Maximum clock frequency against supply voltage">
        <rect x={M.l} y={M.t} width={xs(VCC_MIN) - M.l} height={H - M.b - M.t} fill={ui.ink2} opacity="0.08" />
        <rect x={xs(VCC_MAX)} y={M.t} width={W - M.r - xs(VCC_MAX)} height={H - M.b - M.t} fill={ui.ink2} opacity="0.08" />
        {[0, 4, 8, 12, 16, 20, 24].map((t) => (
          <g key={`y${t}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(t) + 4} textAnchor="end" fontSize="12.5" fill={ui.ink2}>{t}</text>
          </g>
        ))}
        {[1.8, 2.7, 3.3, 4.5, 5.5].map((t) => (
          <g key={`x${t}`}>
            <line x1={xs(t)} x2={xs(t)} y1={H - M.b} y2={H - M.b + 5} stroke={ui.ink2} />
            <text x={xs(t)} y={H - M.b + 19} textAnchor="middle" fontSize="12.5" fill={ui.ink2}>{t}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 12} textAnchor="middle" fontSize="13" fill={ui.ink}>supply voltage V<tspan fontSize="10" dy="3">CC</tspan><tspan dy="-3">, volts</tspan></text>
        <text x={M.l - 8} y={M.t - 10} fontSize="13" fill={ui.ink}>clock, MHz</text>

        <polygon points={area} fill={ui.ok} opacity="0.14" />
        <polyline points={SPEED_POINTS.map((p) => `${xs(p.v)},${ys(p.f)}`).join(' ')} fill="none" stroke={ui.ok} strokeWidth="3" />
        <line x1={xs(VCC_MIN)} x2={xs(VCC_MIN)} y1={ys(0)} y2={ys(4)} stroke={ui.ok} strokeWidth="2" />
        <line x1={xs(VCC_MAX)} x2={xs(VCC_MAX)} y1={ys(0)} y2={ys(20)} stroke={ui.ok} strokeWidth="2" />
        {SPEED_POINTS.slice(0, 3).map((p) => (
          <g key={p.v}>
            <circle cx={xs(p.v)} cy={ys(p.f)} r="4" fill={ui.ok} />
            <text {...CORNER_LABEL[p.v](xs(p.v), ys(p.f), narrow)} fontSize="12" fontWeight="700" fill={ui.ok}>{p.f} MHz at {p.v} V</text>
          </g>
        ))}
        <text x={xs(4.2)} y={ys(3)} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ok}>specified to run</text>

        {/* guide lines from the operating point */}
        <line x1={xs(v)} x2={xs(v)} y1={ys(f)} y2={ys(0)} stroke={ui.accent} strokeDasharray="4 4" opacity="0.7" />
        <line x1={M.l} x2={xs(v)} y1={ys(f)} y2={ys(f)} stroke={ui.accent} strokeDasharray="4 4" opacity="0.7" />
        {fMax > 0 && Math.abs(ys(fMax) - ys(f)) > 26 && (
          <g>
            <circle cx={xs(v)} cy={ys(fMax)} r="5" fill="#fff" stroke={ui.ink} strokeWidth="2" />
            <text x={xs(v) + (v > 5.2 ? -9 : 9)} y={ys(fMax) + (fMax > f && fMax < 19.99 ? -7 : 18)} textAnchor={v > 5.2 ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={ui.ink}>max {fmtF(fMax)}</text>
          </g>
        )}
        {Number.isFinite(vMin) && Math.abs(xs(vMin) - xs(v)) > 26 && (
          <g>
            <circle cx={xs(vMin)} cy={ys(f)} r="5" fill="#fff" stroke={ui.ink} strokeWidth="2" />
            <text x={xs(vMin) + (vMin < v ? -8 : 8)} y={ys(f) - 9} textAnchor={vMin < v ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={ui.ink}>needs ≥ {fmtV(vMin)}</text>
          </g>
        )}
        <g onKeyDown={onKeyDown}>
          <DragHandle
            svgRef={svgRef}
            x={xs(v)}
            y={ys(f)}
            axis="xy"
            label="Operating point: supply voltage and clock"
            valueText={`${fmtV(v)}, ${fmtF(f)}, ${verdictText}`}
            onDrag={({ x, y }) => setPt({ v: clampV(xs.invert(x)), f: clampF(ys.invert(y)) })}
          >
            <circle r="12" fill={verdict.ok ? ui.accent : ui.bad} opacity="0.22" />
            <circle r="8" fill={verdict.ok ? ui.accent : ui.bad} stroke="#fff" strokeWidth="2" />
          </DragHandle>
        </g>
      </svg>
      </div>
    </FigureFrame>
  );
}
