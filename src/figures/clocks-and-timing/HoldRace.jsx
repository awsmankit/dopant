import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { HOLD, holdSlack } from './timingModel.js';
import { BarHandle, Bracket, TimeAxis } from './parts.jsx';
import { COLORS, clamp, clockPath, ns, signedNs, snap } from './format.js';

// Aha: hold is a race at ONE clock edge. The new data from FF1 must not reach FF2 before FF2's own
// (late) edge plus its hold time. The clock period is nowhere in that check: dragging it changes
// nothing. Adding delay to the short path (a hold buffer) is the fix.

const T_WHOLE = 2.0;
const Z1 = 0.7; // zoomed axis: 0 .. 0.7 ns around the edge
const PERIOD0 = 1.6;

export default function HoldRace() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [p, setP] = useState({ ...HOLD, period: PERIOD0 });
  const set = (patch) => setP((q) => ({ ...q, ...patch }));
  const h = holdSlack(p);
  const ok = h.slack >= 0;

  const W = narrow ? 380 : 720;
  const L = narrow ? 74 : 112;
  const R = W - 18;
  const xw = linear([0, T_WHOLE], [L, R]);
  const x = linear([0, Z1], [L, R]);
  const fs = narrow ? 11 : 12;

  // layout
  const yWAxis = 20;
  const yW = 34;
  const yZAxis = 112;
  const yLaunch = 126;
  const yCap = 172;
  const yD = 226;
  const yBar = 280;
  const barH = 22;
  const H = yBar + barH + 36;

  const arrivalX = x(h.arrival);
  const dY = yD + 4;
  const dH = 22;

  return (
    <FigureFrame
      title="Hold: the new data must not arrive too early"
      kind="interactive"
      hint="Drag FF2's clock edge later (skew), then drag the buffer bar to add delay. Try the period handle at the top too."
      caption="At one clock edge, FF1 sends new data while FF2 is still taking the old value. If FF2's clock arrives late (skew), the new data can arrive inside FF2's hold time and overwrite the old value. The clock period is not part of this race, so slowing the clock never fixes it; extra delay on the short path does."
      illustrative="clock-to-Q 0.25 ns, 0.05 ns of logic and a 0.04 ns hold time are the chapter's round example values."
      description={`Short path: clock-to-Q ${ns(p.tcqMin)} plus ${ns(p.logicMin)} of logic, so the new data arrives at ${ns(h.arrival)}. FF2's clock arrives ${ns(p.skew)} late and it needs the old data held ${ns(p.hold)} after that, until ${ns(h.required)}. Hold slack ${signedNs(h.slack)}, ${ok ? 'met' : 'violated'}. Clock period ${ns(p.period)}, which does not change the hold slack.`}
      controls={
        <>
          <Readout label="Hold slack" value={`${signedNs(h.slack)} ${ok ? 'MET' : 'VIOLATED'}`} tone={ok ? 'good' : 'bad'} />
          <Readout label="Skew (FF2 clock late by)" value={ns(p.skew)} />
          <Readout label="Clock period" value={`${ns(p.period)} (no effect)`} />
          <Button onClick={() => setP({ ...HOLD, period: PERIOD0 })}>Reset</Button>
          <Button onClick={() => set({ skew: 0.4, logicMin: HOLD.logicMin })}>Chapter case: skew 0.40 ns</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Hold check on a short path, with a zoomed view around one clock edge">
          {/* whole cycle strip */}
          <TimeAxis x={xw} t0={0} t1={T_WHOLE} step={0.5} y={yWAxis} y2={yW + 26} />
          <text x={L - 8} y={yW + 12} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>clock</text>
          <text x={L - 8} y={yW + 25} textAnchor="end" fontSize="9.5" fill={ui.ink2}>whole cycle</text>
          <path d={clockPath(xw, [0, p.period], p.period / 2, yW, 20, 0, T_WHOLE)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <rect x={xw(0)} y={yW - 6} width={xw(Z1) - xw(0)} height={32} fill="none" stroke={ui.accent} strokeWidth="1.4" strokeDasharray="4 3" />
          <path d={`M${xw(0)},${yW + 26} L${L},${yZAxis - 16} M${xw(Z1)},${yW + 26} L${R},${yZAxis - 16}`} stroke={ui.accent} strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
          <text x={xw(p.period) > W - 110 ? xw(p.period) - 10 : xw(p.period) + 10} textAnchor={xw(p.period) > W - 110 ? 'end' : 'start'} y={yW + 16} fontSize="10.5" fontWeight="700" fill={ui.accent}>period {ns(p.period)}</text>
          <DragHandle
            svgRef={svgRef}
            x={xw(p.period)}
            y={yW + 10}
            axis="x"
            label="Clock period"
            valueText={`${ns(p.period)}; hold slack stays ${signedNs(h.slack)}`}
            onDrag={(pt) => set({ period: clamp(snap(xw.invert(pt.x), 0.05), 0.8, 1.95) })}
            onStep={(dir) => set({ period: clamp(snap(p.period + dir * 0.05, 0.05), 0.8, 1.95) })}
          >
            <BarHandle h={22} />
          </DragHandle>

          {/* zoomed view */}
          <TimeAxis x={x} t0={0} t1={Z1} step={narrow ? 0.2 : 0.1} y={yZAxis} y2={H - 8} />
          <text x={R} y={yZAxis - 14} textAnchor="end" fontSize="10" fill={ui.ink2}>zoom: the first 0.7 ns after the edge</text>

          <text x={L - 8} y={yLaunch + 14} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>FF1 clock</text>
          <path d={clockPath(x, [0], 10, yLaunch, 20, 0, Z1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <text x={L - 8} y={yCap + 14} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>FF2 clock</text>
          <path d={clockPath(x, [p.skew], 10, yCap, 20, 0, Z1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <text x={Math.min(x(p.skew) + 10, W - 120)} y={yCap - 4} fontSize="10.5" fontWeight="700" fill={ui.accent}>skew {ns(p.skew)}</text>

          {/* FF2's D input: old value until the new data arrives */}
          <text x={L - 8} y={dY + 11} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>FF2 input</text>
          <text x={L - 8} y={dY + 24} textAnchor="end" fontSize="9.5" fill={ui.ink2}>(D)</text>
          <rect x={x(p.skew)} y={yD - 6} width={Math.max(2, x(h.required) - x(p.skew))} height={dH + 16} fill={ui.accent} opacity="0.28" />
          {!narrow && <text x={x(h.required) + 4} y={yD - 8} fontSize="10" fill={ui.ink2}>hold time {ns(p.hold)}: keep the old value</text>}
          <rect x={L} y={dY} width={Math.max(0, Math.min(arrivalX, R) - L)} height={dH} fill={signal.low} opacity="0.85" />
          {arrivalX - L > 60 && <text x={(L + arrivalX) / 2} y={dY + 15} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">old value</text>}
          <rect x={arrivalX} y={dY} width={Math.max(0, R - arrivalX)} height={dH} fill={signal.high} opacity="0.85" />
          {R - arrivalX > 60 && <text x={(arrivalX + R) / 2} y={dY + 15} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">new value</text>}
          <line x1={x(p.skew)} x2={x(p.skew)} y1={yCap} y2={yD + dH + 10} stroke={ui.ink2} strokeDasharray="3 3" />

          {/* the short path's delays */}
          <text x={L - 8} y={yBar + 11} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>short path</text>
          <text x={L - 8} y={yBar + 24} textAnchor="end" fontSize="9.5" fill={ui.ink2}>delays</text>
          <rect x={x(0)} y={yBar} width={x(p.tcqMin) - x(0)} height={barH} fill={COLORS.tcq} />
          <text x={(x(0) + x(p.tcqMin)) / 2} y={yBar + 15} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{narrow ? 'tcq' : 'clock-to-Q'}</text>
          <rect x={x(p.tcqMin)} y={yBar} width={Math.max(0, arrivalX - x(p.tcqMin))} height={barH} fill={COLORS.logic} />
          {arrivalX - x(p.tcqMin) > 56 && <text x={(x(p.tcqMin) + arrivalX) / 2} y={yBar + 15} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink}>logic + buffer</text>}
          <line x1={arrivalX} x2={arrivalX} y1={dY} y2={yBar + barH} stroke={ui.ink} strokeWidth="1.2" />
          <Bracket x1={arrivalX} x2={x(h.required)} y={yBar + barH + 14} ok={ok} size={narrow ? 10.5 : 11.5} label={`hold slack ${signedNs(h.slack)}`} />

          <DragHandle
            svgRef={svgRef}
            x={arrivalX}
            y={yBar + barH / 2}
            axis="x"
            hitRadius={14}
            label="Delay of the short path (add a hold buffer)"
            valueText={`${ns(p.logicMin)}, hold slack ${signedNs(h.slack)}`}
            onDrag={(pt) => set({ logicMin: clamp(snap(x.invert(pt.x) - p.tcqMin), 0, 0.4) })}
            onStep={(dir) => set({ logicMin: clamp(snap(p.logicMin + dir * 0.01), 0, 0.4) })}
          >
            <BarHandle h={barH} />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={x(p.skew)}
            y={yCap + 10}
            axis="x"
            label="Skew: how late FF2's clock arrives"
            valueText={`${ns(p.skew)}, hold slack ${signedNs(h.slack)}`}
            onDrag={(pt) => set({ skew: clamp(snap(x.invert(pt.x)), 0, 0.5) })}
            onStep={(dir) => set({ skew: clamp(snap(p.skew + dir * 0.01), 0, 0.5) })}
          >
            <BarHandle h={22} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
