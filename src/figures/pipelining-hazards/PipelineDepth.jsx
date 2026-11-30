import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './chartUtils.js';
import { depthCurve, depthPoint, bestDepth, DEPTH, REG_OVERHEAD_PS } from './perfModel.js';

// Aha: cutting the work into more stages shortens the clock, but never below the 90 ps register
// overhead, while a taken branch throws away more cycles the deeper the pipeline. Time per instruction
// falls fast, flattens, then rises. The learner drags the dot along the curve.

const curve = depthCurve();
const best = bestDepth();
const Y_MAX = 800;

export default function PipelineDepth() {
  const [wrapRef, width] = useWidth(800);
  const svgRef = useRef(null);
  const [n, setN] = useState(5);
  const p = depthPoint(n);

  const narrow = width < 560;
  const W = Math.max(320, Math.min(860, width));
  const left = narrow ? 40 : 56;
  const right = W - (narrow ? 12 : 24);
  const top = 20;
  const bottom = narrow ? 250 : 300;
  const H = bottom + 50;
  const x = (k) => left + ((k - 1) / (DEPTH.maxStages - 1)) * (right - left);
  const y = (ps) => bottom - (ps / Y_MAX) * (bottom - top);
  const fs = narrow ? 11 : 12.5;
  const path = (key) => curve.map((q, i) => `${i ? 'L' : 'M'}${x(q.n)},${y(q[key])}`).join(' ');
  const setFromX = (px) => setN(Math.max(1, Math.min(DEPTH.maxStages, Math.round(((px - left) / (right - left)) * (DEPTH.maxStages - 1) + 1))));

  return (
    <FigureFrame
      title="Deeper pipelines stop paying"
      kind="interactive"
      hint="Drag the orange dot along the curve to change the number of stages."
      caption={`More stages make the clock faster, but it never drops below the ${REG_OVERHEAD_PS} ps register overhead, while each taken branch throws away more cycles. In this toy model the best is ${best.n} stages (${Math.round(best.timePerInst)} ps per instruction); at 20 stages it is back to 290 ps.`}
      illustrative={`${DEPTH.logicPs} ps of logic split evenly into n stages plus ${REG_OVERHEAD_PS} ps per stage; a taken branch loses round(0.6 × n) − 1 cycles; 20 % branches, 60 % taken; load-use stalls ignored. Not data about any real processor.`}
      description={`Plot of time per instruction and clock period against the number of stages, 1 to ${DEPTH.maxStages}. At ${n} stages: clock period ${Math.round(p.tc)} ps, taken-branch penalty ${p.penalty} cycles, CPI ${p.cpi.toFixed(2)}, time per instruction ${Math.round(p.timePerInst)} ps. The minimum is at ${best.n} stages, ${Math.round(best.timePerInst)} ps.`}
      controls={
        <>
          <Readout label="Stages" value={String(n)} />
          <Readout label="Clock period" value={`${Math.round(p.tc)} ps`} />
          <Readout label="Taken branch loses" value={`${p.penalty} cycles`} />
          <Readout label="CPI" value={p.cpi.toFixed(2)} />
          <Readout label="Time per instruction" value={`${Math.round(p.timePerInst)} ps`} tone={n === best.n ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Time per instruction against pipeline depth">
          {[0, 200, 400, 600, 800].map((v) => (
            <g key={v}>
              <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={ui.grid} />
              <text x={left - 6} y={y(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
                {v}
              </text>
            </g>
          ))}
          {[1, 5, 10, 15, 20, 25, 30].map((k) => (
            <text key={k} x={x(k)} y={bottom + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
              {k}
            </text>
          ))}
          <text x={(left + right) / 2} y={bottom + 38} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
            number of stages
          </text>
          <text x={left - (narrow ? 34 : 46)} y={top - 6} fontSize={fs - 1} fill={ui.ink2}>
            ps
          </text>

          {/* overhead floor */}
          <line x1={left} x2={right} y1={y(REG_OVERHEAD_PS)} y2={y(REG_OVERHEAD_PS)} stroke={ui.ink2} strokeDasharray="2 3" />
          <text x={right} y={y(REG_OVERHEAD_PS) + 14} textAnchor="end" fontSize={fs - 1.5} fill={ui.ink2}>
            {narrow ? `${REG_OVERHEAD_PS} ps overhead floor` : `register overhead ${REG_OVERHEAD_PS} ps: the clock never gets below this`}
          </text>

          {/* the gap between the two curves is time lost to branches */}
          <path d={`${path('timePerInst')} ${[...curve].reverse().map((q) => `L${x(q.n)},${y(q.tc)}`).join(' ')} Z`} fill={ui.accent} opacity="0.12" />
          <path d={path('tc')} fill="none" stroke={ui.blue} strokeWidth="2" strokeDasharray="6 4" />
          <path d={path('timePerInst')} fill="none" stroke={ui.accent} strokeWidth="2.6" />
          <text x={x(narrow ? 15 : 12)} y={y(depthPoint(narrow ? 15 : 12).tc) - 6} fontSize={fs - 0.5} fill={ui.blue} fontWeight="700">
            clock period
          </text>
          <text x={x(24)} y={(y(depthPoint(24).tc) + y(depthPoint(24).timePerInst)) / 2 + 4} textAnchor="middle" fontSize={fs - 1} fill={ui.link} fontStyle="italic">
            lost to taken branches
          </text>
          <text x={x(22)} y={y(depthPoint(22).timePerInst) - 14} fontSize={fs - 0.5} fill={ui.accent} fontWeight="700" textAnchor="middle">
            time per instruction
          </text>

          {/* best point */}
          <circle cx={x(best.n)} cy={y(best.timePerInst)} r="4" fill={ui.ok} />
          <text x={x(best.n)} y={y(best.timePerInst) + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ok} fontWeight="700">
            best: {best.n}
          </text>

          {/* current point */}
          <line x1={x(n)} x2={x(n)} y1={y(p.timePerInst)} y2={bottom} stroke={ui.accent} strokeDasharray="3 3" />
          <DragHandle
            svgRef={svgRef}
            x={x(n)}
            y={y(p.timePerInst)}
            axis="x"
            label="Number of pipeline stages"
            valueText={`${n} stages, ${Math.round(p.timePerInst)} ps per instruction`}
            onDrag={(q) => setFromX(q.x)}
            onStep={(d, big) => setN(Math.max(1, Math.min(DEPTH.maxStages, n + d * (big ? 5 : 1))))}
          />
          <text
            x={x(n) + (n > 22 ? -12 : 12)}
            y={y(p.timePerInst) - 12}
            textAnchor={n > 22 ? 'end' : 'start'}
            fontSize={fs}
            fontWeight="800"
            fill={ui.ink}
            className="fk-num"
          >
            {n} stages: {Math.round(p.timePerInst)} ps
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
