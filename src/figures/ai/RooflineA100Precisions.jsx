import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { A100, attainable, ridge, region, fmt, ridgeLabel } from './rooflineModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// One memory system, four compute roofs (A100 40 GB, 2020 whitepaper). The learner drags a kernel along
// the intensity axis and picks a precision; the same kernel is compute-bound in FP32 and memory-bound
// on the Tensor Cores.

const BW = A100.bandwidthGBs;
const ROOFS = A100.roofs.map((r, i) => ({ ...r, color: [series[5], series[4], series[2], series[3]][i], ridge: ridge(r.tflops, BW) }));
const I_MIN = 0.1;
const I_MAX = 10000;
const clampLog = (v) => Math.min(4, Math.max(-1, v));

export default function RooflineA100Precisions() {
  const [logI, setLogI] = useState(Math.log10(62));
  const [sel, setSel] = useState('fp16tc');
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = narrow ? 440 : 420;
  const M = { l: narrow ? 64 : 66, r: 16, t: 24, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([I_MIN, I_MAX], [M.l, W - M.r]);
  const y = log10([0.1, 1000], [H - M.b, M.t]);
  const I = 10 ** logI;
  const rows = ROOFS.map((r) => ({ ...r, ceiling: attainable(I, r.tflops, BW), region: region(I, r.tflops, BW) }));
  const cur = rows.find((r) => r.id === sel);
  const ang = (Math.atan2(y(10) - y(1), x(10 / (BW / 1000)) - x(1 / (BW / 1000))) * 180) / Math.PI;
  const diagEnd = ROOFS[3].ridge;

  return (
    <FigureFrame
      title="A100: one memory roof, four compute roofs"
      kind="interactive"
      hint="Drag the kernel along the roof, then pick a precision. Watch the same kernel switch from compute-bound to memory-bound."
      caption="All four precisions share the 1555 GB/s diagonal. A faster format raises the flat roof and pushes the ridge to the right (12.5, 50.2, 100.3, 200.6 FLOP per byte), so a kernel needs more reuse per byte to use it."
      description={`Roofline of the A100 40 GB with a bandwidth diagonal of 1555 GB/s and flat roofs at 19.5 TFLOPS (FP32, ridge 12.5), 78 (FP16 non-tensor, ridge 50.2), 156 (TF32 tensor, ridge 100.3) and 312 (FP16/BF16 tensor, ridge 200.6). At the current intensity of ${fmt(I)} FLOP per byte: ${rows.map((r) => `${r.label} ${fmt(r.ceiling)} TFLOPS, ${r.region}-bound`).join('; ')}.`}
      controls={
        <div role="radiogroup" aria-label="Precision" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, width: '100%' }}>
          {rows.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={sel === r.id}
              onClick={() => setSel(r.id)}
              className="fk-readout"
              style={{ textAlign: 'left', cursor: 'pointer', borderColor: sel === r.id ? r.color : undefined, borderWidth: sel === r.id ? 3 : undefined, background: sel === r.id ? '#fff' : undefined }}
            >
              <span className="fk-readout__label" style={{ color: r.color }}>
                {r.label}: {r.tflops} TFLOPS, ridge {ridgeLabel(r.ridge)}
              </span>
              <span className="fk-readout__value fk-num">{fmt(r.ceiling)} TFLOPS</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: r.region === 'memory' ? ui.blue : ui.accent }}>{r.region === 'memory' ? 'memory-bound' : 'compute-bound'}</span>
            </button>
          ))}
        </div>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A100 roofline at four precisions with a draggable kernel">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="arithmetic intensity (FLOP per byte, log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="performance (TFLOPS, log scale)" fs={fs - 0.5} />
        {/* shared diagonal */}
        <line x1={x(I_MIN)} y1={y((BW * I_MIN) / 1000)} x2={x(diagEnd)} y2={y((BW * diagEnd) / 1000)} stroke={ui.ink} strokeWidth="3" />
        <HaloText transform={`translate(${x(0.14)} ${y((BW * 0.14) / 1000) - 9}) rotate(${ang})`} fontSize={fs} fontWeight="700" fill={ui.ink}>
          1555 GB/s, shared by all
        </HaloText>
        {ROOFS.map((r) => {
          const on = r.id === sel;
          return (
            <g key={r.id} onClick={() => setSel(r.id)} style={{ cursor: 'pointer' }}>
              <line x1={x(r.ridge)} x2={x(I_MAX)} y1={y(r.tflops)} y2={y(r.tflops)} stroke="transparent" strokeWidth="16" />
              <line x1={x(r.ridge)} x2={x(I_MAX)} y1={y(r.tflops)} y2={y(r.tflops)} stroke={r.color} strokeWidth={on ? 4.5 : 2.5} opacity={on ? 1 : 0.75} />
              <line x1={x(r.ridge)} x2={x(r.ridge)} y1={y(r.tflops)} y2={H - M.b} stroke={r.color} strokeDasharray="2 4" opacity={on ? 0.9 : 0.4} />
              <circle cx={x(r.ridge)} cy={y(r.tflops)} r={on ? 6 : 4.5} fill={ui.paper} stroke={r.color} strokeWidth="2.5" />
              <HaloText x={x(I_MAX) - 4} y={y(r.tflops) - 7} textAnchor="end" fontSize={fs - 0.5} fontWeight={on ? 800 : 600} fill={r.color}>
                {r.label} {r.tflops}
              </HaloText>
              <HaloText x={x(r.ridge) + 5} y={H - M.b - 6 - ROOFS.indexOf(r) * (fs + 3)} fontSize={fs - 1.5} fontWeight="700" fill={r.color}>
                {ridgeLabel(r.ridge)}
              </HaloText>
            </g>
          );
        })}
        <HaloText x={x(12.5) - 6} y={H - M.b - 6 - 4 * (fs + 3)} textAnchor="end" fontSize={fs - 1.5} fontWeight="700" fill={ui.ink2}>
          ridge points →
        </HaloText>
        {/* kernel */}
        <line x1={x(I)} x2={x(I)} y1={M.t} y2={H - M.b} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 4" />
        {rows.map((r) => (
          <circle key={r.id} cx={x(I)} cy={y(r.ceiling)} r="4" fill={r.color} opacity={r.id === sel ? 0 : 0.85} />
        ))}
        <DragHandle
          svgRef={svgRef}
          x={x(I)}
          y={y(cur.ceiling)}
          axis="x"
          label="Kernel intensity"
          valueText={`${fmt(I)} FLOP per byte: ${cur.label} allows ${fmt(cur.ceiling)} TFLOPS, ${cur.region}-bound`}
          onDrag={(p) => setLogI(clampLog(Math.log10(x.invert(p.x))))}
          onStep={(dir, big) => setLogI(clampLog(logI + dir * (big ? 1 : 0.1)))}
        />
        <HaloText x={x(I) + (I > 800 ? -12 : 12)} y={y(cur.ceiling) + 20} textAnchor={I > 800 ? 'end' : 'start'} fontSize={fs} fontWeight="800" fill={ui.accent}>
          {fmt(I)} FLOP/byte → {fmt(cur.ceiling)} TFLOPS
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
