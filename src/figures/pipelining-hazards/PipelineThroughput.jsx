import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth, STAGE_COLOR } from './chartUtils.js';
import { SINGLE_CYCLE_PS, STAGES, clockPeriod, pipelinedTime, singleCycleTime, finishedBy } from './perfModel.js';

// Aha (the laundry picture): the pipeline makes each instruction slower (1,450 ps instead of 840 ps),
// yet finishes the batch much sooner, because once it is full one instruction comes out every 290 ps.
// The learner drags the time line and counts finished instructions in each lane.

const N = 6;
const TC = clockPeriod();
const T_MAX = singleCycleTime(N); // 5,040 ps
const fmtPs = (t) => `${Math.round(t).toLocaleString('en-US')} ps`;

export default function PipelineThroughput() {
  const [wrapRef, width] = useWidth(800);
  const svgRef = useRef(null);
  const [t, setT] = useState(1450);

  const narrow = width < 560;
  const W = Math.max(320, Math.min(900, width));
  const left = narrow ? 8 : 24;
  const right = W - (narrow ? 10 : 24);
  const x = (ps) => left + (ps / T_MAX) * (right - left);
  const fs = narrow ? 11 : 12.5;

  const laneA = 56; // single-cycle lane
  const barH = narrow ? 24 : 28;
  const laneB = laneA + barH + 78; // pipelined lane
  const rowH = narrow ? 16 : 20;
  const axisY = laneB + N * rowH + 18;
  const H = axisY + 40;

  const done = finishedBy(t, N);
  const clamp = (v) => Math.max(0, Math.min(T_MAX, v));
  const snap = (v) => Math.round(clamp(v) / 10) * 10;
  const pipeEnd = pipelinedTime(N);

  return (
    <FigureFrame
      title="Slower per instruction, faster overall"
      kind="interactive"
      hint="Drag the orange time line and count the finished instructions in each lane."
      caption={`Without pipelining one instruction finishes every ${SINGLE_CYCLE_PS} ps. Pipelined, each instruction takes longer (5 × ${TC} = ${fmtPs(5 * TC)}), but once the pipeline is full one finishes every ${TC} ps. Six instructions take ${fmtPs(pipeEnd)} instead of ${fmtPs(T_MAX)}.`}
      illustrative="Harris and Harris's textbook element delays, split into five stages by this chapter; no hazards."
      description={`Two timelines from 0 to ${fmtPs(T_MAX)}. Top: six instructions one after another on the single-cycle CPU, ${SINGLE_CYCLE_PS} ps each. Bottom: the same six on the five-stage pipeline with a ${TC} ps clock, each starting one cycle after the previous one; the first finishes at ${fmtPs(5 * TC)} and the last at ${fmtPs(pipeEnd)}. At ${fmtPs(t)}, ${done.single} have finished on the single-cycle CPU and ${done.pipe} on the pipeline.`}
      controls={
        <>
          <Readout label="Time" value={fmtPs(t)} />
          <Readout label="Done, one at a time" value={`${done.single} of ${N}`} />
          <Readout label="Done, pipelined" value={`${done.pipe} of ${N}`} tone={done.pipe > done.single ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two timelines: one instruction at a time, and pipelined">
          {/* lane A */}
          <text x={left} y={laneA - 10} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
            One at a time: {SINGLE_CYCLE_PS} ps each
          </text>
          {Array.from({ length: N }, (_, i) => {
            const t0 = i * SINGLE_CYCLE_PS;
            const fin = t >= t0 + SINGLE_CYCLE_PS;
            return (
              <g key={i}>
                <rect x={x(t0) + 1} y={laneA} width={x(SINGLE_CYCLE_PS) - left - 2} height={barH} rx={4} fill={fin ? '#e6f1e9' : '#fffaf0'} stroke={fin ? ui.ok : ui.ink2} strokeWidth="1.3" />
                <text x={x(t0 + SINGLE_CYCLE_PS / 2)} y={laneA + barH / 2 + 4} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>
                  {narrow ? `#${i + 1}` : `instruction ${i + 1}`}
                </text>
              </g>
            );
          })}

          {/* lane B */}
          <text x={left} y={laneB - 30} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
            Pipelined: five stages of {TC} ps
          </text>
          {Array.from({ length: N }, (_, i) => {
            const y = laneB + i * rowH;
            const fin = t >= (i + 5) * TC;
            return (
              <g key={i}>
                {STAGES.map((s, k) => {
                  const t0 = (i + k) * TC;
                  return (
                    <rect key={s.id} x={x(t0) + 0.5} y={y + 1} width={x(TC) - left - 1} height={rowH - 3} rx={2} fill={STAGE_COLOR[s.id]} fillOpacity={fin ? 0.55 : 0.22} stroke={STAGE_COLOR[s.id]} strokeWidth="1" />
                  );
                })}
                {!narrow && (
                  <text x={x((i + 5) * TC) + 5} y={y + rowH / 2 + 4} fontSize={fs - 1.5} fill={fin ? ui.ok : ui.ink2} fontWeight={fin ? 700 : 500}>
                    {fin ? 'done' : `#${i + 1}`}
                  </text>
                )}
              </g>
            );
          })}
          {/* stage key */}
          <g transform={`translate(${narrow ? x(T_MAX) - 160 : x(T_MAX) - 220} ${laneB + 3})`} fontSize={fs - 1} fill={ui.ink2}>
            {STAGES.map((s, k) => (
              <g key={s.id} transform={`translate(${(narrow ? [0, 29, 58, 87, 127] : [0, 44, 88, 132, 182])[k]} 0)`}>
                <rect x={0} y={0} width={10} height={10} rx={2} fill={STAGE_COLOR[s.id]} fillOpacity="0.5" />
                <text x={13} y={9}>{s.id}</text>
              </g>
            ))}
          </g>

          {/* latency brackets for the first instruction in each lane */}
          <g fontSize={fs - 1} fill={ui.blue} fontWeight="700">
            <path d={`M${x(0)},${laneA + barH + 6} v4 H${x(SINGLE_CYCLE_PS)} v-4`} fill="none" stroke={ui.blue} />
            <text x={x(0) + 2} y={laneA + barH + 22}>latency {SINGLE_CYCLE_PS} ps</text>
            <path d={`M${x(0)},${laneB - 4} v-6 H${x(5 * TC)} v6`} fill="none" stroke={ui.blue} />
            <text x={x(5 * TC) + 6} y={laneB - 6}>latency {fmtPs(5 * TC)}</text>
          </g>

          {/* time axis */}
          <line x1={left} x2={right} y1={axisY} y2={axisY} stroke={ui.ink2} />
          {[0, 1000, 2000, 3000, 4000, 5000].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={axisY} y2={axisY + 5} stroke={ui.ink2} />
              <text x={x(v)} y={axisY + 18} textAnchor={v === 0 ? 'start' : v === 5000 ? 'end' : 'middle'} fontSize={fs - 1} fill={ui.ink2} className="fk-num">
                {v.toLocaleString('en-US')}
              </text>
            </g>
          ))}
          <text x={right} y={axisY + 34} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
            time (ps)
          </text>

          {/* the time line */}
          <line x1={x(t)} x2={x(t)} y1={laneA - 6} y2={axisY} stroke={ui.accent} strokeWidth="2.2" />
          <DragHandle
            svgRef={svgRef}
            x={x(t)}
            y={axisY}
            axis="x"
            label="Time"
            valueText={fmtPs(t)}
            onDrag={(p) => setT(snap(((p.x - left) / (right - left)) * T_MAX))}
            onStep={(d, big) => setT(clamp(t + d * (big ? SINGLE_CYCLE_PS : TC)))}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
