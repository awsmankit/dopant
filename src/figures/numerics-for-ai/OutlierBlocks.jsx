import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { HaloText } from '../ai/PlotAxes.jsx';
import { outlierExperiment } from './numericsModel.js';

// A block of 32 values: 31 small ones (−0.6 to 0.6) and one outlier the learner drags on a log ruler.
// Three rows show what each scaling scheme gives back for the small values (numericsModel, tested
// against the chapter's script): INT8 with one scale, INT8 with a scale per 8, and an MXFP4 block.

const O_MIN = 0.6;
const O_MAX = 100;
const COLORS = [series[2], series[3], series[4]];
const pct = (e, ref) => `${Math.round((e / ref) * 100)}%`;
const g = (v) => String(Number(v.toPrecision(3)));

export default function OutlierBlocks() {
  const [logO, setLogO] = useState(Math.log10(40));
  const outlier = Math.round(10 ** logO * 10) / 10;
  const ex = useMemo(() => outlierExperiment(outlier), [outlier]);
  const svgRef = useRef(null);
  const narrow = useNarrow();

  const W = narrow ? 380 : 720;
  const L = narrow ? 30 : 52;
  const rulerX = W - (narrow ? 30 : 56);
  const R = rulerX - (narrow ? 44 : 70);
  const col = (R - L) / 32;
  const cx = (i) => L + col * (i + 0.5);
  const fs = narrow ? 13 : 12;
  const topY = 30;
  const rowH = 106;
  const amp = 30; // pixels for 0.7
  const yv = linear([-0.7, 0.7], [amp, -amp]);
  const rowsY = topY + 120;
  const H = rowsY + 3 * rowH + 6;
  const ry = log10([O_MIN, O_MAX], [topY + 96, topY + 4]);
  const clampLog = (z) => Math.min(Math.log10(O_MAX), Math.max(Math.log10(O_MIN), z));

  const mid0 = topY + 52; // zero line of the top row

  return (
    <FigureFrame
      title="One outlier, one scale"
      kind="interactive"
      hint="Drag the orange handle up the outlier ruler and watch what each scheme gives back for the 31 small values."
      caption="A scale has to fit the largest value in its block. One big outlier stretches every step, so the small values round to a few levels, or all to zero in a 4-bit format. Smaller blocks keep the damage inside the outlier's own block."
      illustrative="one made-up block of 32 values, not a benchmark; it shows the mechanism, not typical model accuracy."
      description={`A block of 31 small values between −0.6 and 0.6 (rms 0.379) and one outlier of ${g(outlier)}. Rms error on the small values: ${ex.schemes.map((s) => `${s.label} ${s.rms.toFixed(3)} (${pct(s.rms, ex.smallRms)} of their rms)`).join('; ')}. At an outlier of 40 the chapter's numbers are 0.088, 0.040 and 0.379.`}
      controls={
        <>
          <Readout label="Outlier" value={g(outlier)} />
          {ex.schemes.map((s) => (
            <Readout key={s.id} label={`${s.label}: error`} value={`${s.rms.toFixed(3)} (${pct(s.rms, ex.smallRms)})`} tone={s.rms / ex.smallRms > 0.2 ? 'bad' : undefined} />
          ))}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 780, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A block of 32 values with a draggable outlier and three quantized versions">
        {/* the block */}
        <text x={L} y={topY - 12} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
          {narrow ? 'Your block: 31 small values, 1 outlier' : 'Your block: 31 small values and one outlier'}
        </text>
        <line x1={L} x2={R} y1={mid0} y2={mid0} stroke={ui.ink2} />
        <text x={L - 6} y={mid0 + yv(0.6) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>0.6</text>
        <text x={L - 6} y={mid0 + yv(-0.6) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>−0.6</text>
        {ex.values.slice(0, 31).map((v, i) => (
          <g key={i}>
            <line x1={cx(i)} x2={cx(i)} y1={mid0} y2={mid0 + yv(v)} stroke={ui.ink} strokeWidth="2" />
            <circle cx={cx(i)} cy={mid0 + yv(v)} r="2.6" fill={ui.ink} />
          </g>
        ))}
        {/* outlier column: off the scale */}
        <line x1={cx(31)} x2={cx(31)} y1={mid0} y2={topY + 4} stroke={ui.accent} strokeWidth="3" />
        <path d={`M${cx(31) - 5},${topY + 10} L${cx(31)},${topY + 2} L${cx(31) + 5},${topY + 10}`} fill="none" stroke={ui.accent} strokeWidth="2.5" />
        <HaloText x={cx(31) + 8} y={mid0 + 30} fontSize={fs - 1} fontWeight="800" fill={ui.accent}>
          {g(outlier)}
        </HaloText>
        {/* outlier ruler */}
        <line x1={rulerX} x2={rulerX} y1={ry(O_MIN)} y2={ry(O_MAX)} stroke={ui.ink} strokeWidth="2" />
        {[1, 10, 100].map((t) => (
          <g key={t}>
            <line x1={rulerX - 5} x2={rulerX + 5} y1={ry(t)} y2={ry(t)} stroke={ui.ink} />
            <text x={rulerX + 9} y={ry(t) + 4} fontSize={fs - 2} fill={ui.ink2}>{t}</text>
          </g>
        ))}
        <text x={rulerX} y={ry(O_MIN) + 18} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>
          outlier
        </text>
        <line x1={cx(31) + 4} x2={rulerX - 10} y1={ry(outlier)} y2={ry(outlier)} stroke={ui.accent} strokeDasharray="3 3" />
        <DragHandle
          svgRef={svgRef}
          x={rulerX}
          y={ry(outlier)}
          axis="y"
          label="Outlier value"
          valueText={`${g(outlier)}; errors ${ex.schemes.map((s) => s.rms.toFixed(3)).join(', ')}`}
          onDrag={(p) => setLogO(clampLog(Math.log10(ry.invert(p.y))))}
          onStep={(dir, big) => setLogO(clampLog(logO + dir * (big ? 0.3 : 0.05)))}
        />

        {/* three schemes */}
        {ex.schemes.map((s, r) => {
          const y0 = rowsY + r * rowH;
          const mid = y0 + 44;
          const c = COLORS[r];
          const bad = s.rms / ex.smallRms > 0.2;
          return (
            <g key={s.id}>
              <text x={L} y={y0 + 4} fontSize={fs} fontWeight="800" fill={c}>
                {narrow ? s.label.replace('one power-of-two scale', 'one 2ⁿ scale') : s.label}
                <tspan fontWeight="600" fill={ui.ink2} fontSize={fs - 1.5}>
                  {'  '}
                  {s.note}
                </tspan>
              </text>
              {s.id === 'int8-8' &&
                [0, 1, 2, 3].map((k) => (
                  <rect key={k} x={L + k * 8 * col} y={y0 + 12} width={8 * col} height={64} fill={k === 3 ? ui.accent : 'none'} opacity={k === 3 ? 0.08 : 1} stroke={ui.ink2} strokeDasharray="3 3" />
                ))}
              <line x1={L} x2={R} y1={mid} y2={mid} stroke={ui.ink2} />
              {s.dq.slice(0, 31).map((d, i) => (
                <g key={i}>
                  <circle cx={cx(i)} cy={mid + yv(ex.values[i])} r="3" fill="none" stroke={ui.ink2} strokeWidth="1" opacity="0.7" />
                  <line x1={cx(i)} x2={cx(i)} y1={mid} y2={mid + yv(d)} stroke={c} strokeWidth="2" />
                  <circle cx={cx(i)} cy={mid + yv(d)} r="2.8" fill={c} />
                </g>
              ))}
              <HaloText x={cx(31) + 8} y={mid + 4} fontSize={fs - 1.5} fontWeight="700" fill={ui.accent}>
                {narrow ? `→ ${g(s.dq[31])}` : `outlier → ${g(s.dq[31])}`}
              </HaloText>
              <text x={L - 6} y={mid + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>0</text>
              <HaloText x={R} y={y0 + 92} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={bad ? ui.bad : ui.ok}>
                {narrow ? 'error' : 'error on the small values:'} {s.rms.toFixed(3)}, {pct(s.rms, ex.smallRms)} of their size
              </HaloText>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
