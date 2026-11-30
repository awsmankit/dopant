import { useId, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { HaloText } from '../ai/PlotAxes.jsx';
import { FLOATS, SUMS, gapAt, runningSum } from './numericsModel.js';

// 0.1 added 10,000 times with the numbers and the running sum rounded to FP16, BF16 or FP32 (round to
// nearest even, computed by numericsModel). The learner drags a cursor along the additions axis; a
// magnifier shows the selected sum's neighbouring values and where sum + 0.1 rounds to.

const STEPS = 10000;
const INC = 0.1;
const COLORS = { fp16: series[1], bf16: series[4], mixed: series[2], fp32: series[3] };
const ACC_FMT = { fp16: FLOATS.fp16, bf16: FLOATS.bf16, mixed: FLOATS.fp32, fp32: FLOATS.fp32 };
const fmt = (v, d = 4) => String(Number(v.toFixed(d)));

export default function SumStall() {
  const runs = useMemo(() => SUMS.map((s) => ({ ...s, ...runningSum({ inc: INC, steps: STEPS, input: s.input, acc: s.acc }) })), []);
  const [n, setN] = useState(3000);
  const [pick, setPick] = useState('fp16');
  const svgRef = useRef(null);
  const arrowId = `sum-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const narrow = useNarrow();

  const W = narrow ? 400 : 720;
  const M = { l: narrow ? 44 : 54, r: narrow ? 26 : 150, t: 20, b: 44 };
  const plotH = narrow ? 250 : 270;
  const magY = M.t + plotH + M.b + 18;
  const magH = 126;
  const H = magY + magH - 10;
  const x = linear([0, STEPS], [M.l, W - M.r]);
  const y = linear([0, 1050], [M.t + plotH, M.t]);
  const fs = narrow ? 13 : 12;

  const path = (sums) => {
    let d = '';
    for (let i = 0; i <= STEPS; i += 25) d += `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(sums[i]).toFixed(1)}`;
    return d;
  };

  const sel = runs.find((r) => r.id === pick);
  const s = sel.sums[n];
  const accFmt = ACC_FMT[pick];
  const g = gapAt(accFmt, s);
  const next = n < STEPS ? sel.sums[n + 1] : null;
  const lost = next !== null && next === s;
  // magnifier: the representable values around the sum, wide enough to show sum + 0.1
  const pad = Math.max(2 * g, 0.3 * sel.input);
  const mx = linear([s - pad, s + sel.input + pad], [M.l + 10, W - M.r - 10]);
  const count = (sel.input + 2 * pad) / g;
  const ticks = [];
  if (count <= 60) for (let t = Math.ceil((s - pad) / g) * g; t <= s + sel.input + pad + g * 1e-9; t += g) ticks.push(t);
  const labelTicks = ticks.length <= 8;
  const target = s + sel.input;

  return (
    <FigureFrame
      title="A narrow sum stops growing"
      kind="interactive"
      hint="Drag the orange cursor along the bottom axis. Click a line's name to look at that sum in the magnifier."
      caption="Each addition is rounded to the sum's format. Once half the gap between neighbouring values is bigger than 0.1, the sum + 0.1 rounds straight back to the sum: FP16 sticks at 256 and BF16 at 32. With an FP32 sum the same FP16 numbers reach 999.76."
      description={`Running sums of 10,000 additions of 0.1 (exact total 1000). FP16 numbers with an FP16 sum stop at 256 after 2,208 additions; BF16 with a BF16 sum stop at 32 after 277; FP16 numbers with an FP32 sum reach 999.7559; FP32 throughout reaches 999.9029. Cursor at ${n.toLocaleString('en-US')} additions: ${runs.map((r) => `${r.label} ${fmt(r.sums[n])}`).join('; ')}.`}
      controls={
        <>
          <Readout label="Additions" value={n.toLocaleString('en-US')} />
          <Readout label="Exact sum" value={fmt(n * INC, 1)} />
          {runs.map((r) => (
            <Readout key={r.id} label={r.label} value={fmt(r.sums[n])} tone={r.stall !== null && n >= r.stall ? 'bad' : undefined} />
          ))}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 780, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Running sums of 0.1 in four formats, with a draggable cursor and a magnifier">
        {[0, 250, 500, 750, 1000].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>
              {v}
            </text>
          </g>
        ))}
        {[0, 2500, 5000, 7500, 10000].map((v) => (
          <text key={v} x={x(v)} y={M.t + plotH + fs + 6} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
            {v.toLocaleString('en-US')}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={M.t + plotH + 2 * fs + 14} textAnchor="middle" fontSize={fs} fontWeight="600" fill={ui.ink2}>
          number of additions of 0.1
        </text>
        <text transform={`translate(${14} ${M.t + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs} fontWeight="600" fill={ui.ink2}>
          running sum
        </text>
        {/* exact */}
        <line x1={x(0)} y1={y(0)} x2={x(STEPS)} y2={y(1000)} stroke={ui.ink} strokeDasharray="5 4" strokeWidth="1.2" />
        {runs.map((r) => (
          <path key={r.id} d={path(r.sums)} fill="none" stroke={COLORS[r.id]} strokeWidth={r.id === pick ? 3.5 : 2} opacity={r.id === 'fp32' ? 0.8 : 1} />
        ))}
        {/* labels at the right / at the flat parts, clickable */}
        {runs.map((r, i) => {
          const end = r.sums[STEPS];
          const ly = narrow ? [y(256) - 8, y(32) - 8, y(820) - 4, y(1000) - 26][i] : [y(256), y(32) - 22, y(985) + 14, y(1000) - 12][i];
          const lx = narrow ? [x(4200), x(4200), x(5600), x(2300)][i] : W - M.r + 8;
          const text = narrow ? `${r.label.replace(' numbers', '')}: ${fmt(end, 1)}` : r.label.replace(' numbers', '');
          return (
            <g key={r.id} role="button" tabIndex={0} aria-pressed={pick === r.id} aria-label={`Show ${r.label} in the magnifier`} onClick={() => setPick(r.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setPick(r.id))} style={{ cursor: 'pointer' }}>
              <HaloText x={lx} y={ly + 4} fontSize={fs} fontWeight={pick === r.id ? 800 : 600} fill={COLORS[r.id]} textDecoration={pick === r.id ? 'underline' : undefined}>
                {text}
              </HaloText>
              {!narrow && (
                <text x={lx} y={ly + 4 + fs + 1} fontSize={fs - 1.5} fill={ui.ink2}>
                  ends at {fmt(end, 2)}
                </text>
              )}
            </g>
          );
        })}
        {/* cursor */}
        <line x1={x(n)} x2={x(n)} y1={M.t} y2={M.t + plotH} stroke={ui.accent} strokeWidth="1.5" />
        {runs.map((r) => (
          <circle key={r.id} cx={x(n)} cy={y(r.sums[n])} r={r.id === pick ? 5 : 3.5} fill={COLORS[r.id]} stroke="#fff" strokeWidth="1.5" />
        ))}
        <DragHandle
          svgRef={svgRef}
          x={x(n)}
          y={M.t + plotH}
          axis="x"
          label="Number of additions"
          valueText={`${n} additions: ${runs.map((r) => `${r.label} ${fmt(r.sums[n])}`).join(', ')}`}
          onDrag={(p) => setN(Math.round(Math.max(0, Math.min(STEPS, x.invert(p.x)))))}
          onStep={(dir, big) => setN(Math.max(0, Math.min(STEPS, n + dir * (big ? 1000 : 100))))}
        />
        {/* magnifier */}
        <g>
          <defs>
            <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={lost ? ui.bad : ui.ok} />
            </marker>
          </defs>
          <rect x={M.l - 10} y={magY - 16} width={W - M.r - M.l + 20} height={magH} rx="8" fill="#fffaf0" stroke={COLORS[pick]} strokeWidth="1.5" />
          <text x={M.l} y={magY + 2} fontSize={fs} fontWeight="800" fill={COLORS[pick]}>
            {narrow ? sel.label.replace(' numbers', '') : `Magnifier, ${sel.label}`}: neighbours {fmt(g, 8)} apart
          </text>
          {n < STEPS && (
            <text x={M.l} y={magY + 20} fontSize={fs} fontWeight="800" fill={lost ? ui.bad : ui.ok}>
              {lost ? `${fmt(s, 6)} + ${fmt(sel.input, 4)} rounds back to ${fmt(s, 6)}${narrow ? ': lost' : ': the addition is lost'}` : `${fmt(s, 6)} + ${fmt(sel.input, 4)} rounds to ${fmt(next, 6)}${narrow ? '' : ': the sum still grows'}`}
            </text>
          )}
          <line x1={M.l} x2={W - M.r} y1={magY + 58} y2={magY + 58} stroke={ui.ink} strokeWidth="1.5" />
          {ticks.length === 0 && (
            <>
              <rect x={M.l + 10} y={magY + 50} width={W - M.r - M.l - 20} height="16" fill={COLORS[pick]} opacity="0.25" />
              <text x={(M.l + W - M.r) / 2} y={magY + 100} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
                values every {fmt(g, 8)}: too close together to draw
              </text>
            </>
          )}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={mx(t)} x2={mx(t)} y1={magY + 48} y2={magY + 68} stroke={COLORS[pick]} strokeWidth={ticks.length > 20 ? 1.2 : 2} />
              {labelTicks && (
                <text x={mx(t)} y={magY + 100} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
                  {fmt(t, 6)}
                </text>
              )}
            </g>
          ))}
          <circle cx={mx(s)} cy={magY + 58} r="6" fill={COLORS[pick]} />
          <text x={mx(s) - 4} y={magY + 40} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
            sum
          </text>
          {n < STEPS && (
            <>
              <circle cx={mx(target)} cy={magY + 58} r="6" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              <text x={mx(target) + 4} y={magY + 40} textAnchor="start" fontSize={fs - 1} fontWeight="700" fill={ui.accent}>
                sum + {fmt(sel.input, 4)}
              </text>
              {Math.abs(mx(target) - mx(next)) > 4 && (
                <path
                  d={`M${mx(target)},${magY + 70} Q${(mx(target) + mx(next)) / 2},${magY + 90} ${mx(next)},${magY + 70}`}
                  fill="none"
                  stroke={lost ? ui.bad : ui.ok}
                  strokeWidth="1.8"
                  markerEnd={`url(#${arrowId})`}
                />
              )}
            </>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
