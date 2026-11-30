import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { PIPE, cutLongest, evenCuts, pipeline } from './timingModel.js';
import { Flop } from './parts.jsx';
import { COLORS, clamp, mhz, ns, snap } from './format.js';

// Aha: a register in the middle of a long path halves the logic per cycle, so the clock can almost
// double. The longest stage sets the clock, every stage pays the 0.5 ns flip-flop overhead again, and
// a result now takes more time (latency) to come out.

const D = PIPE.logic;
const OV = PIPE.overhead;
const MAX_REGS = 7;
const GAP = 0.2; // closest two registers may sit, ns
const LAT_MAX = 16;

function RegBlock({ h }) {
  return (
    <>
      <rect x={-12} y={-h / 2 - 6} width={24} height={h + 12} rx={6} fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
      <rect x={-8} y={-h / 2} width={16} height={h} rx={3} fill={ui.accent} stroke="#fff" strokeWidth="1.4" />
      <path d={`M-8,${h / 2 - 12} l6,5 l-6,5`} fill="none" stroke="#fff" strokeWidth="1.3" />
    </>
  );
}

export default function PipelineSplit() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [cuts, setCuts] = useState([]);
  const pl = pipeline(cuts);

  const W = narrow ? 380 : 720;
  const ffW = 40;
  const bx0 = 18 + ffW + 6;
  const bx1 = W - 18 - ffW - 6;
  const x = linear([0, D], [bx0, bx1]);
  const yBar = 58;
  const barH = 40;
  const L = narrow ? 76 : 110;
  const xs = linear([0, LAT_MAX], [L, W - 24]);
  const yP = yBar + barH + 64;
  const yLat = yP + 52;
  const H = yLat + 66;

  const sorted = [...cuts].sort((a, b) => a - b);
  const pts = [0, ...sorted, D];
  const moveCut = (i, v) => {
    const lo = pts[i] + GAP;
    const hi = pts[i + 2] - GAP;
    const next = sorted.slice();
    next[i] = clamp(snap(v, 0.05), lo, hi);
    setCuts(next);
  };
  const addAt = (t) => {
    if (cuts.length >= MAX_REGS) return;
    const v = snap(t, 0.05);
    if (v < GAP || v > D - GAP || sorted.some((c) => Math.abs(c - v) < GAP)) return;
    setCuts([...sorted, v].sort((a, b) => a - b));
  };
  const onBarClick = (e) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    addAt(x.invert(pt.x));
  };

  const latClip = pl.latency > LAT_MAX;
  const latBelow = pl.latency > 11;

  return (
    <FigureFrame
      title="Pipelining: cut a long path with registers"
      kind="interactive"
      hint="Click the logic bar to drop a register there, then drag it. Add more with the buttons."
      caption="A register splits the path into stages that run in separate clock cycles. The longest stage plus the flip-flop overhead sets the period, so even cuts help most. The clock gets faster with each register, but each one adds its overhead again, so a single result takes longer to come out."
      illustrative="the 4.0 ns path and the 0.5 ns overhead per stage are the chapter's example; real logic cannot be cut at any point you like."
      description={`${pl.k} stage${pl.k > 1 ? 's' : ''} of ${pl.stages.map((s) => s.toFixed(2)).join(', ')} ns of logic. The longest stage plus ${OV} ns overhead gives a period of ${ns(pl.period)}, ${mhz(pl.fMHz)}. One result takes ${pl.k} cycles, ${ns(pl.latency)}.`}
      controls={
        <>
          <Readout label="Stages" value={pl.k} />
          <Readout label="Clock" value={`${ns(pl.period)} = ${mhz(pl.fMHz)}`} tone="good" />
          <Readout label="Latency (one result)" value={ns(pl.latency)} />
          <Button onClick={() => setCuts(cutLongest(sorted))} disabled={cuts.length >= MAX_REGS}>Add a register</Button>
          <Button onClick={() => setCuts(evenCuts(pl.k))} disabled={pl.k === 1}>Split evenly</Button>
          <Button onClick={() => setCuts(pl.k > 1 ? evenCuts(pl.k - 1) : [])} disabled={pl.k === 1}>Remove one</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A 4.0 ns logic path cut into pipeline stages by registers">
          <text x={18} y={22} fontSize="11" fontWeight="700" fill={ui.ink2}>4.0 ns of logic between two flip-flops</text>
          <Flop x={18} y={yBar - 5} w={ffW} h={barH + 10} label="FF" fs={11} />
          <Flop x={W - 18 - ffW} y={yBar - 5} w={ffW} h={barH + 10} label="FF" fs={11} />
          <g onClick={onBarClick} style={{ cursor: cuts.length < MAX_REGS ? 'copy' : 'default' }}>
            {pl.stages.map((s, i) => {
              const a = pts[i];
              const b = pts[i + 1];
              const longest = i === pl.longest && pl.k > 1;
              return (
                <g key={i}>
                  <rect x={x(a)} y={yBar} width={x(b) - x(a)} height={barH} fill={i % 2 ? COLORS.logic2 : COLORS.logic} stroke={longest ? ui.bad : '#fffaf0'} strokeWidth={longest ? 2.5 : 1} />
                  {x(b) - x(a) > 46 && (
                    <text x={(x(a) + x(b)) / 2} y={yBar + barH / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={longest ? ui.bad : ui.ink} className="fk-num">{s.toFixed(2)}</text>
                  )}
                </g>
              );
            })}
          </g>
          {pl.k > 1 && (
            <text x={(x(pts[pl.longest]) + x(pts[pl.longest + 1])) / 2} y={yBar + barH + 18} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.bad}>longest stage</text>
          )}
          {sorted.map((c, i) => (
            <DragHandle
              key={i}
              svgRef={svgRef}
              x={x(c)}
              y={yBar + barH / 2}
              axis="x"
              hitRadius={16}
              label={`Pipeline register ${i + 1} position`}
              valueText={`${ns(c)} into the path; clock ${mhz(pl.fMHz)}`}
              onDrag={(pt) => moveCut(i, x.invert(pt.x))}
              onStep={(dir, big) => moveCut(i, c + dir * (big ? 0.25 : 0.05))}
            >
              <RegBlock h={barH + 6} />
            </DragHandle>
          ))}

          {/* period and latency on one time scale */}
          <text x={W - 24} y={yP - 26} textAnchor="end" fontSize="10" fill={ui.ink2}>time (ns)</text>
          {[0, 4, 8, 12, 16].map((t) => (
            <g key={t}>
              <line x1={xs(t)} x2={xs(t)} y1={yP - 12} y2={yLat + 30} stroke={ui.grid} />
              <text x={xs(t)} y={yP - 16} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{t}</text>
            </g>
          ))}
          <text x={L - 8} y={yP + 11} textAnchor="end" fontSize="11.5" fontWeight="700" fill={ui.ink}>clock period</text>
          <text x={L - 8} y={yP + 24} textAnchor="end" fontSize="9.5" fill={ui.ink2}>longest + 0.5</text>
          <rect x={xs(0)} y={yP} width={xs(pl.stages[pl.longest]) - xs(0)} height={24} fill={COLORS.logic} />
          <rect x={xs(pl.stages[pl.longest])} y={yP} width={xs(pl.period) - xs(pl.stages[pl.longest])} height={24} fill={COLORS.tcq} />
          <text x={xs(pl.period) + 6} y={yP + 16} fontSize="11.5" fontWeight="800" fill={ui.ok} className="fk-num">{ns(pl.period)} → {mhz(pl.fMHz)}</text>

          <text x={L - 8} y={yLat + 11} textAnchor="end" fontSize="11.5" fontWeight="700" fill={ui.ink}>latency</text>
          <text x={L - 8} y={yLat + 24} textAnchor="end" fontSize="9.5" fill={ui.ink2}>{pl.k} × period</text>
          {Array.from({ length: pl.k }, (_, i) => {
            const a = Math.min(i * pl.period, LAT_MAX);
            const b = Math.min((i + 1) * pl.period, LAT_MAX);
            return b > a ? <rect key={i} x={xs(a)} y={yLat} width={xs(b) - xs(a)} height={24} fill={i % 2 ? '#e6a77a' : '#f0c39e'} stroke="#fffaf0" /> : null;
          })}
          <text
            x={latBelow ? W - 24 : xs(pl.latency) + 6}
            y={latBelow ? yLat + 40 : yLat + 16}
            textAnchor={latBelow ? 'end' : 'start'}
            fontSize="11.5"
            fontWeight="800"
            fill={ui.ink}
            className="fk-num"
          >
            {latClip ? `→ ${ns(pl.latency)}` : ns(pl.latency)}
          </text>
          <text x={L} y={H - 4} fontSize="10" fill={ui.ink2}>blue = 0.5 ns flip-flop overhead, paid in every stage</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
