import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { NOMINAL, mhz, pathChecks } from './signoffModel.js';
import { BarHandle, Bracket, Seg, SlackBar } from './parts.jsx';
import { COLORS, clamp, ps, signedPs, snap, useWidth } from './format.js';

// Aha: setup slack = required − arrival with the NEXT capture edge; hold slack = arrival − required with
// the SAME edge. Drag FF2's clock later: setup gains exactly what hold loses. Drag the period: only setup
// moves.

const T1 = 2000;

function clockPath(x, edges, high, y, h, t0, t1) {
  const lo = y + h;
  let d = `M${x(t0)},${lo}`;
  for (const e of edges) {
    if (e > t1) break;
    const fall = Math.min(e + high, t1);
    d += ` L${x(e)},${lo} L${x(e)},${y} L${x(fall)},${y}`;
    if (fall < t1) d += ` L${x(fall)},${lo}`;
  }
  return `${d} L${x(t1)},${lo}`;
}

export default function SlackTimeline() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [period, setPeriod] = useState(NOMINAL.period);
  const [logic, setLogic] = useState(NOMINAL.logicMax);
  const [capture, setCapture] = useState(NOMINAL.capture);
  const n = NOMINAL;
  const c = pathChecks({ period, logic, capture });
  const s = c.setup;
  const h = c.hold;

  const W = narrow ? 380 : 720;
  const L = narrow ? 58 : 104;
  const x = linear([0, T1], [L, W - 14]);
  const fs = narrow ? 10 : 11.5;
  const rowY = { axis: 16, src: 30, ff1: 72, ff2: 114, setup: 166, hold: 250 };
  const ch = 22;
  const barH = 24;
  const H = 344;

  const setP = (v) => setPeriod(clamp(snap(v), 700, 1300));
  const setL = (v) => setLogic(clamp(snap(v), 300, 900));
  const setC = (v) => setCapture(clamp(snap(v), 240, 640));
  const ticks = [];
  for (let t = 0; t <= T1; t += narrow ? 500 : 250) ticks.push(t);
  const rowLabel = (y, a, b) => (
    <g>
      <text x={L - 8} y={y + 9} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{a}</text>
      {b && <text x={L - 8} y={y + 9 + fs + 2} textAnchor="end" fontSize={fs - 1.5} fill={ui.ink2}>{b}</text>}
    </g>
  );
  const capEdge2 = period + capture;
  const reqS = s.required;

  return (
    <FigureFrame
      title="Setup and hold slack on one path"
      kind="interactive"
      hint="Drag the orange bars: the end of the logic delay, FF2's clock edge (skew), and the clock edge at the source (period)."
      caption="Setup compares the data with the next edge at FF2, so it needs a fast path or a long period. Hold compares the short path with the same edge, so the period never appears. Moving FF2's clock later adds exactly as much setup slack as it removes hold slack."
      illustrative="nominal delays from the chapter's constructed example, with no variation margins: clock latency 400 ps to FF1 and 440 ps to FF2, clock-to-Q 200 ps, setup 70 ps and 50 ps uncertainty; the short path is one 30 ps buffer with a 20 ps hold time and 20 ps hold uncertainty. Logic delay here includes the wires."
      description={`Period ${ps(period)}. Launch clock latency ${ps(n.launch)}, capture clock latency ${ps(capture)} (skew ${signedPs(c.skew)}). Setup: arrival ${ps(s.arrival)} = ${n.launch} + ${n.clkToQ} + ${logic}; required ${ps(s.required)} = ${period} + ${capture} − ${n.setupUnc} − ${n.setup}; slack ${signedPs(s.slack)}. Hold: arrival ${ps(h.arrival)}, required ${ps(h.required)} = ${capture} + ${n.hold} + ${n.holdUnc}; slack ${signedPs(h.slack)}.`}
      controls={
        <>
          <Readout label="Clock" value={`${ps(period)} = ${Math.round(mhz(period))} MHz`} />
          <Readout label="Skew (FF2 − FF1)" value={signedPs(c.skew)} />
          <Readout label="Fastest clock for this path" value={`${ps(c.minPeriod)}`} />
          <Button onClick={() => { setPeriod(n.period); setLogic(n.logicMax); setCapture(n.capture); }}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Clock edges, the long and short data paths, and their setup and hold slack">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={rowY.axis + 4} y2={rowY.hold + barH + 30} stroke={ui.grid} />
              <text x={x(t)} y={rowY.axis} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{t}</text>
            </g>
          ))}
          <text x={L - 8} y={rowY.axis} textAnchor="end" fontSize="10" fill={ui.ink2}>ps</text>

          {rowLabel(rowY.src, 'clock source', narrow ? null : 'period T')}
          <path d={clockPath(x, [0, period], period / 2, rowY.src, ch, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="1.8" />
          {rowLabel(rowY.ff1, 'FF1 clock', narrow ? null : `latency ${n.launch}`)}
          <path d={clockPath(x, [n.launch, n.launch + period], period / 2, rowY.ff1, ch, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="1.8" />
          {rowLabel(rowY.ff2, 'FF2 clock', narrow ? null : `latency ${capture}`)}
          <path d={clockPath(x, [capture, capEdge2], period / 2, rowY.ff2, ch, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="1.8" />
          <line x1={x(capture)} x2={x(capture)} y1={rowY.ff2} y2={rowY.hold + barH} stroke={ui.ink2} strokeDasharray="3 3" />
          <line x1={x(capEdge2)} x2={x(capEdge2)} y1={rowY.ff2} y2={rowY.setup + barH} stroke={ui.ink2} strokeDasharray="3 3" />
          {!narrow && <text x={x(capture) + 4} y={rowY.ff2 - 4} fontSize="10" fill={ui.ink2}>same edge (hold)</text>}
          {!narrow && <text x={x(capEdge2) + 4} y={rowY.ff2 - 4} fontSize="10" fill={ui.ink2}>next edge (setup)</text>}

          {/* Setup: the long path against the next edge */}
          {rowLabel(rowY.setup, 'Setup', 'long path')}
          <Seg x={x(n.launch)} y={rowY.setup} w={x(n.launch + n.clkToQ) - x(n.launch)} h={barH} fill={COLORS.tcq} color="#fff" label="clk→Q" fs={fs - 1} />
          <Seg x={x(n.launch + n.clkToQ)} y={rowY.setup} w={x(s.arrival) - x(n.launch + n.clkToQ)} h={barH} fill={COLORS.logic} label={`logic ${logic}`} fs={fs - 1} stroke={s.slack < 0 ? ui.bad : undefined} />
          <Seg x={x(reqS)} y={rowY.setup - 11} w={x(capEdge2 - n.setup) - x(reqS)} h={8} fill={COLORS.margin} />
          <Seg x={x(capEdge2 - n.setup)} y={rowY.setup - 11} w={x(capEdge2) - x(capEdge2 - n.setup)} h={8} fill={COLORS.setup} />
          <line x1={x(reqS)} x2={x(reqS)} y1={rowY.setup - 14} y2={rowY.setup + barH + 4} stroke={ui.ink} strokeWidth="1.6" />
          {!narrow && <text x={x(reqS) - 4} y={rowY.setup - 4} textAnchor="end" fontSize="10" fill={ui.ink}>required {reqS}</text>}
          <Bracket x1={x(s.arrival)} x2={x(reqS)} y={rowY.setup + barH + 12} ok={s.slack >= 0} size={fs} label={`setup slack ${signedPs(s.slack)}`} />

          {/* Hold: the short path against the same edge */}
          {rowLabel(rowY.hold, 'Hold', 'short path')}
          <Seg x={x(n.launch)} y={rowY.hold} w={x(n.launch + n.clkToQ) - x(n.launch)} h={barH} fill={COLORS.tcq} color="#fff" label="clk→Q" fs={fs - 1} />
          <Seg x={x(n.launch + n.clkToQ)} y={rowY.hold} w={x(h.arrival) - x(n.launch + n.clkToQ)} h={barH} fill={COLORS.logic} />
          <Seg x={x(capture)} y={rowY.hold - 11} w={x(capture + n.hold) - x(capture)} h={8} fill={COLORS.setup} />
          <Seg x={x(capture + n.hold)} y={rowY.hold - 11} w={x(h.required) - x(capture + n.hold)} h={8} fill={COLORS.margin} />
          {!narrow && <text x={x(h.required) + 4} y={rowY.hold - 4} fontSize="10" fill={ui.ink}>required {h.required}</text>}
          <line x1={x(h.required)} x2={x(h.required)} y1={rowY.hold - 14} y2={rowY.hold} stroke={ui.ink} strokeWidth="1.6" />
          <Bracket x1={x(h.required)} x2={x(h.arrival)} y={rowY.hold + barH + 12} ok={h.slack >= 0} size={fs} label={`hold slack ${signedPs(h.slack)}`} />

          <SlackBar x={L} y={H - 22} w={(W - L - 24) / 2} slack={s.slack} label="setup" fs={fs} />
          <SlackBar x={L + (W - L - 24) / 2 + 10} y={H - 22} w={(W - L - 24) / 2} slack={h.slack} label="hold" fs={fs} />

          <DragHandle
            svgRef={svgRef}
            x={x(s.arrival)}
            y={rowY.setup + barH / 2}
            axis="x"
            hitRadius={16}
            label="Logic delay of the long path"
            valueText={`${ps(logic)}, setup slack ${signedPs(s.slack)}`}
            onDrag={(p) => setL(x.invert(p.x) - n.launch - n.clkToQ)}
            onStep={(d, big) => setL(logic + d * (big ? 50 : 10))}
          >
            <BarHandle h={barH} />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={x(capEdge2)}
            y={rowY.ff2 + ch / 2}
            axis="x"
            hitRadius={16}
            label="FF2 clock arrival (capture clock latency)"
            valueText={`${ps(capture)}, setup slack ${signedPs(s.slack)}, hold slack ${signedPs(h.slack)}`}
            onDrag={(p) => setC(x.invert(p.x) - period)}
            onStep={(d, big) => setC(capture + d * (big ? 50 : 10))}
          >
            <BarHandle h={ch + 4} />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={x(period)}
            y={rowY.src + ch / 2}
            axis="x"
            hitRadius={16}
            label="Clock period"
            valueText={`${ps(period)}, setup slack ${signedPs(s.slack)}, hold slack ${signedPs(h.slack)}`}
            onDrag={(p) => setP(x.invert(p.x))}
            onStep={(d, big) => setP(period + d * (big ? 50 : 10))}
          >
            <BarHandle h={ch + 4} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
