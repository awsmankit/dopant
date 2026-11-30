import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { ATTENTION, H100, weightBytes, kvBytes, maxBatch, decodeStep, cacheCeiling, fmt } from './memorySystemsModel.js';
import { useNarrow, pressKeys } from './useNarrow.js';

// An 80 GB H100 drawn as one bar: the 6.44 B model's FP16 weights, then one KV cache per sequence in the
// batch. The learner drags the end of the caches to batch more sequences; the plot below shows the
// memory-bound decode throughput B / ((W + B × K) / bandwidth) rising, flattening and hitting the wall
// where memory is full. Sharing KV heads shrinks each cache four times.

const GB = 1e9;
const B_AXIS = 256;
const Y_MAX = 13000;
const COL = { w: series[0], kv: series[2], free: '#fffaf0' };

export default function KvCacheBatch() {
  const [mode, setMode] = useState('mha');
  const [B, setB] = useState(8);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const att = ATTENTION.find((a) => a.id === mode);
  const share = att.share;
  const bMax = maxBatch({ share });
  const b = Math.min(B, bMax);
  const step = decodeStep(b, { share });
  const Wb = weightBytes(16);
  const K = kvBytes({ share });

  const W = narrow ? 420 : 700;
  const fs = narrow ? 14.5 : 12.5;
  const M = { l: narrow ? 56 : 64, r: 18 };
  const xGB = linear([0, H100.capacityGB], [M.l, W - M.r]);
  const barY = 78;
  const barH = 40;
  const plotTop = barY + barH + 70;
  const plotBot = plotTop + (narrow ? 230 : 190);
  const H = plotBot + 52;
  const xB = linear([0, B_AXIS], [M.l, W - M.r]);
  const y = linear([0, Y_MAX], [plotBot, plotTop]);
  const kvEndGB = (Wb + b * K) / GB;
  const setFromGB = (gb) => setB(Math.max(1, Math.min(bMax, Math.round((gb * GB - Wb) / K))));

  const curve = (sh) => {
    const m = maxBatch({ share: sh });
    const pts = [];
    for (let k = 1; k <= Math.min(m, B_AXIS); k++) pts.push(`${xB(k)},${y(decodeStep(k, { share: sh }).tokensPerS)}`);
    return { d: `M${pts.join(' L')}`, m };
  };

  const blockPx = xGB(K / GB) - xGB(0);

  return (
    <FigureFrame
      title="The KV cache fills the memory"
      kind="interactive"
      hint="Drag the orange handle at the end of the KV caches to batch more sequences, and switch the attention type at the top."
      caption={`Each decode step reads the weights once for the whole batch, plus every sequence’s own KV cache. Batching shares the weight read, so throughput climbs, but the caches add bytes and fill the memory: with full multi-head attention only ${maxBatch()} sequences fit and the ceiling is ${fmt(cacheCeiling())} tokens per second. Sharing KV heads makes each cache four times smaller and raises both limits.`}
      illustrative="memory time only (compute, activations and other overheads are ignored); 6.44 B-parameter model (32 layers, width 4096) with FP16 weights and cache, 2048-token context, H100 SXM 80 GB at 3.35 TB/s."
      description={`${att.long}: KV cache ${fmt(K / GB, 2)} GB per sequence. Batch ${b}: weights ${fmt(Wb / GB, 1)} GB plus caches ${fmt((b * K) / GB, 1)} GB is ${fmt(step.usedGB, 1)} GB of 80 GB, read in ${fmt(step.ms, 2)} ms per step at 3.35 TB/s, so ${fmt(step.tokensPerS)} tokens per second. At most ${bMax} sequences fit; the ceiling as the batch grows is ${fmt(cacheCeiling({ share }))} tokens per second.`}
      controls={
        <>
          <Readout label="Sequences in the batch" value={`${b} of ${bMax} max`} tone={b === bMax ? 'bad' : undefined} />
          <Readout label="Bytes read per step" value={`${fmt(step.usedGB, 1)} GB`} />
          <Readout label="Time per step" value={`${fmt(step.ms, 2)} ms`} />
          <Readout label="Throughput" value={`${fmt(step.tokensPerS)} tok/s`} tone="good" />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Memory filled by weights and KV caches, and decode throughput against batch size" style={{ userSelect: 'none' }}>
        {/* attention type */}
        <g role="radiogroup" aria-label="Attention type">
          {ATTENTION.map((a, k) => {
            const bw = narrow ? 196 : 230;
            const bx = W / 2 - bw - 6 + k * (bw + 12);
            const sel = a.id === mode;
            return (
              <g key={a.id} role="radio" aria-checked={sel} tabIndex={0} className="fk-drag" style={{ cursor: 'pointer' }} onClick={() => setMode(a.id)} onKeyDown={pressKeys(() => setMode(a.id))}>
                <rect x={bx} y={6} width={bw} height={34} rx="17" fill={sel ? ui.accent : '#fffaf0'} stroke={sel ? ui.accent : '#dfc59a'} strokeWidth="1.6" />
                <rect x={bx - 3} y={3} width={bw + 6} height={40} rx="20" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
                <text x={bx + bw / 2} y={28} textAnchor="middle" fontSize={fs} fontWeight="800" fill={sel ? '#fff' : ui.ink}>
                  {a.label}: {fmt(kvBytes({ share: a.share }) / GB, 2)} GB each
                </text>
              </g>
            );
          })}
        </g>

        {/* the memory bar */}
        <text x={M.l} y={barY - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>H100 memory, 80 GB</text>
        <rect x={xGB(0)} y={barY} width={xGB(80) - xGB(0)} height={barH} fill={COL.free} stroke={ui.ink2} strokeWidth="1.2" />
        <rect x={xGB(0)} y={barY} width={xGB(Wb / GB) - xGB(0)} height={barH} fill={COL.w} />
        <text x={(xGB(0) + xGB(Wb / GB)) / 2} y={barY + barH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">weights</text>
        <rect x={xGB(Wb / GB)} y={barY} width={xGB(kvEndGB) - xGB(Wb / GB)} height={barH} fill={COL.kv} />
        {blockPx >= 3 &&
          Array.from({ length: b - 1 }, (_, k) => {
            const xx = xGB((Wb + (k + 1) * K) / GB);
            return <line key={k} x1={xx} x2={xx} y1={barY} y2={barY + barH} stroke="#fff" strokeOpacity="0.7" strokeWidth="1" />;
          })}
        {xGB(kvEndGB) - xGB(Wb / GB) > 70 && (
          <text x={(xGB(Wb / GB) + xGB(kvEndGB)) / 2} y={barY + barH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">
            {b} KV caches
          </text>
        )}
        {xGB(80) - xGB(kvEndGB) > 60 && (
          <text x={(xGB(kvEndGB) + xGB(80)) / 2} y={barY + barH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>free</text>
        )}
        {[0, 20, 40, 60, 80].map((v) => (
          <text key={v} x={xGB(v)} y={barY + barH + 16} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2}>{v} GB</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={xGB(kvEndGB)}
          y={barY + barH / 2}
          axis="x"
          label="Number of sequences in the batch"
          valueText={`${b} sequences, ${fmt(step.usedGB, 1)} GB used`}
          onDrag={(pt) => setFromGB(xGB.invert(pt.x))}
          onStep={(d, big) => setB(Math.max(1, Math.min(bMax, b + d * (big ? 10 : 1))))}
        />

        {/* throughput against batch */}
        {[0, 3000, 6000, 9000, 12000].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{fmt(v)}</text>
          </g>
        ))}
        {[0, 64, 128, 192, 256].map((v) => (
          <text key={v} x={xB(v)} y={plotBot + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={plotBot + 36} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink2}>sequences in the batch</text>
        <text transform={`translate(13 ${(plotTop + plotBot) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink2}>tokens per second</text>
        {ATTENTION.map((a) => {
          const c = curve(a.share);
          const sel = a.id === mode;
          const ceil = cacheCeiling({ share: a.share });
          return (
            <g key={a.id} opacity={sel ? 1 : 0.35}>
              <line x1={M.l} x2={W - M.r} y1={y(ceil)} y2={y(ceil)} stroke={COL.kv} strokeDasharray="6 4" strokeWidth="1.4" />
              <text x={W - M.r - 4} y={y(ceil) - 5} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={COL.kv}>
                {a.label} ceiling {fmt(ceil)}
              </text>
              <path d={c.d} fill="none" stroke={sel ? ui.ink : ui.ink2} strokeWidth={sel ? 3 : 2} />
              <line x1={xB(c.m)} x2={xB(c.m)} y1={y(decodeStep(c.m, { share: a.share }).tokensPerS) - 12} y2={y(decodeStep(c.m, { share: a.share }).tokensPerS) + 12} stroke={ui.bad} strokeWidth="3" />
              {sel && (
                <text x={xB(c.m) + (xB(c.m) > W - 120 ? -8 : 6)} y={y(decodeStep(c.m, { share: a.share }).tokensPerS) + (xB(c.m) > W - 120 ? -14 : 4)} fontSize={fs - 1} fontWeight="700" fill={ui.bad} textAnchor={xB(c.m) > W - 120 ? 'end' : 'start'} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
                  memory full at {c.m}
                </text>
              )}
            </g>
          );
        })}
        <circle cx={xB(b)} cy={y(step.tokensPerS)} r="7" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        <text x={xB(b) + 10} y={y(step.tokensPerS) - 10} fontSize={fs} fontWeight="800" fill={ui.accent} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
          {fmt(step.tokensPerS)} tok/s
        </text>
      </svg>
    </FigureFrame>
  );
}
