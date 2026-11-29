import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { decadeTicks, log10 } from '../kit/scales.js';
import { attainable, layerIntensity } from './startModel.js';

// One 4096 × 4096 bf16 linear layer, y = x @ W, on an example chip with 100 TOPS and 1 TB/s (the
// chapter's check question). Drag the batch size along the curve: at small batches the layer reads a
// whole matrix of weights for very little arithmetic, so memory decides the speed.

const PEAK = 100e12;
const BW = 1e12;
const RIDGE = PEAK / BW; // 100 ops per byte
const W = 640;
const H = 340;
const M = { l: 62, r: 22, t: 22, b: 50 };
const xs = log10([1, 1024], [M.l, W - M.r]);
const ys = log10([0.5, 1000], [H - M.b, M.t]);
const BATCHES = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024];

const fmtOps = (v) => (v >= 1e9 ? `${(v / 1e9).toPrecision(3)} billion` : `${(v / 1e6).toPrecision(3)} million`);

export default function OpIntensity() {
  const svgRef = useRef(null);
  const [batch, setBatch] = useState(1);
  const r = layerIntensity(batch);
  const rate = attainable(r.intensity, PEAK, BW);
  const memoryBound = r.intensity < RIDGE;

  const curve = [];
  for (let b = 1; b <= 1024; b *= 1.15) curve.push(`${xs(b)},${ys(layerIntensity(b).intensity)}`);
  curve.push(`${xs(1024)},${ys(layerIntensity(1024).intensity)}`);

  const snap = (b) => BATCHES.reduce((best, c) => (Math.abs(Math.log2(c) - Math.log2(b)) < Math.abs(Math.log2(best) - Math.log2(b)) ? c : best), 1);

  return (
    <FigureFrame
      title="The same op wants different hardware"
      kind="interactive"
      hint="Drag the orange dot along the curve to change the batch size."
      caption="Below the dashed line, the chip finishes the arithmetic faster than memory can deliver the weights, so a bigger matrix unit would not help. Above it, the compute units are the limit."
      description={`Batch ${batch}: ${fmtOps(r.ops)} operations, ${(r.bytes / 1e6).toFixed(1)} million bytes, ${r.intensity.toFixed(1)} operations per byte. On a 100 TOPS, 1 TB/s chip it is ${memoryBound ? 'memory-bound' : 'compute-bound'} and runs at ${(rate / 1e12).toFixed(1)} TOPS.`}
      controls={
        <>
          <Readout label="Batch (tokens)" value={batch} />
          <Readout label="Operations per byte" value={r.intensity < 10 ? r.intensity.toFixed(1) : Math.round(r.intensity)} />
          <Readout label="Speed on the example chip" value={`${(rate / 1e12).toPrecision(3)} TOPS`} tone={memoryBound ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Operations per byte against batch size">
        <rect x={M.l} y={ys(RIDGE)} width={W - M.l - M.r} height={H - M.b - ys(RIDGE)} fill={ui.blue} opacity="0.06" />
        <rect x={M.l} y={M.t} width={W - M.l - M.r} height={ys(RIDGE) - M.t} fill={ui.ok} opacity="0.06" />
        <text x={W - M.r - 8} y={H - M.b - 10} textAnchor="end" fontSize="13" fontWeight="700" fill={ui.blue}>limited by memory</text>
        <text x={W - M.r - 8} y={M.t + 18} textAnchor="end" fontSize="13" fontWeight="700" fill={ui.ok}>limited by compute</text>
        {decadeTicks(1, 1000).map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v}</text>
          </g>
        ))}
        {[1, 4, 16, 64, 256, 1024].map((v) => (
          <text key={`x${v}`} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize="12" fill={ui.ink2}>{v}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="12.5" fill={ui.ink}>batch size (tokens)</text>
        <text x={16} y={(M.t + H - M.b) / 2} textAnchor="middle" fontSize="12.5" fill={ui.ink} transform={`rotate(-90 16 ${(M.t + H - M.b) / 2})`}>operations per byte</text>
        <line x1={M.l} x2={W - M.r} y1={ys(RIDGE)} y2={ys(RIDGE)} stroke={ui.ink} strokeDasharray="6 4" />
        <text x={M.l + 6} y={ys(RIDGE) - 6} fontSize="12" fill={ui.ink}>example chip balance: 100 TOPS ÷ 1 TB/s = 100 ops/byte</text>
        <polyline points={curve.join(' ')} fill="none" stroke={ui.accent} strokeWidth="3" />
        <DragHandle
          svgRef={svgRef}
          x={xs(batch)}
          y={ys(r.intensity)}
          axis="x"
          label="Batch size"
          valueText={`batch ${batch}, ${r.intensity.toFixed(1)} operations per byte`}
          onDrag={({ x }) => setBatch(snap(xs.invert(Math.min(W - M.r, Math.max(M.l, x)))))}
          onStep={(dir) => setBatch((b) => BATCHES[Math.min(BATCHES.length - 1, Math.max(0, BATCHES.indexOf(b) + dir))])}
        />
      </svg>
    </FigureFrame>
  );
}
