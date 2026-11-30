import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useWidth } from './useWidth.js';
import { mispredictCpi, COST } from './branchModel.js';

// Instructions per cycle of an illustrative 6-wide core against the share of branches it guesses
// wrong. The learner drags the dot along the curve; a bar below splits the time for 100 instructions
// into useful cycles and cycles lost to flushes.

const MAXRATE = 0.1;
const PENALTIES = [5, 15, 25];

export default function MispredictCost() {
  const svgRef = useRef(null);
  const [wrapRef, px] = useWidth();
  const narrow = px < 560;
  const W = narrow ? 360 : 640;
  const fs = narrow ? 12 : 13;
  const [rate, setRate] = useState(0.05);
  const [penalty, setPenalty] = useState(COST.penalty);
  const params = { ...COST, penalty };
  const r = mispredictCpi(rate, params);

  const M = { l: narrow ? 44 : 60, r: narrow ? 14 : 30, t: 26, b: 44 };
  const plotH = narrow ? 210 : 250;
  const xs = linear([0, MAXRATE], [M.l, W - M.r]);
  const ys = linear([0, COST.width], [M.t + plotH - M.b, M.t]);
  const pts = [];
  for (let k = 0; k <= 100; k++) {
    const m = (k / 100) * MAXRATE;
    pts.push(`${xs(m).toFixed(1)},${ys(mispredictCpi(m, params).ipc).toFixed(1)}`);
  }

  // stacked bar: cycles for 100 instructions
  const barY = M.t + plotH + 26;
  const barH = 26;
  const bs = linear([0, 70], [M.l, W - M.r]);
  const useful = 100 * r.ideal;
  const lost = 100 * r.flush;
  const H = barY + barH + 34;

  const setR = (m) => setRate(Math.max(0, Math.min(MAXRATE, Math.round(m * 1000) / 1000)));
  const pct = (v) => `${(v * 100).toFixed(1)} %`;

  return (
    <FigureFrame
      title="A few wrong guesses cost a wide core half its speed"
      kind="interactive"
      hint="Drag the orange dot along the curve to change how many branches the predictor gets wrong."
      caption="Every wrong guess throws away the work fetched after the branch. On a core that could finish 6 instructions per cycle, getting 5 % of branches wrong spends almost half of all cycles on flushes."
      illustrative="a 6-wide core, 20 % of instructions are branches, and each wrong guess costs a fixed penalty (15 cycles unless you pick another). Real penalties vary with the design and the program."
      description={`At ${pct(rate)} of branches mispredicted and a ${penalty}-cycle penalty, cycles per instruction are ${r.ideal.toFixed(3)} + ${r.flush.toFixed(3)} = ${r.cpi.toFixed(3)}, so the core finishes ${r.ipc.toFixed(2)} instructions per cycle instead of 6. ${pct(r.lostShare)} of the time goes to flushes.`}
      controls={
        <>
          <Readout label="Branches guessed wrong" value={pct(rate)} />
          <Readout label="Instructions per cycle" value={`${r.ipc.toFixed(2)} of 6`} tone={r.ipc >= 4.5 ? 'good' : r.ipc < 3 ? 'bad' : undefined} />
          <Readout label="Time lost to flushes" value={pct(r.lostShare)} />
          <Segmented label="Penalty per wrong guess" value={penalty} onChange={setPenalty} options={PENALTIES.map((p) => ({ value: p, label: `${p} cycles` }))} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instructions per cycle against misprediction rate" style={{ userSelect: 'none' }}>
          {[0, 2, 4, 6].map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          {[0, 0.02, 0.04, 0.06, 0.08, 0.1].map((v) => (
            <text key={`x${v}`} x={xs(v)} y={ys(0) + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{Math.round(v * 100)} %</text>
          ))}
          <text x={(M.l + W - M.r) / 2} y={ys(0) + 35} textAnchor="middle" fontSize={fs} fill={ui.ink}>branches guessed wrong</text>
          <text x={M.l - 8} y={M.t - 10} fontSize={fs} fill={ui.ink}>instructions per cycle</text>
          <text x={W - M.r} y={ys(6) - 5} textAnchor="end" fontSize={fs - 1} fill={ui.ok}>perfect guessing: 6</text>

          <polyline points={pts.join(' ')} fill="none" stroke={ui.ink} strokeWidth="2.5" />
          <line x1={xs(rate)} x2={xs(rate)} y1={ys(r.ipc)} y2={ys(0)} stroke={ui.accent} strokeDasharray="4 3" />
          <DragHandle
            svgRef={svgRef}
            x={xs(rate)}
            y={ys(r.ipc)}
            axis="x"
            label="Share of branches guessed wrong"
            valueText={pct(rate)}
            onDrag={({ x }) => setR(xs.invert(x))}
            onStep={(dir, big) => setR(rate + dir * (big ? 0.01 : 0.002))}
          />
          <text x={xs(rate) + (rate > 0.07 ? -12 : 12)} y={ys(r.ipc) - 12} textAnchor={rate > 0.07 ? 'end' : 'start'} fontSize={fs} fontWeight="800" fill={ui.accent}>
            {r.ipc.toFixed(2)} per cycle
          </text>

          {/* time for 100 instructions */}
          <text x={M.l} y={barY - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>Cycles to run 100 instructions</text>
          <rect x={bs(0)} y={barY} width={bs(useful) - bs(0)} height={barH} fill={ui.ok} opacity="0.85" />
          <rect x={bs(useful)} y={barY} width={Math.max(0, bs(useful + lost) - bs(useful))} height={barH} fill={ui.bad} opacity="0.8" />
          <text x={bs(0) + 6} y={barY + barH / 2 + 5} fontSize={fs - 1} fontWeight="700" fill="#fff">{useful.toFixed(1)}</text>
          {lost > 4 && (
            <text x={bs(useful) + 6} y={barY + barH / 2 + 5} fontSize={fs - 1} fontWeight="700" fill="#fff">{lost.toFixed(1)}</text>
          )}
          <text x={bs(0)} y={barY + barH + 18} fontSize={fs - 1} fill={ui.ok} fontWeight="700">useful work</text>
          <text x={W - M.r} y={barY + barH + 18} textAnchor="end" fontSize={fs - 1} fill={ui.bad} fontWeight="700">lost to flushes</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
