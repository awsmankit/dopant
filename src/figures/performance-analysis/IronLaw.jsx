import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { cycles, execTime, MACHINES } from './perfModel.js';

// Aha: run time is instructions × CPI × clock period. The rectangle's area is the number of cycles;
// the clock sets how long each cycle lasts. Machine B has the slower clock and still wins, because its
// rectangle is smaller by more than its cycles are longer.

const I_MIN = 5; // tenths of a billion instructions
const I_MAX = 15;
const C_MIN = 5; // tenths of a cycle
const C_MAX = 20;
const F_MIN = 10; // tenths of a GHz
const F_MAX = 50;
const T_MAX = 1.2; // seconds shown on the time bar

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const preset = (m) => ({ i: Math.round(m.instructions / 1e8), c: Math.round(m.cpi * 10), f: Math.round(m.clockHz / 1e8) });

export default function IronLaw() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [st, setSt] = useState(preset(MACHINES.A));
  const instr = st.i / 10; // billions
  const cpi = st.c / 10;
  const ghz = st.f / 10;
  const periodNs = 1 / ghz;
  const cyc = cycles(instr, cpi); // billions
  const time = execTime(instr * 1e9, cpi, ghz * 1e9);
  const tA = execTime(MACHINES.A.instructions, MACHINES.A.cpi, MACHINES.A.clockHz);
  const tB = execTime(MACHINES.B.instructions, MACHINES.B.cpi, MACHINES.B.clockHz);

  const W = narrow ? 380 : 700;
  const fs = narrow ? 14 : 13;
  // Panel 1: the cycles rectangle.
  const R = narrow ? { l: 52, t: 30, w: 300, h: 170 } : { l: 60, t: 30, w: 290, h: 190 };
  const xs = linear([0, I_MAX / 10], [R.l, R.l + R.w]);
  const ys = linear([0, C_MAX / 10], [R.t + R.h, R.t]);
  // Panel 2: the clock.
  const K = narrow ? { l: 20, t: R.t + R.h + 76, w: 340, h: 46 } : { l: 410, t: 70, w: 270, h: 50 };
  const WINDOW = 2; // ns of clock drawn
  const ks = linear([0, WINDOW], [K.l, K.l + K.w]);
  // Panel 3: the time bar.
  const B = narrow ? { l: 20, t: K.t + K.h + 92, w: 340 } : { l: 60, t: R.t + R.h + 92, w: 620 };
  const ts = linear([0, T_MAX], [B.l, B.l + B.w]);
  const H = B.t + 66;

  // Square wave: rises at 0, T, 2T ..., high for half a period.
  const wave = [];
  for (let t0 = 0; t0 < WINDOW - 1e-9; t0 += periodNs) {
    const tm = Math.min(WINDOW, t0 + periodNs / 2);
    const t1 = Math.min(WINDOW, t0 + periodNs);
    wave.push(`${ks(t0)},${K.t + K.h} ${ks(t0)},${K.t} ${ks(tm)},${K.t} ${ks(tm)},${K.t + K.h} ${ks(t1)},${K.t + K.h}`);
  }

  const timeEnd = ts(Math.min(time, T_MAX));
  const over = time > T_MAX;
  const fmtT = (t) => `${t.toFixed(2)} s`;
  const fmtB = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(Number(v.toFixed(2))));

  return (
    <FigureFrame
      title="Time is three numbers multiplied"
      kind="interactive"
      hint="Drag the right edge of the rectangle (instructions), its top edge (CPI), and the clock's second rising edge (clock period). Then press Machine B."
      caption="The rectangle's area is the number of clock cycles; the clock sets how long each one lasts. Machine B has the slower clock but needs fewer cycles, so it finishes first."
      illustrative="the instruction count is the same program on both machines, as in the chapter's example; real machines with different instruction sets would also run different numbers of instructions."
      description={`${fmtB(instr)} billion instructions × CPI ${cpi.toFixed(1)} = ${cyc.toFixed(2)} billion cycles. At ${ghz.toFixed(1)} GHz one cycle lasts ${periodNs.toFixed(3)} ns, so the run takes ${time.toFixed(3)} s. For comparison, machine A (3 GHz, CPI 1.2) takes 0.40 s and machine B (2.5 GHz, CPI 0.9) takes 0.36 s for 1 billion instructions.`}
      controls={
        <>
          <Button onClick={() => setSt(preset(MACHINES.A))}>Machine A: 3 GHz, CPI 1.2</Button>
          <Button onClick={() => setSt(preset(MACHINES.B))}>Machine B: 2.5 GHz, CPI 0.9</Button>
          <Readout label="Run time" value={fmtT(time)} tone={time < tA - 1e-9 ? 'good' : time > tA + 1e-9 ? 'bad' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instructions times CPI times clock period">
          <defs>
            <pattern id="ironlaw-grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M10,0 L0,0 0,10" fill="none" stroke={ui.accent} strokeOpacity="0.25" strokeWidth="1" />
            </pattern>
          </defs>
          {/* Panel 1: cycles = instructions × CPI */}
          <text x={R.l - 40} y={16} fontSize={fs} fontWeight="800" fill={ui.ink}>
            1 · cycles = instructions × CPI
          </text>
          {[0, 0.5, 1, 1.5, 2].map((v) => (
            <g key={`c${v}`}>
              <line x1={R.l} x2={R.l + R.w} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={R.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          {[0, 0.5, 1, 1.5].map((v) => (
            <text key={`i${v}`} x={xs(v)} y={R.t + R.h + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
          ))}
          <text x={R.l + R.w / 2} y={R.t + R.h + 34} textAnchor="middle" fontSize={fs} fill={ui.ink}>instructions (billions)</text>
          <text x={R.l - 34} y={R.t + R.h / 2} textAnchor="middle" fontSize={fs} fill={ui.ink} transform={`rotate(-90 ${R.l - 34} ${R.t + R.h / 2})`}>CPI</text>
          <rect x={xs(0)} y={ys(cpi)} width={xs(instr) - xs(0)} height={ys(0) - ys(cpi)} fill={ui.accentSoft} fillOpacity="0.28" stroke={ui.accent} strokeWidth="2" />
          <rect x={xs(0)} y={ys(cpi)} width={xs(instr) - xs(0)} height={ys(0) - ys(cpi)} fill="url(#ironlaw-grid)" />
          <text x={(xs(0) + xs(instr)) / 2} y={(ys(cpi) + ys(0)) / 2 - 4} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {cyc.toFixed(2)} billion
          </text>
          <text x={(xs(0) + xs(instr)) / 2} y={(ys(cpi) + ys(0)) / 2 + 14} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            cycles
          </text>
          <DragHandle
            svgRef={svgRef}
            x={xs(instr)}
            y={(ys(cpi) + ys(0)) / 2}
            axis="x"
            label="Instruction count"
            valueText={`${fmtB(instr)} billion instructions`}
            onDrag={({ x }) => setSt((s) => ({ ...s, i: clamp(xs.invert(x) * 10, I_MIN, I_MAX) }))}
            onStep={(d) => setSt((s) => ({ ...s, i: clamp(s.i + d, I_MIN, I_MAX) }))}
          >
            <rect x={-6} y={-18} width={12} height={36} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={(xs(0) + xs(instr)) / 2 + 40}
            y={ys(cpi)}
            axis="y"
            label="Cycles per instruction"
            valueText={`CPI ${cpi.toFixed(1)}`}
            onDrag={({ y }) => setSt((s) => ({ ...s, c: clamp(ys.invert(y) * 10, C_MIN, C_MAX) }))}
            onStep={(d) => setSt((s) => ({ ...s, c: clamp(s.c + d, C_MIN, C_MAX) }))}
          >
            <rect x={-18} y={-6} width={36} height={12} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          <text x={xs(instr) + 12} y={ys(cpi) - 6} fontSize={fs} fontWeight="700" fill={ui.accent}>
            {fmtB(instr)} bn × {cpi.toFixed(1)}
          </text>

          {/* Panel 2: the clock */}
          <text x={K.l} y={K.t - 28} fontSize={fs} fontWeight="800" fill={ui.ink}>
            2 · each cycle lasts one clock period
          </text>
          <polyline points={wave.join(' ')} fill="none" stroke={ui.ink} strokeWidth="2" />
          <line x1={ks(0)} x2={ks(periodNs)} y1={K.t - 10} y2={K.t - 10} stroke={ui.accent} strokeWidth="2" />
          <line x1={ks(0)} x2={ks(0)} y1={K.t - 15} y2={K.t - 5} stroke={ui.accent} strokeWidth="2" />
          <text x={ks(periodNs) + 8} y={K.t - 6} fontSize={fs} fontWeight="700" fill={ui.accent}>
            {periodNs.toFixed(3)} ns = {ghz.toFixed(1)} GHz
          </text>
          <text x={K.l + K.w} y={K.t + K.h + 18} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>2 ns of clock</text>
          <DragHandle
            svgRef={svgRef}
            x={ks(periodNs)}
            y={K.t + K.h / 2}
            axis="x"
            label="Clock period"
            valueText={`${periodNs.toFixed(3)} ns, ${ghz.toFixed(1)} GHz`}
            onDrag={({ x }) => {
              const t = Math.max(0.2, Math.min(1, ks.invert(x)));
              setSt((s) => ({ ...s, f: clamp(10 / t, F_MIN, F_MAX) }));
            }}
            onStep={(d) => setSt((s) => ({ ...s, f: clamp(s.f - d, F_MIN, F_MAX) }))}
          >
            <circle r="11" fill={ui.accent} opacity="0.22" />
            <circle r="7" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>

          {/* Panel 3: time */}
          <text x={B.l} y={B.t - 34} fontSize={fs} fontWeight="800" fill={ui.ink}>
            3 · time = cycles × period
          </text>
          <text x={B.l} y={B.t - 14} fontSize={fs} fill={ui.ink}>
            {cyc.toFixed(2)} billion × {periodNs.toFixed(3)} ns = <tspan fontWeight="800">{fmtT(time)}</tspan>
          </text>
          <rect x={B.l} y={B.t} width={B.w} height={22} fill={ui.grid} opacity="0.5" />
          <rect x={B.l} y={B.t} width={timeEnd - B.l} height={22} fill={ui.accent} />
          {over && <path d={`M${timeEnd - 10},${B.t - 2} L${timeEnd + 2},${B.t + 11} L${timeEnd - 10},${B.t + 24}`} fill="none" stroke={ui.ink} strokeWidth="2" />}
          {[
            ['A', tA, 1],
            ['B', tB, -1],
          ].map(([n, t, side]) => (
            <g key={n}>
              <line x1={ts(t)} x2={ts(t)} y1={B.t - 4} y2={B.t + 28} stroke={ui.ink} strokeWidth="1.5" strokeDasharray="3 2" />
              <text x={ts(t) + side * 4} y={B.t + 42} textAnchor={side < 0 ? 'end' : 'start'} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
                {n} {t.toFixed(2)}
              </text>
            </g>
          ))}
          {[0, T_MAX].map((v) => (
            <text key={v} x={ts(v)} y={B.t + 42} textAnchor={v === 0 ? 'start' : 'end'} fontSize={fs - 1} fill={ui.ink2}>
              {v} s
            </text>
          ))}
        </svg>
      </div>
    </FigureFrame>
  );
}
