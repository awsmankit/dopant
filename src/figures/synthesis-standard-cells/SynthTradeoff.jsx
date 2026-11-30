import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { FLOP_AREA, RUNS, paretoRuns, pickRun } from './synthModel.js';
import { fmtNum } from './helpers.js';

// Aha: each dot is a real netlist of the same RTL. As the logic budget shrinks, the smallest netlist
// that fits gets bigger, faster than the delay falls; flip-flop area never changes; below 1.91 ns no
// run fits at all, and only an RTL change (such as a pipeline stage) would help.

const D0 = 1800;
const D1 = 3300;
const A0 = 700;
const A1 = 1400;
const pareto = new Set(paretoRuns());
const runName = (r) => (r.target ? `target ${fmtNum(r.target, 0)} ps` : 'area script');

export default function SynthTradeoff() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [budget, setBudget] = useState(3300);
  const pick = pickRun(budget);

  const W = narrow ? 380 : 720;
  const L = narrow ? 50 : 70;
  const R = W - (narrow ? 14 : 24);
  const top = 24;
  const bot = narrow ? 230 : 250;
  const x = linear([D0, D1], [L, R]);
  const y = linear([A0, A1], [bot, top]);
  const barY = bot + 62;
  const bx = linear([0, A1], [L, R]);
  const H = barY + 58;
  const fs = narrow ? 10 : 11.5;

  const setB = (v) => setBudget(Math.round(Math.min(D1, Math.max(D0, v)) / 10) * 10);

  return (
    <FigureFrame
      title="Tighter target, bigger netlist"
      kind="interactive"
      hint="Drag the orange budget line left: the ringed dot is the smallest netlist fast enough for it."
      caption="Each dot is one real synthesis run of the same 4-bit multiply-accumulate with the SKY130 library, asked for a different delay. Cutting the delay from 3.18 to 1.91 ns costs 53 % more area and about 50 % more leakage; the 12 flip-flops stay the same. Below 1.91 ns no run fits: only a change to the RTL helps."
      illustrative="delays are ABC's own estimates from the Liberty tables, with no wires, inputs driven by inv_2 and 10 fF on each output; real timing comes after placement and routing."
      description={`Twelve Yosys and ABC runs of mac4. ${RUNS.map((r) => `${runName(r)}: ${fmtNum(r.delayPs / 1000, 2)} ns, ${fmtNum(r.area, 1)} µm²`).join('; ')}. Logic budget ${fmtNum(budget / 1000, 2)} ns: ${pick ? `smallest fitting netlist is the ${runName(pick)} run, ${fmtNum(pick.area, 1)} µm², ${pick.cells} cells` : 'no run is fast enough'}.`}
      controls={
        pick ? (
          <>
            <Readout label="Chosen netlist" value={runName(pick)} />
            <Readout label="Cells (upsized)" value={`${pick.cells} (${pick.upsized})`} />
            <Readout label="Leakage" value={`${pick.leakNw.toFixed(3)} nW`} />
          </>
        ) : (
          <Readout label="Chosen netlist" value="none fits: change the RTL" tone="bad" />
        )
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Area against delay for twelve synthesis runs, with a draggable logic budget">
          {/* axes and grid */}
          {[2000, 2500, 3000].map((d) => (
            <g key={d}>
              <line x1={x(d)} x2={x(d)} y1={top} y2={bot} stroke={ui.grid} />
              <text x={x(d)} y={bot + 16} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{(d / 1000).toFixed(1)} ns</text>
            </g>
          ))}
          {[800, 1000, 1200, 1400].map((a) => (
            <g key={a}>
              <line x1={L} x2={R} y1={y(a)} y2={y(a)} stroke={ui.grid} />
              <text x={L - 6} y={y(a) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>{fmtNum(a, 0)}</text>
            </g>
          ))}
          <line x1={L} x2={R} y1={bot} y2={bot} stroke={ui.ink} />
          <line x1={L} x2={L} y1={top} y2={bot} stroke={ui.ink} />
          <text x={(L + R) / 2} y={bot + 32} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>logic delay estimated by synthesis</text>
          <text transform={`translate(${narrow ? 12 : 18} ${(top + bot) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>area (µm²)</text>

          <g fontSize={fs - 1} fill={ui.ink2}>
            <circle cx={L + 10} cy={bot - 30} r="5" fill={ui.blue} />
            <text x={L + 20} y={bot - 26}>{narrow ? 'best trade-offs' : 'no other run is both faster and smaller'}</text>
            <circle cx={L + 10} cy={bot - 14} r="5" fill="#8aa0c0" />
            <text x={L + 20} y={bot - 10}>{narrow ? 'beaten by another run' : 'another run is faster and smaller'}</text>
          </g>
          {/* too slow region */}
          <rect x={x(budget)} y={top} width={R - x(budget)} height={bot - top} fill={ui.ink} opacity="0.07" />
          {R - x(budget) > 90 && (
            <text x={(x(budget) + R) / 2} y={top + 16} textAnchor="middle" fontSize={fs} fill={ui.ink2}>too slow</text>
          )}

          {/* runs */}
          {RUNS.map((r) => {
            const fits = r.delayPs <= budget;
            const isPick = pick === r;
            return (
              <g key={r.target ?? 'area'}>
                <circle cx={x(r.delayPs)} cy={y(r.area)} r={narrow ? 5 : 6} fill={fits ? (pareto.has(r) ? ui.blue : '#8aa0c0') : '#c9b9a0'} stroke="#fff" strokeWidth="1.5" />
                {isPick && <circle cx={x(r.delayPs)} cy={y(r.area)} r={narrow ? 10 : 12} fill="none" stroke={ui.accent} strokeWidth="3" />}
              </g>
            );
          })}
          {pick && (
            <text
              x={x(pick.delayPs) + (x(pick.delayPs) > (L + R) / 2 ? -16 : 16)}
              y={y(pick.area) - 12}
              textAnchor={x(pick.delayPs) > (L + R) / 2 ? 'end' : 'start'}
              fontSize={fs}
              fontWeight="800"
              fill={ui.accent}
            >
              {fmtNum(pick.area, 1)} µm², {fmtNum(pick.delayPs / 1000, 2)} ns
            </text>
          )}

          {/* the budget line */}
          <line x1={x(budget)} x2={x(budget)} y1={top - 6} y2={bot} stroke={ui.accent} strokeWidth="2.5" />
          <text x={x(budget) + (x(budget) > R - 110 ? -8 : 8)} y={bot - 8} textAnchor={x(budget) > R - 110 ? 'end' : 'start'} fontSize={fs} fontWeight="800" fill={ui.accent}>
            budget {fmtNum(budget / 1000, 2)} ns
          </text>
          <DragHandle
            svgRef={svgRef}
            x={x(budget)}
            y={(top + bot) / 2}
            axis="x"
            label="Logic budget"
            valueText={`${fmtNum(budget / 1000, 2)} ns: ${pick ? `${runName(pick)}, ${fmtNum(pick.area, 1)} µm²` : 'no netlist fits'}`}
            onDrag={(p) => setB(x.invert(p.x))}
            onStep={(d, big) => setB(budget + d * (big ? 200 : 20))}
          />

          {/* area split of the chosen netlist */}
          <text x={L} y={barY - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            {pick ? `Area of the chosen netlist: ${fmtNum(pick.area, 1)} µm²` : 'No netlist is fast enough: pipeline or simplify the RTL'}
          </text>
          {pick ? (
            <g>
              <rect x={bx(0)} y={barY} width={bx(FLOP_AREA) - bx(0)} height={24} fill="#6a4a33" />
              <rect x={bx(FLOP_AREA)} y={barY} width={bx(pick.area) - bx(FLOP_AREA)} height={24} fill={ui.accent} />
              <text x={bx(FLOP_AREA / 2)} y={barY + 16} textAnchor="middle" fontSize={fs - 0.5} fontWeight="700" fill="#fff">{narrow ? '12 flops' : '12 flip-flops 240.2'}</text>
              <text x={(bx(FLOP_AREA) + bx(pick.area)) / 2} y={barY + 16} textAnchor="middle" fontSize={fs - 0.5} fontWeight="700" fill="#fff">logic {fmtNum(pick.area - FLOP_AREA, 1)}</text>
            </g>
          ) : (
            <rect x={bx(0)} y={barY} width={bx(A1) - bx(0)} height={24} fill="none" stroke={ui.bad} strokeWidth="2" strokeDasharray="5 4" />
          )}
          <line x1={bx(0)} x2={bx(A1)} y1={barY + 30} y2={barY + 30} stroke={ui.ink2} />
          {[0, 700, 1400].map((a) => (
            <text key={a} x={bx(a)} y={barY + 44} textAnchor={a === 0 ? 'start' : a === A1 ? 'end' : 'middle'} fontSize={fs - 1} fill={ui.ink2}>{fmtNum(a, 0)} µm²</text>
          ))}
        </svg>
      </div>
    </FigureFrame>
  );
}
