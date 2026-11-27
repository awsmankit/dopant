import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle, LevelLegend, WaveTrace, XHatch } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { TCQ, TCQ_MAX, TH, TSU, runDff, windowCheck } from './dffModel.js';

// Timing diagram of one positive-edge D flip-flop (SN74HC74 numbers). The learner drags D's edges
// along the time axis; the flip-flop is re-simulated on every move and Q shows what it captures.

const H = 330;
const T0 = -50;
const T1 = 60;
const ROW = { clk: 64, d: 148, q: 236 };
const TH_PX = 26; // trace height

const clampT = (t) => Math.max(T0 + 2, Math.min(T1 - 4, Math.round(t)));

export default function DffTimingWindow() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  // phones get a tighter drawing with larger text
  const W = narrow ? 470 : 760;
  const XL = narrow ? 58 : 120;
  const XR = narrow ? 455 : 735;
  const fs = narrow ? 1.3 : 1;
  const x = (t) => XL + ((t - T0) / (T1 - T0)) * (XR - XL);
  const tOf = (px) => T0 + ((px - XL) / (XR - XL)) * (T1 - T0);
  const [edges, setEdges] = useState([-25, 30]);
  const r = runDff(edges);
  const check = windowCheck(edges);
  const bad = r.violation !== null;
  const hatch = 'dffXHatch';

  const setEdge = (i, t) =>
    setEdges((e) => {
      const n = [...e];
      n[i] = clampT(t);
      if (i === 0) n[0] = Math.min(n[0], n[1] - 2);
      else n[1] = Math.max(n[1], n[0] + 2);
      return n;
    });

  const rise = edges[0];
  const setupHave = -rise;
  let verdict;
  if (bad) verdict = `D changed ${Math.abs(r.violation.dTime)} ns ${r.violation.dTime <= 0 ? 'before' : 'after'} the edge, inside the window: Q is unknown`;
  else if (r.dAtEdge === 1) verdict = `D was steady at 1 for ${setupHave} ns before the edge (needs ${TSU} ns): Q becomes 1`;
  else verdict = `D was 0 at the edge: Q stays 0`;

  const qY = ROW.q;
  const mid = qY + TH_PX / 2;
  // a sketch of possible outcomes after a violation: some settle late to 1, some to 0
  const fan = [
    [26, 1],
    [31, 0],
    [38, 1],
    [47, 0],
    [57, 1],
  ];

  return (
    <FigureFrame
      title="The setup and hold window of a D flip-flop"
      kind="interactive"
      hint="Drag D's rising edge (the orange handle) toward the clock edge. What happens once it enters the shaded window?"
      caption={`A flip-flop needs D steady for the setup time before the clock edge and the hold time after it. For the SN74HC74 at 4.5 V that is ${TSU} ns before and ${TH} ns after, and Q follows ${TCQ} ns after the edge (typical; ${TCQ_MAX} ns maximum). Change D inside the window and the captured value cannot be trusted.`}
      illustrative="the simulator marks a violated capture as X; the fan of late-settling lines sketches what a real flip-flop may do (settle to 0 or 1, possibly late)."
      description={`Timing diagram with the clock rising at 0 ns. D rises at ${edges[0]} ns and falls at ${edges[1]} ns. The setup-hold window runs from -${TSU} ns to ${TH} ns around the edge. ${verdict}. ${bad ? 'Setup violation: Q may be wrong or metastable.' : `Q settles ${TCQ} ns after the edge.`}`}
      controls={
        <>
          <Readout label="D settled before the edge" value={rise <= 0 ? `${setupHave} ns (needs ${TSU} ns)` : 'after the edge'} tone={bad ? 'bad' : 'good'} />
          <Readout label="Q after the edge" value={bad ? 'X: unknown' : String(r.qAfter)} tone={bad ? 'bad' : undefined} />
          <Readout label="Closest D change to the window" value={check.inWindow ? 'inside it' : `${check.slack} ns clear`} tone={check.inWindow ? 'bad' : 'good'} />
          <Button onClick={() => setEdges([-25, 30])}>Datasheet example (−25 ns)</Button>
          <Button onClick={() => setEdges([-12, 30])}>Too late (−12 ns)</Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Flip-flop timing diagram with a draggable data edge">
        <KitStyle />
        <defs>
          <XHatch id={hatch} />
        </defs>
        {!narrow && <LevelLegend x={XR - 230} y={18} items={[1, 0, 'X']} />}

        {/* time grid */}
        {Array.from({ length: 12 }, (_, i) => T0 + i * 10).filter((t) => !narrow || t % 20 === 0).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={40} y2={H - 40} stroke={ui.grid} />
            <text x={x(t)} y={H - 24} textAnchor="middle" fontSize={11 * fs} fill={ui.ink2} className="fk-num">
              {t} ns
            </text>
          </g>
        ))}

        {/* forbidden window */}
        <rect x={x(-TSU)} y={40} width={x(TH) - x(-TSU)} height={H - 80} fill={bad ? signal.unknown : ui.accent} opacity={bad ? 0.16 : 0.12} />
        <text x={(x(-TSU) + x(0)) / 2} y={36} textAnchor="middle" fontSize={11 * fs} fontWeight="800" fill={bad ? signal.unknown : ui.accent}>
          keep D still here
        </text>
        {/* tsu bracket */}
        <path d={`M${x(-TSU)},${ROW.d - 14} v-6 H${x(0)} v6`} fill="none" stroke={ui.ink} strokeWidth="1.4" />
        <text x={(x(-TSU) + x(0)) / 2} y={ROW.d - 24} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.ink}>
          tsu = {TSU} ns
        </text>
        <text x={x(0) + 4} y={ROW.d - (narrow ? 40 : 24)} fontSize={11 * fs} fontWeight="700" fill={ui.ink}>
          th = {TH} ns
        </text>

        {/* clock edge line */}
        <line x1={x(0)} x2={x(0)} y1={44} y2={H - 40} stroke={ui.ink} strokeWidth="1.2" strokeDasharray="3 3" />

        {/* labels */}
        {[
          ['CLK', ROW.clk],
          ['D', ROW.d],
          ['Q', ROW.q],
        ].map(([l, y]) => (
          <text key={l} x={XL - 16} y={y + TH_PX / 2 + 5} textAnchor="end" fontSize={14 * fs} fontWeight="800" fill={ui.ink}>
            {l}
          </text>
        ))}

        <WaveTrace wave={r.waves.clk} t0={T0} t1={T1} x={x} y={ROW.clk} h={TH_PX} width={2.6} />
        <path d={`M${x(0) - 6},${ROW.clk + 16} L${x(0)},${ROW.clk + 8} L${x(0) + 6},${ROW.clk + 16}`} fill="none" stroke={ui.ink} strokeWidth="1.6" />
        <text x={x(0) + 8} y={ROW.clk - 6} fontSize={11 * fs} fontWeight="700" fill={ui.ink2}>
          rising edge, t = 0
        </text>

        <WaveTrace wave={r.waves.d} t0={T0} t1={T1} x={x} y={ROW.d} h={TH_PX} width={2.6} />
        {/* what D is at the edge */}
        <circle cx={x(0)} cy={r.dAtEdge === 1 ? ROW.d : ROW.d + TH_PX} r="5" fill="#fff" stroke={bad ? signal.unknown : ui.ink} strokeWidth="2" />

        <WaveTrace wave={r.waves.q} t0={T0} t1={T1} x={x} y={qY} h={TH_PX} hatch={`url(#${hatch})`} width={2.6} />
        {bad &&
          fan.map(([tEnd, v], i) => (
            <path
              key={i}
              d={`M${x(TCQ)},${mid} C${x(TCQ + (tEnd - TCQ) * 0.7)},${mid + (i - 2) * 1.5} ${x(tEnd - 2)},${v ? qY : qY + TH_PX} ${x(tEnd)},${v ? qY : qY + TH_PX} H${x(T1)}`}
              fill="none"
              stroke={levelColor(v)}
              strokeWidth="2"
              opacity="0.85"
            />
          ))}
        {bad && (
          <text x={XR} y={qY + TH_PX + 22} textAnchor="end" fontSize={11.5 * fs} fontWeight="800" fill={signal.unknown}>
            setup violation: Q may be wrong or metastable
          </text>
        )}
        {/* tcq arrow */}
        <line x1={x(0)} x2={x(TCQ) - 4} y1={qY - 12} y2={qY - 12} stroke={ui.ink} strokeWidth="1.4" />
        <path d={`M${x(TCQ) - 8},${qY - 16} L${x(TCQ) - 2},${qY - 12} L${x(TCQ) - 8},${qY - 8}`} fill="none" stroke={ui.ink} strokeWidth="1.4" />
        <text x={(x(0) + x(TCQ)) / 2} y={qY - 18} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.ink}>
          tcq = {TCQ} ns
        </text>

        {/* draggable D edges */}
        {edges.map((t, i) => (
          <DragHandle
            key={i}
            svgRef={svgRef}
            x={x(t)}
            y={ROW.d + TH_PX / 2}
            axis="x"
            label={i === 0 ? 'D rising edge time' : 'D falling edge time'}
            valueText={`${t} nanoseconds from the clock edge`}
            onDrag={(p) => setEdge(i, tOf(p.x))}
            onStep={(dir, big) => setEdge(i, t + dir * (big ? 10 : 1))}
          />
        ))}
        <text x={x(edges[0])} y={ROW.d + TH_PX + 22} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.accent} className="fk-num">
          {edges[0]} ns
        </text>
        <text x={x(edges[1])} y={ROW.d + TH_PX + 22} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.accent} className="fk-num">
          {edges[1]} ns
        </text>
        {!narrow && (
          <text x={XL} y={H - 6} fontSize={11.5 * fs} fontWeight="700" fill={bad ? signal.unknown : ui.ok}>
            {verdict}
          </text>
        )}
      </svg>
      </div>
    </FigureFrame>
  );
}
