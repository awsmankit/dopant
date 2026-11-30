import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { WORKED, fmaxMHz, minPeriod } from './timingModel.js';
import { BarHandle, Flop, TimeAxis } from './parts.jsx';
import { COLORS, clamp, clockPath, mhz, ns, snap } from './format.js';

// Aha: the fastest clock is the sum of the path's delays, tcq + logic + setup (+ a margin), and
// f_max = 1 ÷ that. The flip-flops' share is paid even when the logic shrinks to nothing.

const BASE = WORKED.gates.reduce((s, g) => s + g, 0); // 0.75 ns
const T1 = 2.0;

export default function RegisterPathBudget() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [logic, setLogic] = useState(BASE);
  const T = minPeriod({ ...WORKED, logic });
  const f = fmaxMHz(T);
  const setL = (v) => setLogic(clamp(snap(v, 0.05), 0, 1.5));

  const W = narrow ? 380 : 720;
  const L = narrow ? 70 : 96;
  const x = linear([0, T1], [L, W - 18]);
  const fs = narrow ? 11 : 12;

  // schematic
  const ffW = 46;
  const sx0 = narrow ? 30 : 120;
  const sx1 = W - (narrow ? 30 : 120);
  const lx = (sx0 + sx1) / 2;
  const scale = BASE ? logic / BASE : 0;

  const yAxis = 132;
  const yClk = 146;
  const yBar = 206;
  const barH = 30;
  const H = yBar + barH + 92;

  const segs = [
    { key: 'tcq', label: 'clock-to-Q', short: 'tcq', d: WORKED.tcq, fill: COLORS.tcq, ink: '#fff' },
    ...WORKED.gates.map((g, i) => ({ key: `g${i}`, label: `gate ${i + 1}`, short: `g${i + 1}`, d: g * scale, fill: i % 2 ? COLORS.logic2 : COLORS.logic, ink: ui.ink })),
    { key: 'su', label: 'setup', short: 'su', d: WORKED.setup, fill: COLORS.setup, ink: ui.ink },
    { key: 'm', label: 'margin', short: 'm', d: WORKED.margin, fill: COLORS.margin, ink: ui.ink },
  ];
  let t = 0;
  const placed = segs.map((s) => {
    const o = { ...s, t0: t, t1: t + s.d };
    t += s.d;
    return o;
  });
  const logicEnd = WORKED.tcq + logic;

  return (
    <FigureFrame
      title="The clock edge is a deadline"
      kind="interactive"
      hint="Drag the orange bar at the end of the logic to make the logic slower or faster. The clock follows."
      caption="The next clock edge can come no sooner than clock-to-Q + logic + setup (plus a small margin). That sum is the shortest period, and the highest frequency is 1 ÷ that period. Even with no logic at all, the flip-flops alone need 0.50 ns."
      illustrative="the three gate delays are scaled together when you drag; the flip-flop numbers are the chapter's round example values."
      description={`Launch flip-flop FF1, logic of ${ns(logic)}, capture flip-flop FF2. Clock-to-Q ${ns(WORKED.tcq)}, setup ${ns(WORKED.setup)}, margin ${ns(WORKED.margin)}. Shortest period ${ns(T)}, so the highest clock frequency is ${mhz(f)}.`}
      controls={
        <>
          <Readout label="Logic delay" value={ns(logic)} />
          <Readout label="Shortest period" value={ns(T)} />
          <Readout label="Highest frequency" value={mhz(f)} tone="good" />
          <Button onClick={() => setLogic(BASE)}>Reset to 3 gates</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A register-to-register path and its delays on a time axis">
          {/* schematic: FF1 -> logic -> FF2, one clock to both */}
          <line x1={sx0 + ffW} x2={sx1} y1={42} y2={42} stroke={ui.ink} strokeWidth="2" />
          <path d={`M${sx0 - 14},84 H${sx1 - 14} M${sx0 - 14},84 V58 H${sx0} M${sx1 - 14},84 V58 H${sx1}`} fill="none" stroke={ui.ink2} strokeWidth="1.5" />
          <text x={sx0 - 14} y={100} fontSize="10" fill={ui.ink2}>one clock</text>
          <Flop x={sx0} y={18} label="FF1" sub="launch" fs={fs} />
          <Flop x={sx1} y={18} label="FF2" sub="capture" fs={fs} />
          <rect x={lx - 62} y={24} width={124} height={36} rx="16" fill={COLORS.logic} stroke={ui.ink} strokeWidth="1.5" />
          <text x={lx} y={40} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>logic</text>
          <text x={lx} y={54} textAnchor="middle" fontSize="10.5" fill={ui.ink} className="fk-num">{ns(logic)}</text>

          <TimeAxis x={x} t0={0} t1={T1} step={narrow ? 0.5 : 0.25} y={yAxis} y2={yBar + barH + 8} label="time after the clock edge (ns)" labelX={W - 18} />

          {/* the fastest clock: rising edges at 0 and T */}
          <text x={L - 8} y={yClk + 16} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>clock</text>
          <path d={clockPath(x, [0, T, 2 * T], T / 2, yClk, 22, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <line x1={x(T)} x2={x(T)} y1={yClk} y2={yBar + barH + 22} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={Math.min(x(T) + 6, W - 130)} y={yClk + 15} fontSize="11" fontWeight="800" fill={ui.accent}>next edge at {ns(T)}</text>

          {/* the budget bar */}
          <text x={L - 8} y={yBar + barH / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>delays</text>
          {placed.map((s) => (
            <g key={s.key}>
              <rect x={x(s.t0)} y={yBar} width={Math.max(0, x(s.t1) - x(s.t0))} height={barH} fill={s.fill} stroke="#fffaf0" strokeWidth="1" />
              {x(s.t1) - x(s.t0) > (narrow ? 22 : 30) && (
                <text x={(x(s.t0) + x(s.t1)) / 2} y={yBar + barH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={s.ink}>
                  {x(s.t1) - x(s.t0) > 64 ? s.label : s.short}
                </text>
              )}
            </g>
          ))}
          {/* labels under the bar: flip-flop share and logic share */}
          <path d={`M${x(WORKED.tcq)},${yBar + barH + 6} v6 H${x(logicEnd)} v-6`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />
          <text x={(x(WORKED.tcq) + x(logicEnd)) / 2} y={yBar + barH + 26} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>logic</text>
          <text x={L} y={H - 30} fontSize={narrow ? 11.5 : 13} fontWeight="800" fill={ui.ink} className="fk-num">
            {`T = 0.35 + ${logic.toFixed(2)} + 0.10 + 0.05 = ${T.toFixed(2)} ns`}
          </text>
          <text x={L} y={H - 10} fontSize={narrow ? 11.5 : 13} fontWeight="800" fill={ui.ok} className="fk-num">
            {`f = 1 ÷ ${T.toFixed(2)} ns = ${mhz(f)}`}
          </text>

          <DragHandle
            svgRef={svgRef}
            x={x(logicEnd)}
            y={yBar + barH / 2}
            axis="x"
            hitRadius={16}
            label="Logic delay"
            valueText={`${ns(logic)}, highest frequency ${mhz(f)}`}
            onDrag={(pt) => setL(x.invert(pt.x) - WORKED.tcq)}
            onStep={(dir, big) => setL(logic + dir * (big ? 0.25 : 0.05))}
          >
            <BarHandle h={barH + 4} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
