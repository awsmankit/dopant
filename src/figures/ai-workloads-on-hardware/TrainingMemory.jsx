import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear as lin } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import {
  forwardFlopsPerToken,
  inferenceMemory,
  sig,
  trainingFlopsPerToken,
  trainingMemory,
  TRAINING_BYTES,
  transformerParams,
} from './workloadModel.js';
import { useWidth } from './useWidth.js';

// Aha: the same model needs 2 bytes per parameter to serve and 16 to train (before activations), and three
// times the arithmetic per token. A model that serves easily from one 80 GB device cannot train on it.

const DEVICE_GB = 80;
const EXAMPLE = transformerParams(32, 4096); // 6.44 billion
const P_MIN = 0.5;
const P_MAX = 15;
const SEG = ['#2457b5', '#6d8fd0', '#2a6b43', '#5c9a73', '#8fc4a0'];
const roundP = (v) => Math.round(Math.max(P_MIN, Math.min(P_MAX, v)) * 10) / 10;

export default function TrainingMemory() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [pB, setPB] = useState(Number((EXAMPLE / 1e9).toFixed(2))); // billions of parameters
  const N = pB * 1e9;
  const inf = inferenceMemory(N) / 1e9;
  const tr = trainingMemory(N) / 1e9;

  const W = narrow ? 400 : 680;
  const H = narrow ? 690 : 420;
  const fs = narrow ? 15 : 13;
  const chartTop = 40;
  const chartBot = narrow ? 330 : 300;
  const y = lin([0, 260], [chartBot, chartTop]);
  const xAxis = 56;
  const colW = 62;
  const xInf = xAxis + 30;
  const xTr = xInf + colW + 50;
  const trackY = H - 46;
  const tx = lin([P_MIN, P_MAX], [narrow ? 30 : 60, W - (narrow ? 30 : 40)]);
  const flopX = narrow ? 24 : 420;
  const flopY = narrow ? 404 : 50;
  const flopW = narrow ? 352 : 240;

  const segs = TRAINING_BYTES.map((r, i) => {
    const below = TRAINING_BYTES.slice(0, i).reduce((t, q) => t + (N * q.bytes) / 1e9, 0);
    return { ...r, i, y0: y(below), y1: y(below + (N * r.bytes) / 1e9) };
  });
  const fits = (gb) => gb <= DEVICE_GB;

  return (
    <div ref={wrapRef}>
      <FigureFrame
        title="Training needs eight times the memory of inference"
        kind="interactive"
        hint="Drag the orange dot along the model-size scale and watch which bar crosses the 80 GB line."
        caption="Serving a model needs its weights: 2 bytes per parameter in FP16. Training with the Adam optimiser in mixed precision keeps 16 bytes per parameter, and every token costs 6 FLOPs per parameter instead of 2."
        illustrative="memory before activations, which training must also store or recompute. 80 GB stands for one large accelerator."
        description={`A model of ${sig(pB)} billion parameters needs ${sig(inf)} GB for inference (FP16 weights) and ${sig(tr)} GB for training with mixed-precision Adam (2 + 2 + 4 + 4 + 4 = 16 bytes per parameter). Against an 80 GB device, inference ${fits(inf) ? 'fits' : 'does not fit'} and training ${fits(tr) ? 'fits' : 'does not fit'}. Per token, inference costs ${sig(forwardFlopsPerToken(N) / 1e9)} GFLOP and training ${sig(trainingFlopsPerToken(N) / 1e9)} GFLOP.`}
        controls={
          <>
            <Readout label="Model size" value={`${sig(pB)} billion parameters`} />
            <Readout label="Inference memory" value={`${sig(inf)} GB`} tone={fits(inf) ? 'good' : 'bad'} />
            <Readout label="Training memory" value={`${sig(tr)} GB`} tone={fits(tr) ? 'good' : 'bad'} />
          </>
        }
      >
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Memory for inference and training against model size">
          {[0, 50, 100, 150, 200, 250].map((v) => (
            <g key={v}>
              <line x1={xAxis} x2={xTr + colW + 10} y1={y(v)} y2={y(v)} stroke={ui.grid} />
              <text x={xAxis - 6} y={y(v) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>
                {v}
              </text>
            </g>
          ))}
          <text x={xAxis - 6} y={chartTop - 16} textAnchor="end" fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>
            GB
          </text>
          {/* inference: FP16 weights */}
          <rect x={xInf} y={y(inf)} width={colW} height={y(0) - y(inf)} fill={SEG[0]} />
          <text x={xInf + colW / 2} y={y(inf) - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.ink}>
            {sig(inf)}
          </text>
          <text x={xInf + colW / 2} y={chartBot + fs + 4} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
            Inference
          </text>
          <text x={xInf + colW / 2} y={chartBot + 2 * fs + 6} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>
            2 B per param
          </text>
          {/* training: five parts */}
          {segs.map(({ i, y0, y1, ...r }) => {
            return (
              <g key={r.id}>
                <rect x={xTr} y={y1} width={colW} height={y0 - y1} fill={SEG[i]} stroke="#fff" strokeWidth="0.8" />
                {y0 - y1 > fs - 2 && (
                  <text x={xTr + colW + 6} y={(y0 + y1) / 2 + 4} fontSize={fs - 3} fill={ui.ink2}>
                    {r.label} ({r.bytes} B)
                  </text>
                )}
              </g>
            );
          })}
          <text x={xTr + colW / 2} y={y(tr) - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.ink}>
            {sig(tr)}
          </text>
          <text x={xTr + colW / 2} y={chartBot + fs + 4} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
            Training
          </text>
          <text x={xTr + colW / 2} y={chartBot + 2 * fs + 6} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>
            16 B per param
          </text>
          {/* the device */}
          <line x1={xAxis} x2={xTr + colW + 8} y1={y(DEVICE_GB)} y2={y(DEVICE_GB)} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
          <text x={xAxis + 4} y={y(DEVICE_GB) - 6} fontSize={fs - 2} fontWeight="800" fill={ui.bad}>
            one 80 GB device
          </text>

          {/* FLOPs per token */}
          <g transform={`translate(${flopX} ${flopY})`}>
            <text x={0} y={0} fontSize={fs} fontWeight="800" fill={ui.ink}>
              FLOPs per token
            </text>
            {[
              { k: 'Forward: Y = X W', train: false },
              { k: 'Backward: dX = dY Wᵀ', train: true },
              { k: 'Backward: dW = Xᵀ dY', train: true },
            ].map((b, i) => {
              const bh = narrow ? 34 : 40;
              const yy = 14 + i * (bh + 8);
              return (
                <g key={b.k}>
                  <rect x={0} y={yy} width={flopW} height={bh} rx="6" fill={b.train ? '#e3f2e8' : '#dde6f6'} stroke={b.train ? ui.ok : ui.blue} />
                  <text x={10} y={yy + bh / 2 + 5} fontSize={fs - 2} fontWeight="700" fill={ui.ink}>
                    {b.k}
                  </text>
                  <text x={flopW - 10} y={yy + bh / 2 + 5} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>
                    2N = {sig(forwardFlopsPerToken(N) / 1e9)} G
                  </text>
                </g>
              );
            })}
            <text x={0} y={14 + 3 * ((narrow ? 34 : 40) + 8) + fs} fontSize={fs - 2} fill={ui.ink2}>
              <tspan fill={ui.blue} fontWeight="800">Inference: 2N</tspan>
              <tspan> · </tspan>
              <tspan fill={ui.ok} fontWeight="800">training: 6N = {sig(trainingFlopsPerToken(N) / 1e9)} GFLOP</tspan>
            </text>
          </g>

          {/* model-size track */}
          <line x1={tx(P_MIN)} x2={tx(P_MAX)} y1={trackY} y2={trackY} stroke={ui.ink2} strokeWidth="2" />
          {[1, 5, 10, 15].map((v) => (
            <g key={v}>
              <line x1={tx(v)} x2={tx(v)} y1={trackY - 4} y2={trackY + 4} stroke={ui.ink2} />
              <text x={tx(v)} y={trackY + fs + 6} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
                {v}
              </text>
            </g>
          ))}
          <line x1={tx(EXAMPLE / 1e9)} x2={tx(EXAMPLE / 1e9)} y1={trackY - 12} y2={trackY} stroke={ui.ink} strokeDasharray="2 2" />
          <text x={tx(EXAMPLE / 1e9)} y={trackY - 16} textAnchor="middle" fontSize={fs - 3} fill={ui.ink}>
            example model, 6.44
          </text>
          <text x={W / 2} y={H - 4} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>
            model size N (billion parameters)
          </text>
          <DragHandle
            svgRef={svgRef}
            x={tx(pB)}
            y={trackY}
            axis="x"
            label="Model size in billions of parameters"
            valueText={`${sig(pB)} billion parameters`}
            onDrag={(p) => setPB(roundP(tx.invert(p.x)))}
            onStep={(d, big) => setPB((v) => roundP(v + d * (big ? 2 : 0.5)))}
          />
        </svg>
      </FigureFrame>
    </div>
  );
}
