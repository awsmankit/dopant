import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { PATHS, PATHS_PERIOD, WORKED, fmaxMHz, pathReport } from './timingModel.js';
import { BarHandle, Bracket, TimeAxis } from './parts.jsx';
import { COLORS, clamp, clockPath, mhz, ns, signedNs, snap } from './format.js';

// Aha: slack = required − arrival for every path; the path with the least slack (the critical path)
// alone sets the clock. Drag the clock edge below 1.50 ns and E to F goes red first; speed up a
// path that is not critical and the limit does not move.

const T1 = 2.0;

export default function PathSlack() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [period, setPeriod] = useState(PATHS_PERIOD);
  const [logics, setLogics] = useState(PATHS.map((p) => p.logic));
  const paths = PATHS.map((p, i) => ({ ...p, logic: logics[i] }));
  const rep = pathReport(paths, period);
  const crit = rep.rows[rep.critical];
  const worst = crit.slack;

  const W = narrow ? 380 : 720;
  const L = narrow ? 62 : 92;
  const x = linear([0, T1], [L, W - 18]);
  const fs = narrow ? 11 : 12;
  const yAxis = 22;
  const yClk = 36;
  const y0 = 92;
  const gap = 64;
  const barH = 24;
  const H = y0 + PATHS.length * gap + 4;
  const reqX = x(period - WORKED.setup - WORKED.margin);

  const setP = (v) => setPeriod(clamp(snap(v, 0.05), 1.0, 1.95));
  const setLogic = (i, v) => setLogics((ls) => ls.map((l, k) => (k === i ? clamp(snap(v, 0.05), 0.05, 1.4) : l)));

  return (
    <FigureFrame
      title="Slack, and the path that sets the clock"
      kind="interactive"
      hint="Drag the orange clock edge left to shorten the period. Then drag the end of any path's logic."
      caption="Slack = the time the data is required minus the time it arrives. Negative slack is a timing violation. The path with the least slack is the critical path: it alone decides the highest clock frequency, so speeding up any other path changes nothing."
      illustrative="all four paths use the same flip-flops: clock-to-Q 0.35 ns, setup 0.10 ns and a 0.05 ns margin, the chapter's round example values."
      description={`Clock period ${ns(period)} (${mhz(fmaxMHz(period))}). ${rep.rows.map((r) => `${r.name}: logic ${ns(r.logic)}, arrives ${ns(r.arrival)}, required ${ns(r.required)}, slack ${signedNs(r.slack)}`).join('; ')}. Critical path ${crit.name}; the highest clock it allows is ${mhz(rep.fmaxMHz)} (period ${ns(rep.minPeriod)}).`}
      controls={
        <>
          <Readout label="Clock" value={`${ns(period)} = ${mhz(fmaxMHz(period))}`} />
          <Readout label={`Critical path (${crit.name})`} value={`${signedNs(worst)} ${worst >= 0 ? 'MET' : 'VIOLATED'}`} tone={worst >= 0 ? 'good' : 'bad'} />
          <Readout label="Highest clock" value={`${ns(rep.minPeriod)} = ${mhz(rep.fmaxMHz)}`} />
          <Button onClick={() => { setPeriod(PATHS_PERIOD); setLogics(PATHS.map((p) => p.logic)); }}>Reset to the chapter's paths</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four timing paths against one clock period, with their slack">
          <TimeAxis x={x} t0={0} t1={T1} step={narrow ? 0.5 : 0.25} y={yAxis} y2={H - 6} />
          <text x={L - 8} y={yClk + 16} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>clock</text>
          <path d={clockPath(x, [0, period], period / 2, yClk, 22, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <line x1={x(period)} x2={x(period)} y1={yClk} y2={H - 6} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1={reqX} x2={reqX} y1={y0 - 10} y2={H - 6} stroke={ui.ink} strokeWidth="1.2" />
          <text x={reqX - 4} y={y0 - 14} textAnchor="end" fontSize="10" fill={ui.ink}>required</text>

          {rep.rows.map((r, i) => {
            const y = y0 + i * gap;
            const isCrit = i === rep.critical;
            const ok = r.slack >= 0;
            return (
              <g key={r.name}>
                <text x={L - 8} y={y + barH / 2 + 1} textAnchor="end" fontSize={fs} fontWeight={isCrit ? 800 : 700} fill={isCrit ? ui.bad : ui.ink}>{narrow ? r.name.replace(' to ', '→') : r.name}</text>
                <text x={L - 8} y={y + barH / 2 + 14} textAnchor="end" fontSize="9.5" fill={isCrit ? ui.bad : ui.ink2}>{isCrit ? 'critical' : `${r.gates} gates`}</text>
                <rect x={x(0)} y={y} width={x(WORKED.tcq) - x(0)} height={barH} fill={COLORS.tcq} />
                {!narrow && <text x={(x(0) + x(WORKED.tcq)) / 2} y={y + barH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">tcq</text>}
                <rect x={x(WORKED.tcq)} y={y} width={x(r.arrival) - x(WORKED.tcq)} height={barH} fill={COLORS.logic} stroke={isCrit ? ui.bad : 'none'} strokeWidth="1.5" />
                <text x={(x(WORKED.tcq) + x(r.arrival)) / 2} y={y + barH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink} className="fk-num">{r.logic.toFixed(2)}</text>
                {/* margin then setup, ending at the clock edge */}
                <rect x={reqX} y={y} width={x(period - WORKED.setup) - reqX} height={barH} fill={COLORS.margin} opacity="0.8" />
                <rect x={x(period - WORKED.setup)} y={y} width={x(period) - x(period - WORKED.setup)} height={barH} fill={COLORS.setup} opacity="0.9" />
                <Bracket x1={x(r.arrival)} x2={reqX} y={y + barH + 12} ok={ok} size={narrow ? 10.5 : 11} label={`slack ${signedNs(r.slack)}`} />
                <DragHandle
                  svgRef={svgRef}
                  x={x(r.arrival)}
                  y={y + barH / 2}
                  axis="x"
                  hitRadius={14}
                  label={`Logic delay of path ${r.name}`}
                  valueText={`${ns(r.logic)}, slack ${signedNs(r.slack)}`}
                  onDrag={(pt) => setLogic(i, x.invert(pt.x) - WORKED.tcq)}
                  onStep={(dir) => setLogic(i, r.logic + dir * 0.05)}
                >
                  <BarHandle h={barH} />
                </DragHandle>
              </g>
            );
          })}
          {!narrow && <text x={x(period) + 6} y={y0 - 14} fontSize="10" fill={ui.ink2}>setup + margin</text>}

          <DragHandle
            svgRef={svgRef}
            x={x(period)}
            y={yClk + 11}
            axis="x"
            label="Clock period (the next clock edge)"
            valueText={`${ns(period)}, critical slack ${signedNs(worst)}`}
            onDrag={(pt) => setP(x.invert(pt.x))}
            onStep={(dir, big) => setP(period + dir * (big ? 0.25 : 0.05))}
          >
            <BarHandle h={26} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
