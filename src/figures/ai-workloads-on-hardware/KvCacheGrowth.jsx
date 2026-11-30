import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { inferenceMemory, kvCacheBytes, MODEL, sig, transformerParams } from './workloadModel.js';
import { useWidth } from './useWidth.js';

// Aha: the cache grows with every token of every sequence, while the weights stay fixed and are shared.
// A modest batch of long sequences needs more memory for its cache than for the whole model; sharing
// key-value heads (grouped-query attention) divides it.

const T_MAX = 8192;
const T_STEP = 256;
const SEQS = [1, 2, 4, 8, 16, 32, 64];
const WEIGHTS = inferenceMemory(transformerParams()); // 12.9 GB in FP16
const CARD = '#8e1f6b';

export default function KvCacheGrowth() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [tokens, setTokens] = useState(2048);
  const [seqIdx, setSeqIdx] = useState(2);
  const [kvHeads, setKvHeads] = useState(32);
  const seqs = SEQS[seqIdx];
  const perToken = kvCacheBytes({ kvHeads, tokens: 1 });
  const cache = kvCacheBytes({ kvHeads, tokens, sequences: seqs });

  const W = narrow ? 400 : 680;
  const fs = narrow ? 15 : 13;
  const x0 = narrow ? 30 : 50;
  const maxW = narrow ? 300 : 440;
  const cardH = narrow ? 96 : 104;
  const stepUp = 9;
  const frontTop = (narrow ? 92 : 72) + (SEQS.length - 1) * stepUp + 10; // room for the tallest stack
  const cardW = (tokens / T_MAX) * maxW;
  const shown = Math.min(seqIdx + 1, SEQS.length); // one drawn card per doubling
  const stackTopY = frontTop - (shown - 1) * stepUp;
  const barsY = frontTop + cardH + 66;
  const barH = 24;
  const H = barsY + 2 * (barH + 30) + 6;
  const scaleMax = Math.max(cache, WEIGHTS) * 1.08;
  const barMax = W - x0 - (narrow ? 20 : 150);
  const gb = (b) => `${sig(b / 1e9)} GB`;

  return (
    <div ref={wrapRef}>
      <FigureFrame
        title="The KV cache grows with every token"
        kind="interactive"
        hint="Drag the right edge of the cache to lengthen the context, and drag its top corner up to batch more sequences. Then switch to 8 key-value heads."
        caption="Each token leaves a key and a value vector in every layer, for every sequence. The cache grows with tokens × sequences, while the weights are fixed and shared, so long contexts and big batches soon need more memory for the cache than for the model."
        illustrative="the example model: 32 layers, 32 heads of 128 values (d_model = 4096), FP16, 12.9 GB of weights. Each card is one sequence; one card is drawn per doubling of the batch."
        description={`KV cache = 2 × 32 layers × ${kvHeads} key-value heads × 128 × ${tokens} tokens × ${seqs} sequence${seqs > 1 ? 's' : ''} × 2 bytes = ${gb(cache)} (${sig(perToken / 1024)} KiB per token per sequence). The FP16 weights are ${gb(WEIGHTS)}; the cache is ${sig(cache / WEIGHTS)} times the weights.`}
        controls={
          <>
            <Segmented
              label="Key-value heads"
              value={kvHeads}
              onChange={setKvHeads}
              options={[
                { value: 32, label: '32 (one per query head)' },
                { value: 8, label: '8 (grouped-query)' },
              ]}
            />
            <Readout label="Per token" value={`${(perToken / 1024).toLocaleString('en-US')} KiB`} />
            <Readout label="KV cache" value={gb(cache)} tone={cache > WEIGHTS ? 'bad' : undefined} />
          </>
        }
      >
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="KV cache size against context length and batch">
          {(narrow
            ? ['KV cache = 2 × layers × KV heads', '× head size × tokens × sequences × bytes']
            : ['KV cache = 2 × layers × KV heads × head size × tokens × sequences × bytes']
          ).map((line, i) => (
            <text key={line} x={x0 - 14} y={24 + i * (fs + 4)} fontSize={fs - 1} fontWeight="800" fill={ui.ink}>
              {line}
            </text>
          ))}
          <text x={x0 - 14} y={24 + (narrow ? 2 : 1) * (fs + 4) + 4} fontSize={fs - 1} fill={ui.ink2}>
            = 2 × {MODEL.layers} × {kvHeads} × {MODEL.headDim} × {tokens.toLocaleString('en-US')} × {seqs} × 2 B ={' '}
            <tspan fontWeight="800" fill={CARD}>
              {gb(cache)}
            </tspan>
          </text>

          {/* the stack of sequence cards, back to front */}
          {Array.from({ length: shown }, (_, i) => shown - 1 - i).map((k) => {
            const y = frontTop - k * stepUp;
            const x = x0 + k * stepUp;
            const front = k === 0;
            return (
              <g key={k}>
                <rect x={x} y={y} width={Math.max(cardW, 3)} height={cardH} fill={front ? '#f6e6f0' : '#efd5e5'} stroke={CARD} strokeWidth={front ? 1.6 : 1} />
                {front &&
                  Array.from({ length: MODEL.layers }, (_, l) => (
                    <line key={l} x1={x} x2={x + cardW} y1={y + ((l + 1) * cardH) / (MODEL.layers + 1)} y2={y + ((l + 1) * cardH) / (MODEL.layers + 1)} stroke={CARD} strokeOpacity={l % 2 ? 0.25 : 0.5} strokeWidth={kvHeads === 32 ? 1.6 : 0.6} />
                  ))}
              </g>
            );
          })}
          <text x={x0 - 8} y={frontTop + cardH / 2} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2} transform={`rotate(-90 ${x0 - 8} ${frontTop + cardH / 2})`}>
            32 layers
          </text>
          <text x={x0} y={frontTop + cardH + fs + 6} fontSize={fs - 2} fill={ui.ink2}>
            {tokens.toLocaleString('en-US')} tokens of context →
          </text>
          <text x={x0 + (shown - 1) * stepUp + cardW + 18} y={stackTopY + 12} fontSize={fs - 1} fontWeight="800" fill={CARD}>
            × {seqs} sequence{seqs > 1 ? 's' : ''}
          </text>

          <DragHandle
            svgRef={svgRef}
            x={x0 + cardW}
            y={frontTop + cardH / 2}
            axis="x"
            label="Context length in tokens"
            valueText={`${tokens} tokens`}
            onDrag={(p) => setTokens(Math.max(T_STEP, Math.min(T_MAX, Math.round((((p.x - x0) / maxW) * T_MAX) / T_STEP) * T_STEP)))}
            onStep={(d, big) => setTokens((t) => Math.max(T_STEP, Math.min(T_MAX, t + d * (big ? 4 : 1) * T_STEP)))}
          />
          <DragHandle
            svgRef={svgRef}
            x={x0 + (shown - 1) * stepUp + cardW}
            y={stackTopY}
            axis="y"
            label="Sequences in the batch"
            valueText={`${seqs} sequences`}
            onDrag={(p) => setSeqIdx(Math.max(0, Math.min(SEQS.length - 1, Math.round((frontTop - p.y) / stepUp))))}
            onStep={(d) => setSeqIdx((i) => Math.max(0, Math.min(SEQS.length - 1, i + d)))}
          />

          {/* cache against weights */}
          {[
            { label: 'KV cache', v: cache, color: CARD },
            { label: 'Weights (FP16, shared)', v: WEIGHTS, color: ui.ok },
          ].map((b, i) => {
            const y = barsY + i * (barH + 30);
            const w = (b.v / scaleMax) * barMax;
            return (
              <g key={b.label}>
                <text x={x0} y={y - 6} fontSize={fs - 1} fontWeight="800" fill={b.color}>
                  {b.label}
                </text>
                <rect x={x0} y={y} width={Math.max(w, 1)} height={barH} rx="3" fill={b.color} opacity="0.85" />
                <text x={narrow && w > barMax - 70 ? x0 + w - 6 : x0 + w + 6} y={y + barH / 2 + 5} textAnchor={narrow && w > barMax - 70 ? 'end' : 'start'} fontSize={fs - 1} fontWeight="800" fill={narrow && w > barMax - 70 ? '#fff' : ui.ink}>
                  {gb(b.v)}
                </text>
              </g>
            );
          })}
        </svg>
      </FigureFrame>
    </div>
  );
}
