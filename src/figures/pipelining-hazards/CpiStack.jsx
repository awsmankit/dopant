import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SvgSwitch } from './parts.jsx';
import { useWidth } from './chartUtils.js';
import { cpiBreakdown, CPI_DEFAULTS, MIX, SINGLE_CYCLE_PS } from './perfModel.js';

// Aha: CPI is 1 plus the lost cycles per instruction, added up from the instruction mix, and the time
// per instruction is CPI × the clock period. The learner drags the ends of the two stall segments to
// change how often loads are used at once and how often branches are taken, and flips the branch policy.

const CPI_MAX = 1.7;
const pct = (v) => `${Math.round(v * 100)} %`;
const f2 = (v) => v.toFixed(2);

export default function CpiStack() {
  const [wrapRef, width] = useWidth(800);
  const svgRef = useRef(null);
  const [p, setP] = useState(CPI_DEFAULTS);
  const r = cpiBreakdown(p);

  const narrow = width < 560;
  const W = Math.max(320, Math.min(860, width));
  const left = narrow ? 10 : 24;
  const right = W - (narrow ? 14 : 30);
  const x = (cpi) => left + (cpi / CPI_MAX) * (right - left);
  const xPs = (ps) => left + (ps / SINGLE_CYCLE_PS) * (right - left);
  const fs = narrow ? 11 : 12.5;

  const barY = 74;
  const barH = narrow ? 40 : 46;
  const formulaY = barY + barH + (narrow ? 84 : 62);
  const timeY = formulaY + (narrow ? 52 : 40);
  const tBarH = narrow ? 22 : 24;
  const H = timeY + 2 * (tBarH + 22) + 10;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const fromX = (px) => ((px - left) / (right - left)) * CPI_MAX;
  const setLoad = (px) => setP({ ...p, loadUse: Math.round(clamp01((fromX(px) - 1) / (MIX.loads * 1)) * 20) / 20 });
  const setTaken = (px) => setP({ ...p, taken: Math.round(clamp01((fromX(px) - 1 - r.loadTerm) / (MIX.branches * 2)) * 20) / 20 });
  const step = (key) => (d) => setP({ ...p, [key]: Math.round(clamp01(p[key] + d * 0.05) * 100) / 100 });
  const predict = p.policy === 'predict';

  const segs = [
    { from: 0, to: 1, fill: '#e9d8bc', label: 'ideal: 1' },
    { from: 1, to: 1 + r.loadTerm, fill: ui.blue, label: 'load-use' },
    { from: 1 + r.loadTerm, to: r.cpi, fill: ui.accent, label: 'branches' },
  ];

  return (
    <FigureFrame
      title="Adding up the lost cycles"
      kind="interactive"
      hint="Drag the blue handle (loads used at once) and the orange one (branches taken). Then switch off the guess."
      caption={`CPI starts at 1 and every stall or flush cycle adds to it. With this mix, CPI = ${f2(r.cpi)}, so an instruction takes ${f2(r.cpi)} × ${r.tc} ps = ${Math.round(r.timePerInst)} ps on average: ${f2(r.speedup)} times faster than the single-cycle CPU, not ${f2(SINGLE_CYCLE_PS / r.tc)}.`}
      illustrative="an assumed mix of 20 % loads, 10 % stores, 50 % arithmetic and 20 % branches, not measured from any program."
      description={`CPI bar: ideal 1, plus load-use stalls ${f2(r.loadTerm)} (20 % loads × ${pct(p.loadUse)} used at once × 1 cycle), plus branch cycles ${f2(r.branchTerm)} (${predict ? `20 % branches × ${pct(p.taken)} taken × 2 cycles` : '20 % branches × 2 cycles, every branch waits'}), total ${f2(r.cpi)}. Time per instruction ${Math.round(r.timePerInst)} ps against ${SINGLE_CYCLE_PS} ps for the single-cycle CPU.`}
      controls={
        <>
          <Readout label="CPI" value={f2(r.cpi)} />
          <Readout label="Time per instruction" value={`${Math.round(r.timePerInst)} ps`} />
          <Readout label="Speedup" value={`${f2(r.speedup)}×`} tone="good" />
          <Button onClick={() => setP(CPI_DEFAULTS)}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="CPI as a stacked bar">
          <SvgSwitch x={narrow ? 8 : 10} y={8} on={predict} label="Guess not taken" onToggle={() => setP({ ...p, policy: predict ? 'stall' : 'predict' })} fs={narrow ? 12 : 13} />

          <text x={left} y={barY - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Cycles per instruction (CPI)
          </text>
          {[0, 0.5, 1, 1.5].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={barY - 4} y2={barY + barH + 4} stroke={ui.grid} />
              <text x={x(v)} y={barY + barH + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          {segs.map((s) =>
            s.to - s.from > 1e-9 ? (
              <rect key={s.label} x={x(s.from)} y={barY} width={x(s.to) - x(s.from)} height={barH} fill={s.fill} fillOpacity={s.from === 0 ? 1 : 0.75} stroke={ui.ink} strokeWidth="1" />
            ) : null,
          )}
          <text x={x(0.5)} y={barY + barH / 2 + 5} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
            1 cycle each, if nothing waits
          </text>
          {/* stall labels under the bar, pointing at their segments */}
          <g fontSize={fs - 0.5} fontWeight="700">
            <text x={x(1) - 4} y={barY + barH + 36} textAnchor="end" fill={ui.blue}>
              load-use +{f2(r.loadTerm)}
            </text>
            <text x={x(1 + r.loadTerm) + 4} y={barY + barH + 36} fill={ui.accent}>
              branches +{f2(r.branchTerm)}
            </text>
          </g>
          <text x={Math.min(x(r.cpi) + 8, right)} y={barY - 10} textAnchor={x(r.cpi) + 70 > right ? 'end' : 'start'} fontSize={fs + 1} fontWeight="800" fill={ui.ink} className="fk-num">
            = {f2(r.cpi)}
          </text>

          <DragHandle
            svgRef={svgRef}
            x={x(1 + r.loadTerm)}
            y={barY + barH}
            axis="x"
            label="Share of loads followed at once by their use"
            valueText={pct(p.loadUse)}
            onDrag={(q) => setLoad(q.x)}
            onStep={step('loadUse')}
          >
            <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
            <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          {predict && (
            <DragHandle svgRef={svgRef} x={x(r.cpi)} y={barY} axis="x" label="Share of branches taken" valueText={pct(p.taken)} onDrag={(q) => setTaken(q.x)} onStep={step('taken')} />
          )}

          {/* the arithmetic, live */}
          <g fontSize={fs} fill={ui.ink} className="fk-num">
            <text x={left} y={formulaY - (narrow ? 18 : 0)}>
              <tspan fill={ui.blue} fontWeight="700">loads 20 % × {pct(p.loadUse)} used at once × 1</tspan>
              {narrow ? '' : ' + '}
              {!narrow && (
                <tspan fill={ui.accent} fontWeight="700">
                  {predict ? `branches 20 % × ${pct(p.taken)} taken × 2` : 'branches 20 % × 2 (all wait)'}
                </tspan>
              )}
            </text>
            {narrow && (
              <text x={left} y={formulaY}>
                <tspan fill={ui.accent} fontWeight="700">
                  + {predict ? `branches 20 % × ${pct(p.taken)} taken × 2` : 'branches 20 % × 2 (all wait)'}
                </tspan>
              </text>
            )}
          </g>

          {/* time per instruction against the single-cycle CPU */}
          <text x={left} y={timeY - 8} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Time per instruction
          </text>
          {[
            { label: `single-cycle: ${SINGLE_CYCLE_PS} ps`, ps: SINGLE_CYCLE_PS, fill: '#e9d8bc' },
            { label: `pipelined: ${f2(r.cpi)} × ${r.tc} = ${Math.round(r.timePerInst)} ps`, ps: r.timePerInst, fill: ui.ok },
          ].map((b, i) => {
            const y = timeY + i * (tBarH + 20);
            return (
              <g key={b.label}>
                <rect x={left} y={y} width={xPs(b.ps) - left} height={tBarH} rx={3} fill={b.fill} fillOpacity={i ? 0.35 : 1} stroke={ui.ink2} />
                <text x={left + 6} y={y + tBarH / 2 + 4.5} fontSize={fs} fontWeight="700" fill={ui.ink}>
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
