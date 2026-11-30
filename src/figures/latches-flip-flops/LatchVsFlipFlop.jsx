import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle, LevelLegend, WaveTrace } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { changes, clockWave, flopWave, latchWave, levelBefore, masterSlave, risingEdges, toggleWave } from './seqModel.js';

// The same clock and the same D drive a D latch (enable = CLK) and an edge-triggered D flip-flop.
// The learner drags D's edges; the latch passes every change made while CLK is high, the flip-flop
// only takes D at the rising edges. A toggle shows the master latch inside the flip-flop.

const T_END = 80;
const START = [6, 13, 35, 62];
const clk = clockWave(20, 10, T_END);
const RISES = risingEdges(clk);

export default function LatchVsFlipFlop() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 520;
  const fs = narrow ? 1.3 : 1;
  const W = narrow ? 420 : 600;
  const LABEL_W = narrow ? 88 : 104;
  const XL = 8 + LABEL_W;
  const XR = W - 14;
  const x = (t) => XL + (t / T_END) * (XR - XL);
  const tOf = (px) => ((px - XL) / (XR - XL)) * T_END;

  const [edges, setEdges] = useState(START);
  const [inside, setInside] = useState(false);

  const d = toggleWave(0, edges);
  const latch = latchWave(d, clk);
  const flop = flopWave(d, clk);
  const { master } = masterSlave(d, clk);

  const rows = [
    { key: 'clk', label: 'CLK', wave: clk },
    { key: 'd', label: 'D', wave: d },
    { key: 'latch', label: narrow ? 'Latch' : 'D latch Q', sub: 'open while CLK = 1', wave: latch },
    ...(inside ? [{ key: 'master', label: 'Master', sub: 'open while CLK = 0', wave: master }] : []),
    { key: 'flop', label: narrow ? 'Flip-flop' : 'Flip-flop Q', sub: inside ? 'the slave latch' : 'rising edges only', wave: flop },
  ];
  const ROW = narrow ? 64 : 56;
  const TOP = 40;
  const TH = 22;
  const yOf = (i) => TOP + i * ROW;
  const H = TOP + rows.length * ROW + 30;
  const dRow = 1;

  const setEdge = (i, t) =>
    setEdges((e) => {
      const lo = i === 0 ? 1 : e[i - 1] + 1;
      const hi = i === e.length - 1 ? T_END - 1 : e[i + 1] - 1;
      const n = [...e];
      n[i] = Math.max(lo, Math.min(hi, Math.round(t)));
      return n;
    });

  const latchN = changes(latch);
  const flopN = changes(flop);
  const highPhase = (t) => RISES.some((r) => t >= r && t < r + 10);
  const passedHigh = latch.slice(1).filter((e) => highPhase(e.time) && !RISES.includes(e.time)).length;

  return (
    <FigureFrame
      title="Latch against flip-flop, on the same clock and data"
      kind="interactive"
      hint="Drag the orange handles on D. Move a change of D into a time when CLK is high and compare the two Q lines."
      caption="The latch is open for the whole time CLK is high, so every change of D in that time goes straight through. The flip-flop looks at D only at the rising edges (dashed lines) and holds its value for the whole cycle in between."
      illustrative="ideal parts with no delay, so Q changes exactly at the edge; a real flip-flop adds a short clock-to-Q delay."
      description={`Clock with rising edges at ${RISES.join(', ')} and high for half of each period. D changes at ${edges.join(', ')}. A D latch enabled by the clock changes ${latchN} times, ${passedHigh} of them in the middle of a high phase. A positive-edge flip-flop changes ${flopN} times, only at rising edges, taking the D value just before each edge: ${RISES.map((r) => levelBefore(d, r)).join(', ')}.${inside ? ' The master latch, open while the clock is low, is shown: the flip-flop output equals the master value at each rising edge.' : ''}`}
      controls={
        <>
          <Readout label="Latch Q changes" value={`${latchN} (${passedHigh} mid-phase)`} />
          <Readout label="Flip-flop Q changes" value={`${flopN}, all at rising edges`} tone="good" />
          <Toggle label="Show the two latches inside the flip-flop" checked={inside} onChange={setInside} />
          <Button onClick={() => setEdges(START)}>Reset D</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Waveforms of a clock, a data input, a D latch output and a flip-flop output">
          <KitStyle />
          {!narrow && <LevelLegend x={W - 150} y={16} items={[1, 0]} />}

          {/* phases when each latch is open */}
          {rows.map((r, i) => {
            if (r.key !== 'latch' && r.key !== 'master' && !(inside && r.key === 'flop')) return null;
            const openHigh = r.key !== 'master';
            const spans = openHigh ? RISES.map((t) => [t, t + 10]) : [[0, 10], ...RISES.map((t) => [t + 10, Math.min(T_END, t + 20)])];
            return spans.map(([a, b]) => <rect key={`${r.key}${a}`} x={x(a)} y={yOf(i) - 6} width={x(b) - x(a)} height={TH + 12} rx="3" fill={ui.accent} opacity="0.12" />);
          })}

          {/* rising edges */}
          {RISES.map((t, k) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={TOP - 8} y2={H - 26} stroke={ui.ink2} strokeWidth="1" strokeDasharray="3 3" />
              <text x={x(t)} y={TOP - 12} textAnchor="middle" fontSize={10.5 * fs} fontWeight="700" fill={ui.ink2}>
                edge {k + 1}
              </text>
            </g>
          ))}

          {rows.map((r, i) => (
            <g key={r.key}>
              <text x={XL - 10} y={yOf(i) + (r.sub ? 8 : 15)} textAnchor="end" fontSize={13 * fs} fontWeight="800" fill={r.key === 'flop' ? ui.accent : ui.ink}>
                {r.label}
              </text>
              {r.sub && !narrow && (
                <text x={XL - 10} y={yOf(i) + 22} textAnchor="end" fontSize={10 * fs} fill={ui.ink2}>
                  {r.sub}
                </text>
              )}
              <WaveTrace wave={r.wave} t0={0} t1={T_END} x={x} y={yOf(i)} h={TH} width={2.6} />
            </g>
          ))}

          {/* what the flip-flop sees: D just before each rising edge */}
          {RISES.map((t) => {
            const v = levelBefore(d, t);
            return <circle key={t} cx={x(t)} cy={v ? yOf(dRow) : yOf(dRow) + TH} r="5" fill="#fff" stroke={ui.ink} strokeWidth="2" />;
          })}

          {edges.map((t, i) => (
            <DragHandle
              key={i}
              svgRef={svgRef}
              x={x(t)}
              y={yOf(dRow) + TH / 2}
              axis="x"
              hitRadius={16}
              label={`D change ${i + 1}`}
              valueText={`at time ${t}${highPhase(t) ? ', while the clock is high' : ', while the clock is low'}`}
              onDrag={(p) => setEdge(i, tOf(p.x))}
              onStep={(dir, big) => setEdge(i, t + dir * (big ? 5 : 1))}
            />
          ))}

          <text x={XL} y={H - 8} fontSize={11 * fs} fill={ui.ink2}>
            {narrow ? 'shaded: latch open · circles: D at each edge' : 'shaded = latch open · circles = the D value the flip-flop takes at each rising edge'}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
