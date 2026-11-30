import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { MONO } from '../verilog-systemverilog-basics/hdlStyle.js';
import { DOT_TERMS, LANE_OPTIONS, LANES_YOSYS_CELLS, lanes } from './rtlModel.js';

// One parameter, LANES, from one shared multiplier to 64. The learner drags the knob on the LANES
// scale under the lanes; the bars show cycles per dot product and the cells Yosys built.

const TRACK = { x0: 22, x1: 178, y: 206 };
const MAX_CELLS = LANES_YOSYS_CELLS[64];
const fmt = (n) => n.toLocaleString('en-US');

export default function DotLanes() {
  const svgRef = useRef(null);
  const [idx, setIdx] = useState(3);
  const n = LANE_OPTIONS[idx];
  const r = lanes(n);
  const step = (TRACK.x1 - TRACK.x0) / (LANE_OPTIONS.length - 1);
  const hx = TRACK.x0 + idx * step;

  // Lane grid inside (10..190, 14..150).
  const cols = Math.min(n, 8);
  const rowsN = Math.ceil(n / 8);
  const cw = 170 / cols;
  const ch = Math.min(56, 128 / rowsN);
  const big = cw > 30 && ch > 26;

  const BAR = { x: 214, w: 44, top: 30, h: 150 };
  const cycH = (r.cycles / DOT_TERMS) * BAR.h;
  const cellH = (r.cells / MAX_CELLS) * BAR.h;

  return (
    <FigureFrame
      title="One parameter from shared to unrolled"
      kind="interactive"
      hint="Drag the orange knob along the LANES scale (or use the arrow keys)."
      caption="Each doubling of LANES doubles the multipliers and halves the cycles, so the cells Yosys built times the cycles stays roughly the same. The source code does not change: only the parameter."
      illustrative="cell counts are Yosys generic gates with no cell library; a real library gives different numbers but the same trend."
      description={`LANES = ${n}: ${r.multipliers} multipliers, ${r.cycles} cycles per 64-term dot product, ${r.flops} flip-flops, ${r.finalAdders} adders at the end, ${fmt(r.cells)} cells in Yosys, cells times cycles ${fmt(r.cellCycles)}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox="0 0 340 236" role="group" aria-label="Multiply-accumulate lanes, the LANES scale and two bars" style={{ maxWidth: 560, margin: '0 auto' }}>
        <text x={100} y={10} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
          {`${n} lane${n > 1 ? 's' : ''}: multiply + 26-bit sum`}
        </text>
        {Array.from({ length: n }, (_, i) => {
          const c = i % 8;
          const rr = Math.floor(i / 8);
          const x = 10 + c * cw;
          const y = 16 + rr * ch;
          return (
            <g key={i}>
              <rect x={x + 1.5} y={y + 1.5} width={cw - 3} height={ch - 3} rx={Math.min(5, cw / 6)} fill="#fff3df" stroke={ui.accent} strokeWidth={big ? 1.6 : 0.8} />
              {big && (
                <text x={x + cw / 2} y={y + ch / 2 + 4} textAnchor="middle" fontSize={Math.min(13, cw / 4)} fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
                  ×+
                </text>
              )}
            </g>
          );
        })}
        {(() => {
          const gy = 16 + rowsN * ch + 4;
          return (
            <g>
              <line x1={100} y1={gy - 4} x2={100} y2={gy + 8} stroke={ui.ink2} strokeWidth="1.5" />
              <rect x={66} y={gy + 8} width={68} height={20} rx="5" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.4" />
              <text x={100} y={gy + 22} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink}>
                {n === 1 ? 'sum = acc' : `add ${n} sums`}
              </text>
            </g>
          );
        })()}

        {/* LANES scale */}
        <line x1={TRACK.x0} y1={TRACK.y} x2={TRACK.x1} y2={TRACK.y} stroke={ui.ink2} strokeWidth="2" />
        {LANE_OPTIONS.map((v, i) => (
          <g key={v}>
            <line x1={TRACK.x0 + i * step} y1={TRACK.y - 4} x2={TRACK.x0 + i * step} y2={TRACK.y + 4} stroke={ui.ink2} strokeWidth="1.4" />
            <text x={TRACK.x0 + i * step} y={TRACK.y + 18} textAnchor="middle" fontSize="10.5" fontWeight={i === idx ? 800 : 400} fill={i === idx ? ui.accent : ui.ink2} className="fk-num">
              {v}
            </text>
          </g>
        ))}
        <text x={TRACK.x0 - 4} y={TRACK.y - 10} fontSize="10.5" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
          LANES
        </text>
        <DragHandle
          svgRef={svgRef}
          x={hx}
          y={TRACK.y}
          axis="x"
          label="LANES"
          valueText={`${n} lanes`}
          onDrag={({ x }) => setIdx(Math.max(0, Math.min(LANE_OPTIONS.length - 1, Math.round((x - TRACK.x0) / step))))}
          onStep={(d) => setIdx((i) => Math.max(0, Math.min(LANE_OPTIONS.length - 1, i + d)))}
        />

        {/* bars */}
        {[
          { x: BAR.x, h: cycH, label: 'cycles', value: r.cycles, color: ui.blue },
          { x: BAR.x + 64, h: cellH, label: 'cells', value: fmt(r.cells), color: ui.accent },
        ].map((b) => (
          <g key={b.label}>
            <rect x={b.x} y={BAR.top} width={BAR.w} height={BAR.h} fill="none" stroke={ui.grid} strokeWidth="1.2" />
            <rect x={b.x} y={BAR.top + BAR.h - b.h} width={BAR.w} height={Math.max(b.h, 1.5)} fill={b.color} opacity="0.85" style={{ transition: 'all 200ms' }} />
            <text x={b.x + BAR.w / 2} y={BAR.top - 6} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink} className="fk-num">
              {b.value}
            </text>
            <text x={b.x + BAR.w / 2} y={BAR.top + BAR.h + 14} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
              {b.label}
            </text>
          </g>
        ))}
        <text x={BAR.x + 54} y={BAR.top + BAR.h + 30} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>
          per 64-term dot product · Yosys
        </text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title" style={{ fontFamily: MONO, fontSize: 14 }}>dot_lanes #(.LANES({n}))</p>
        <p>
          <span className="fk-num">{r.multipliers}</span> multiplier{n > 1 ? 's' : ''}, <span className="fk-num">{r.cycles}</span> cycle{r.cycles > 1 ? 's' : ''} per dot product,{' '}
          <span className="fk-num">{fmt(r.flops)}</span> flip-flops (26 per lane), <span className="fk-num">{fmt(r.cells)}</span> cells. Cells × cycles ={' '}
          <strong className="fk-num">{fmt(r.cellCycles)}</strong>.
        </p>
      </div>
    </FigureFrame>
  );
}
