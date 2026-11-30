import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { LogTicksX, LogTicksY, HaloText } from '../ai/PlotAxes.jsx';
import { useNarrow } from '../ai/useNarrow.js';
import { GPUS, attainable, ridge, generationGrowth } from './rooflineLessonsModel.js';

// Three NVIDIA generations on one roofline plot (dense FP16 Tensor Core peak, memory bandwidth). The
// learner picks a chip by clicking its roof, then drags its flat roof (peak) or its diagonal
// (bandwidth) and watches the ridge = peak / bandwidth move.

const COLORS = { v100: series[2], a100: series[3], h100: series[1] };
const I_MIN = 1;
const I_MAX = 10000;
const P_MIN = 0.5;
const P_MAX = 3000;
const X_BW = 2; // the bandwidth handle sits on the diagonal at this intensity
const growth = generationGrowth();

const fmt0 = (v) => Math.round(v).toLocaleString('en-US');
const fmtPeak = (v) => (v >= 100 ? String(Number(v.toFixed(1))) : v.toPrecision(3));
const fmtBw = (v) => (v >= 1000 ? `${Number((v / 1000).toFixed(2))} TB/s` : `${Math.round(v)} GB/s`);

export default function RidgeByGeneration() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [sel, setSel] = useState('h100');
  const [edit, setEdit] = useState(null); // { peak, bw } overrides for the selected chip
  const W = narrow ? 460 : 680;
  const H = narrow ? 440 : 410;
  const M = { l: narrow ? 62 : 66, r: 16, t: 20, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([I_MIN, I_MAX], [M.l, W - M.r]);
  const y = log10([P_MIN, P_MAX], [H - M.b, M.t]);

  const base = GPUS.find((g) => g.id === sel);
  const cur = { ...base, ...(edit ?? {}) };
  cur.ridge = ridge(cur.peak, cur.bw);
  const edited = edit !== null;

  const select = (id) => {
    setSel(id);
    setEdit(null);
  };
  const setPeak = (p) => setEdit({ peak: Math.min(2500, Math.max((cur.bw * 4) / 1000, 20, p)), bw: cur.bw });
  const setBw = (b) => setEdit({ peak: cur.peak, bw: Math.min((cur.peak * 1000) / 4, Math.max(300, b)) }); // keep the ridge right of the handle

  const roofPath = (g) => {
    const r = ridge(g.peak, g.bw);
    return `M${x(I_MIN)},${y(attainable(I_MIN, g.peak, g.bw))} L${x(r)},${y(g.peak)} L${x(I_MAX)},${y(g.peak)}`;
  };
  const others = GPUS.filter((g) => g.id !== sel);
  const color = COLORS[sel];
  const peakHandleX = narrow ? 3000 : 4000;

  return (
    <FigureFrame
      title="The ridge point moves right each generation"
      kind="interactive"
      hint="Click a chip's roof to pick it, then drag its flat roof up or its slope down. The ridge, where they meet, slides right."
      caption={`The ridge is peak ÷ bandwidth: the intensity a kernel needs before the chip can run at full speed. From V100 to H100, compute grew ${growth.compute.toFixed(1)}× but bandwidth only ${growth.bandwidth.toFixed(1)}×, so the ridge moved from 139 to 295 FLOP per byte and kernels need about twice the reuse.`}
      illustrative="Peaks are dense FP16 on the Tensor Cores; the H100 SXM values are from its 2023 datasheet (1,979 TFLOPS with sparsity, halved). Dragging changes the selected chip only in this drawing."
      description={`Log-log roofline plot of three GPUs: V100 (125 TFLOPS, 900 GB/s, ridge 139), A100 40 GB (312 TFLOPS, 1,555 GB/s, ridge 201) and H100 SXM (989.5 TFLOPS, 3.35 TB/s, ridge 295). Selected: ${cur.name}${edited ? ' (edited)' : ''} with ${fmtPeak(cur.peak)} TFLOPS and ${fmtBw(cur.bw)}, so the ridge is ${fmt0(cur.ridge)} FLOP per byte.`}
      controls={
        <>
          <Readout label="Chip" value={`${cur.name}${edited ? ' (edited)' : ''}`} />
          <Readout label="Ridge = peak ÷ bandwidth" value={`${fmtPeak(cur.peak)} TFLOPS ÷ ${fmtBw(cur.bw)} = ${fmt0(cur.ridge)} FLOP/byte`} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            {GPUS.map((g) => (
              <Button key={g.id} primary={g.id === sel} aria-pressed={g.id === sel} onClick={() => select(g.id)}>
                {g.name}
              </Button>
            ))}
            <Button onClick={() => setEdit(null)} disabled={!edited}>
              Back to datasheet
            </Button>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Rooflines of three GPU generations">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="arithmetic intensity (FLOP per byte, log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} ticks={[1, 10, 100, 1000]} label="TFLOPS (log scale)" fs={fs - 0.5} titleGap={46} />

        {others.map((g) => (
          <g
            key={g.id}
            onClick={() => select(g.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select(g.id))}
            role="button"
            tabIndex={0}
            aria-label={`Pick ${g.name}: ${g.peak} TFLOPS, ${fmtBw(g.bw)}, ridge ${fmt0(g.ridge)}`}
            style={{ cursor: 'pointer' }}
            className="fk-drag"
          >
            <path d={roofPath(g)} fill="none" stroke="transparent" strokeWidth="16" />
            <path d={roofPath(g)} fill="none" stroke={COLORS[g.id]} strokeWidth="2" opacity="0.55" strokeDasharray="7 4" />
            <circle cx={x(g.ridge)} cy={y(g.peak)} r="4.5" fill={COLORS[g.id]} opacity="0.7" />
            <HaloText x={x(I_MAX) - 4} y={y(g.peak) - 6} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={COLORS[g.id]}>
              {g.name}
            </HaloText>
          </g>
        ))}

        {/* the selected chip */}
        <path d={roofPath(cur)} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
        <line x1={x(cur.ridge)} x2={x(cur.ridge)} y1={y(cur.peak)} y2={H - M.b} stroke={color} strokeDasharray="3 4" />
        <circle cx={x(cur.ridge)} cy={y(cur.peak)} r="7" fill={ui.paper} stroke={color} strokeWidth="3" />
        <HaloText x={x(cur.ridge) + 6} y={H - M.b - 10} fontSize={fs} fontWeight="800" fill={color}>
          ridge {fmt0(cur.ridge)}
        </HaloText>
        <HaloText x={x(cur.ridge) - 10} y={y(cur.peak) - 12} textAnchor="end" fontSize={fs} fontWeight="800" fill={color}>
          {cur.name}: {fmtPeak(cur.peak)} TFLOPS
        </HaloText>
        <HaloText x={x(X_BW) + 14} y={y(attainable(X_BW, cur.peak, cur.bw)) + 18} fontSize={fs - 0.5} fontWeight="700" fill={color}>
          {fmtBw(cur.bw)}
        </HaloText>

        <DragHandle
          svgRef={svgRef}
          x={x(peakHandleX)}
          y={y(cur.peak)}
          axis="y"
          label={`${cur.name} peak compute`}
          valueText={`${fmtPeak(cur.peak)} TFLOPS, ridge ${fmt0(cur.ridge)} FLOP per byte`}
          onDrag={(p) => setPeak(y.invert(p.y))}
          onStep={(dir, big) => setPeak(cur.peak * (big ? 1.5 : 1.1) ** dir)}
        />
        <DragHandle
          svgRef={svgRef}
          x={x(X_BW)}
          y={y(attainable(X_BW, cur.peak, cur.bw))}
          axis="y"
          label={`${cur.name} memory bandwidth`}
          valueText={`${fmtBw(cur.bw)}, ridge ${fmt0(cur.ridge)} FLOP per byte`}
          onDrag={(p) => setBw((y.invert(p.y) * 1000) / X_BW)}
          onStep={(dir, big) => setBw(cur.bw * (big ? 1.5 : 1.1) ** dir)}
        />
      </svg>
    </FigureFrame>
  );
}
