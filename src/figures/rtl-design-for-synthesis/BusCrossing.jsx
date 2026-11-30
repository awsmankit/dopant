import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { CDC, bEdges, bitwiseCapture, toggleCapture } from './rtlModel.js';
import { RowLabel, Trace } from './waveParts.jsx';

// A 4-bit value changes from 7 to 8 in clock domain A. Each bit reaches domain B after a different
// wire delay. The learner drags clock B's edges. Bit by bit, B can capture values that were never
// sent; with the value held still and one toggle bit synchronised, B only ever sees 7, then 8.

const T_END = 6.2;
const X0 = 58;
const PX = 44;
const x = (t) => X0 + t * PX;
const bin = (v) => v.toString(2).padStart(4, '0');

function ValueBox({ t, y, text, bad, faint }) {
  const x0 = x(t) + 2;
  const w = Math.min(34, 338 - x0);
  if (w < 12) return null;
  return (
    <g>
      <rect x={x0} y={y} width={w} height={20} rx="4" fill={bad ? '#fbd5d0' : faint ? '#fffaf0' : '#e2efe5'} stroke={bad ? ui.bad : faint ? ui.grid : ui.ok} strokeWidth="1.3" />
      <text x={x0 + w / 2} y={y + 14} textAnchor="middle" fontSize="11" fontWeight="800" fill={bad ? ui.bad : ui.ink} className="fk-num">
        {text}
      </text>
    </g>
  );
}

export default function BusCrossing() {
  const svgRef = useRef(null);
  const [phase, setPhase] = useState(0.2);
  const edges = bEdges(phase);
  const bitwise = bitwiseCapture(phase);
  const tog = toggleCapture(phase);
  const clampP = (p) => Math.max(0, Math.min(0.99, Math.round(p * 100) / 100));
  const badOnes = bitwise.filter((c) => c.neverSent || c.value === null);

  const clkSegs = [];
  let t = 0;
  const startHigh = phase > 0.5;
  // clock B: rising edges at phase + k, high for half a period
  const ev = [];
  for (let k = -1; k < 8; k++) ev.push({ t: phase + k, v: 1 }, { t: phase + k + 0.5, v: 0 });
  ev.sort((a, b) => a.t - b.t);
  let v = startHigh ? 1 : 0;
  for (const e of ev) {
    if (e.t <= 0) {
      v = e.v;
      continue;
    }
    if (e.t >= T_END) break;
    clkSegs.push({ t0: t, t1: e.t, v });
    t = e.t;
    v = e.v;
  }
  clkSegs.push({ t0: t, t1: T_END, v });

  const togT = CDC.t0 + CDC.toggleDelay;
  const togB = edges[tog.loadAt - 1] ?? T_END;
  const bitRows = [3, 2, 1, 0];
  const Y = { a: 24, bits: 60, clk: 136, bw: 182, toga: 226, togb: 248, data: 270 };

  return (
    <FigureFrame
      title="A bus crossing clocks, two ways"
      kind="interactive"
      hint="Drag the orange handle on clock B to move all its edges, and watch what B captures."
      caption="The four bits of 0111 → 1000 reach clock B at slightly different times, so an edge between them catches a mix such as 0011 or 1010, values A never sent. Holding the value and synchronising a single toggle bit means B only loads the value after it has been still for two edges."
      illustrative="the wire delays of each bit and the width of the metastability window are made-up sizes chosen to be visible."
      description={`Clock B edges at ${edges.map((e) => e.toFixed(2)).join(', ')} (clock B periods). Bit by bit, B captures ${bitwise.map((c) => (c.value === null ? c.bits.join('') : c.value)).join(', ')}${badOnes.length ? `, including ${badOnes.length} value${badOnes.length > 1 ? 's' : ''} that were never sent` : ''}. With the held value and a synchronised toggle, data_b is ${tog.data.join(', ')}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox="0 0 340 298" role="group" aria-label="Waveforms of a 4-bit value crossing to clock B" style={{ maxWidth: 600, margin: '0 auto' }}>
        {/* value in domain A */}
        <RowLabel x={4} y={Y.a + 14}>in A</RowLabel>
        <path d={`M${x(0)},${Y.a} H${x(CDC.t0) - 4} L${x(CDC.t0)},${Y.a + 10} L${x(CDC.t0) - 4},${Y.a + 20} H${x(0)} M${x(CDC.t0)},${Y.a + 10} L${x(CDC.t0) + 4},${Y.a} H${x(T_END)} M${x(CDC.t0) + 4},${Y.a + 20} H${x(T_END)}`} fill="none" stroke={ui.ink} strokeWidth="1.6" />
        <text x={x(CDC.t0 / 2) + 6} y={Y.a + 14} textAnchor="middle" fontSize="11" fontWeight="800" className="fk-num">7</text>
        <text x={x(CDC.t0 + 1.4)} y={Y.a + 14} textAnchor="middle" fontSize="11" fontWeight="800" className="fk-num">8 = 1000</text>

        {/* each bit as it arrives at B */}
        {bitRows.map((i, r) => {
          const arrive = CDC.t0 + CDC.arrive[i];
          const from = (CDC.from >> i) & 1;
          const to = (CDC.to >> i) & 1;
          const yy = Y.bits + r * 18;
          return (
            <g key={i}>
              <RowLabel x={4} y={yy + 10}>{`bit ${i}`}</RowLabel>
              <rect x={x(arrive - CDC.window)} y={yy - 2} width={CDC.window * 2 * PX} height={14} fill={signal.unknown} opacity="0.18" />
              <Trace segs={[{ t0: 0, t1: arrive, v: from }, { t0: arrive, t1: T_END, v: to }]} x={x} y={yy} h={10} width={1.8} />
            </g>
          );
        })}
        <text x={x(CDC.t0 + 0.42)} y={Y.bits - 6} fontSize="9" fill={ui.ink2}>arrive at different times</text>

        {/* clock B */}
        <RowLabel x={4} y={Y.clk + 12}>clk B</RowLabel>
        <Trace segs={clkSegs} x={x} y={Y.clk} h={14} width={1.6} />
        {edges.map((e, k) => (
          <line key={k} x1={x(e)} y1={Y.bits - 4} x2={x(e)} y2={Y.data + 22} stroke={ui.accent} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
        ))}

        {/* bit by bit */}
        <text x={4} y={Y.bw - 6} fontSize="10.5" fontWeight="800" fill={ui.bad}>Bit by bit: what B captures</text>
        {bitwise.map((c, k) => (
          <ValueBox key={k} t={c.e} y={Y.bw} text={c.value === null ? c.bits.join('') : c.value} bad={c.neverSent || c.value === null} />
        ))}

        {/* held value + toggle */}
        <text x={4} y={Y.toga - 8} fontSize="10.5" fontWeight="800" fill={ui.ok}>Held value + one synchronised toggle</text>
        <RowLabel x={4} y={Y.toga + 11}>tog_a</RowLabel>
        <Trace segs={[{ t0: 0, t1: togT, v: 0 }, { t0: togT, t1: T_END, v: 1 }]} x={x} y={Y.toga} h={12} width={1.8} />
        <RowLabel x={4} y={Y.togb + 11}>tog_b</RowLabel>
        <Trace segs={[{ t0: 0, t1: togB, v: 0 }, { t0: togB, t1: T_END, v: 1 }]} x={x} y={Y.togb} h={12} width={1.8} />
        {tog.meta && (
          <text x={x(edges[tog.k]) + 4} y={Y.togb - 3} fontSize="8.5" fontWeight="700" fill={ui.bad}>first flop metastable: one edge later</text>
        )}
        <RowLabel x={4} y={Y.data + 14}>data_b</RowLabel>
        {tog.data.map((d, k) => (
          <ValueBox key={k} t={edges[k]} y={Y.data} text={d} faint={d === CDC.from} />
        ))}

        <DragHandle
          svgRef={svgRef}
          x={x(edges[1])}
          y={Y.clk + 7}
          axis="x"
          label="Clock B edge position"
          valueText={`edges at ${edges.slice(0, 3).map((e) => e.toFixed(2)).join(', ')} and so on`}
          onDrag={({ x: px }) => setPhase(clampP((px - X0) / PX - 1))}
          onStep={(d, big) => setPhase((p) => clampP(p + d * (big ? 0.1 : 0.02)))}
        />
      </svg>
      <div className={`fk-panel ${badOnes.length ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">
          {badOnes.length
            ? `Bit by bit, B caught ${badOnes.map((c) => (c.value === null ? `${c.bits.join('')} (? = 0 or 1)` : `${c.value} (${bin(c.value)})`)).join(' and ')}`
            : 'This time every edge missed the changes, but move it a little'}
        </p>
        <p>
          With the held value, data_b goes from 7 straight to 8, two edges after the synchroniser first sees the toggle
          {tog.meta ? ', plus one because its first flip-flop went metastable' : ''}. By then every bit has been still for at least two clock B periods.
        </p>
      </div>
    </FigureFrame>
  );
}
