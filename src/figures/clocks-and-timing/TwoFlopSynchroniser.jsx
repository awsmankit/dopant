import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { SYNC, synchroniser } from './timingModel.js';
import { BarHandle, Flop, TimeAxis } from './parts.jsx';
import { clamp, clockPath, ns, snap } from './format.js';

// Aha: a signal from another clock can change right at a receiving edge, and the first flip-flop can
// then go metastable. Giving it a whole clock period to settle before the second flip-flop looks means
// the output is always a clean step; the only cost is that it may come one edge later.

const T1 = 4.4;
const EDGES = [0, 1, 2, 3, 4];
const ORD = ['', 'first', 'second', 'third', 'fourth'];

export default function TwoFlopSynchroniser() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [tIn, setTIn] = useState(0.5);
  const [resolvesTo, setResolvesTo] = useState(0);
  const s = synchroniser({ ...SYNC, tIn, resolvesTo });

  const W = narrow ? 380 : 720;
  const L = narrow ? 58 : 104;
  const R = W - 16;
  const x = linear([0, T1], [L, R]);
  const fs = narrow ? 11 : 12;

  const yAxis = 112;
  const rows = { clk: 126, in: 178, ff1: 230, ff2: 282 };
  const h = 22;
  const H = rows.ff2 + h + 30;
  const set = (v) => setTIn(clamp(snap(v, 0.01), 0.15, 2.0));

  // a logic trace: low until `rise`, high after; optional metastable band
  const step = (y, rise) => `M${x(0)},${y + h} L${x(rise)},${y + h} L${x(rise)},${y} L${R},${y}`;

  let ff1;
  if (s.metastable) {
    const a = x(s.metaFrom);
    const b = x(s.metaUntil);
    const mid = rows.ff1 + h / 2;
    let wob = `M${a},${mid}`;
    for (let px = a; px < b; px += 6) wob += ` L${Math.min(px + 3, b)},${mid + (Math.round((px - a) / 6) % 2 ? 3 : -3)}`;
    const after = resolvesTo === 1
      ? `M${b},${mid} L${b},${rows.ff1} L${R},${rows.ff1}`
      : `M${b},${mid} L${b},${rows.ff1 + h} L${x(s.ff1Rise)},${rows.ff1 + h} L${x(s.ff1Rise)},${rows.ff1} L${R},${rows.ff1}`;
    ff1 = (
      <g>
        <path d={`M${x(0)},${rows.ff1 + h} L${a},${rows.ff1 + h} L${a},${mid}`} fill="none" stroke={ui.ink} strokeWidth="2.2" />
        <rect x={a} y={rows.ff1 - 2} width={b - a} height={h + 4} fill={ui.bad} opacity="0.12" />
        <path d={wob} fill="none" stroke={ui.bad} strokeWidth="2.2" />
        <path d={after} fill="none" stroke={ui.ink} strokeWidth="2.2" />
        <text x={(a + b) / 2} y={rows.ff1 - 6} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.bad}>metastable</text>
      </g>
    );
  } else {
    ff1 = <path d={step(rows.ff1, s.ff1Rise)} fill="none" stroke={ui.ink} strokeWidth="2.2" />;
  }

  const outcome = `${s.metastable ? 'FF1 went metastable; ' : ''}the output rises cleanly on the ${ORD[s.edgesAfterInput]} clock edge after the input changed`;

  return (
    <FigureFrame
      title="A two-flip-flop synchroniser"
      kind="interactive"
      hint="Drag the input's rising edge (orange bar) into a red window around a clock edge, then switch how FF1 settles."
      caption="A signal from another clock can change at any moment, even right at an edge of this clock, and then FF1 can go metastable. FF2 only looks one full clock period later, by which time FF1 has almost always settled. So the output is always a clean 0 or 1; the only cost is that it may arrive one cycle later."
      illustrative="the red windows are drawn far wider than the real ones (about 20 ps in the chapter's example) so you can hit them by hand, and the settling time is made up. Real settling time is random and, very rarely, longer than a period."
      description={`Receiving clock: 1 ns period. The input rises at ${ns(tIn)}. ${s.metastable ? `It changed inside the window around edge ${s.metaEdge}, so FF1 goes metastable and settles to ${resolvesTo}. ` : `It changed well away from any edge, so FF1 takes it at edge ${s.ff1Edge}. `}FF2's output rises at ${ns(s.ff2Rise)}, on the ${ORD[s.edgesAfterInput]} edge after the input.`}
      controls={
        <>
          <Segmented label="If FF1 goes metastable, it settles to" value={resolvesTo} options={[{ value: 0, label: '0 (old value)' }, { value: 1, label: '1 (new value)' }]} onChange={setResolvesTo} />
          <Readout label="Output (FF2)" value={`clean, edge ${s.ff2Edge}`} tone="good" />
          <Readout label="Delay after the input" value={`${ORD[s.edgesAfterInput]} edge`} tone={s.metastable ? 'bad' : undefined} />
          <Button onClick={() => set(0.97)}>Put it near edge 1</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two-flip-flop synchroniser and its waveforms">
          {/* schematic */}
          {(() => {
            const fx1 = narrow ? 96 : 250;
            const fx2 = fx1 + (narrow ? 100 : 140);
            const yb = 26;
            return (
              <g>
                <text x={narrow ? 8 : 60} y={yb + 20} fontSize="10.5" fontWeight="700" fill={ui.ink2}>{narrow ? 'input' : 'input from another clock'}</text>
                <line x1={narrow ? 44 : 200} x2={fx1} y1={yb + 24} y2={yb + 24} stroke={ui.ink} strokeWidth="2" />
                <Flop x={fx1} y={yb} label="FF1" fs={fs} />
                <line x1={fx1 + 46} x2={fx2} y1={yb + 24} y2={yb + 24} stroke={ui.ink} strokeWidth="2" />
                <Flop x={fx2} y={yb} label="FF2" fs={fs} />
                <line x1={fx2 + 46} x2={fx2 + 90} y1={yb + 24} y2={yb + 24} stroke={ui.ink} strokeWidth="2" />
                <text x={fx2 + 96} y={yb + 28} fontSize="10.5" fontWeight="700" fill={ui.ok}>clean</text>
                <path d={`M${fx1 - 12},${yb + 66} H${fx2 - 12} M${fx1 - 12},${yb + 66} V${yb + 42} H${fx1} M${fx2 - 12},${yb + 66} V${yb + 42} H${fx2}`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />
                <text x={fx1 - 16} y={yb + 70} textAnchor="end" fontSize="10" fill={ui.ink2}>this chip's clock</text>
              </g>
            );
          })()}

          <TimeAxis x={x} t0={0} t1={4} step={1} y={yAxis} y2={H - 10} label="ns" labelX={R} />
          {EDGES.map((e) => (
            <rect key={e} x={x(Math.max(0, e - SYNC.before))} y={rows.in - 4} width={x(e + SYNC.after) - x(Math.max(0, e - SYNC.before))} height={h + 8} fill={ui.bad} opacity="0.22" />
          ))}

          <text x={L - 8} y={rows.clk + 15} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>clock</text>
          <path d={clockPath(x, EDGES, 0.5, rows.clk, h, 0, T1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          {EDGES.slice(1).map((e) => (
            <text key={e} x={x(e) + 3} y={rows.clk - 3} fontSize="9.5" fill={ui.ink2}>edge {e}</text>
          ))}

          <text x={L - 8} y={rows.in + 15} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>input</text>
          <path d={step(rows.in, tIn)} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          <text x={L - 8} y={rows.ff1 + 15} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>FF1 out</text>
          {ff1}
          <text x={L - 8} y={rows.ff2 + 15} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>FF2 out</text>
          <path d={step(rows.ff2, s.ff2Rise)} fill="none" stroke={ui.ok} strokeWidth="2.6" />
          <line x1={x(s.ff2Edge)} x2={x(s.ff2Edge)} y1={rows.clk} y2={rows.ff2 + h} stroke={ui.ok} strokeWidth="1.4" strokeDasharray="4 3" />
          <text x={R} textAnchor="end" y={rows.ff2 + h + 18} fontSize="11" fontWeight="800" fill={ui.ok}>{`clean step, ${ORD[s.edgesAfterInput]} edge`}</text>

          <DragHandle
            svgRef={svgRef}
            x={x(tIn)}
            y={rows.in + h / 2}
            axis="x"
            hitRadius={16}
            label="When the input changes"
            valueText={`${ns(tIn)}: ${outcome}`}
            onDrag={(pt) => set(x.invert(pt.x))}
            onStep={(dir, big) => set(tIn + dir * (big ? 0.1 : 0.01))}
          >
            <BarHandle h={h + 4} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
