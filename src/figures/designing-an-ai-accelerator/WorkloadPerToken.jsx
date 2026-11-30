import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { decodeStep, kvBytesPerToken, WORKLOAD } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: one decode step reads every weight and the KV cache once and does about two operations per byte
// it reads, at any context length. The bytes bar and the operations bar are drawn on scales where
// 1 GB lines up with 2 GOP, so the two bars stay the same length.

const CONTEXTS = [256, 512, 1024, 2048, 4096, 8192];
const GB = 1e9;

export default function WorkloadPerToken() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [context, setContext] = useState(WORKLOAD.context);
  const [bits, setBits] = useState(8);
  const s = decodeStep({ context, weightBits: bits });

  const W = narrow ? 380 : 680;
  const fs = narrow ? 14 : 13;
  const L = 16;
  const R = W - 16;
  const xb = linear([0, 2.2], [L, R]); // GB
  const xo = linear([0, 4.4], [L, R]); // GOP, so that 1 GB lines up with 2 GOP
  const barH = 34;
  const yBytes = 46;
  const yOps = 176;
  const H = 278;

  const snap = (c) => CONTEXTS.reduce((b, v) => (Math.abs(Math.log2(v / c)) < Math.abs(Math.log2(b / c)) ? v : b), CONTEXTS[0]);
  const setFromX = (x) => {
    const kvGB = xb.invert(Math.max(L, Math.min(R, x))) - s.weightBytes / GB;
    setContext(snap(Math.max(1, (kvGB * GB) / kvBytesPerToken())));
  };
  const step = (d) => setContext((c) => CONTEXTS[Math.max(0, Math.min(CONTEXTS.length - 1, CONTEXTS.indexOf(c) + d))]);
  const toggleBits = () => setBits((b) => (b === 8 ? 4 : 8));

  const wEnd = xb(s.weightBytes / GB);
  const kvEnd = xb(s.bytes / GB);
  const oW = xo(s.weightOps / GB);
  const oEnd = xo(s.ops / GB);
  const label = (x0, x1, text, y, color = '#fff') =>
    x1 - x0 > text.length * fs * 0.56 + 8 ? (
      <text x={(x0 + x1) / 2} y={y + barH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={color} pointerEvents="none">
        {text}
      </text>
    ) : null;

  const fmtGB = (v) => `${(v / GB).toFixed(v / GB < 1 ? 3 : 2)} GB`;

  return (
    <FigureFrame
      title="One token: how many bytes, how many operations"
      kind="interactive"
      hint="Drag the orange end of the KV cache to change the context length, and click the weights block to switch between 8-bit and 4-bit weights."
      caption="Every new token reads all the weights and the whole KV cache, and does only about two operations for each byte it reads. That ratio barely moves with context, so decode will wait on memory, not on arithmetic."
      illustrative="the exercise model (24 layers, hidden size 2,048, INT8 KV cache); embeddings and small vector work are left out."
      description={`Context ${context} tokens, ${bits}-bit weights: ${fmtGB(s.weightBytes)} of weights plus ${fmtGB(s.kvBytes)} of KV cache, ${fmtGB(s.bytes)} read per token; ${(s.ops / GB).toFixed(2)} billion operations; ${s.intensity.toFixed(1)} operations per byte.`}
      controls={
        <>
          <Readout label="Context" value={`${context.toLocaleString('en-GB')} tokens`} />
          <Readout label="Read per token" value={fmtGB(s.bytes)} />
          <Readout label="Work per token" value={`${(s.ops / GB).toFixed(2)} GOP`} />
          <Readout label="Operations per byte" value={s.intensity.toFixed(1)} tone="bad" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bytes and operations for one decode step">
          <text x={L} y={yBytes - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>Bytes read for one token: {fmtGB(s.bytes)}</text>
          <g
            role="button"
            tabIndex={0}
            aria-label={`Weights: ${bits}-bit. Press to switch to ${bits === 8 ? 4 : 8}-bit.`}
            onClick={toggleBits}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleBits();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect x={L} y={yBytes} width={wEnd - L} height={barH} fill={ui.blue} rx="3" />
            {label(L, wEnd, narrow ? `weights ${bits}-bit` : `weights, ${bits}-bit: ${fmtGB(s.weightBytes)} (click)`, yBytes)}
          </g>
          <rect x={wEnd} y={yBytes} width={Math.max(0, kvEnd - wEnd)} height={barH} fill={ui.accentSoft} />
          {label(wEnd, kvEnd, narrow ? 'KV' : 'KV cache', yBytes, ui.ink)}
          <DragHandle
            svgRef={svgRef}
            x={kvEnd}
            y={yBytes + barH / 2}
            axis="x"
            label="Context length"
            valueText={`${context} tokens of context, ${fmtGB(s.kvBytes)} of KV cache`}
            onDrag={({ x }) => setFromX(x)}
            onStep={(d) => step(d)}
          >
            <rect x={-6} y={-barH / 2 - 6} width={12} height={barH + 12} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          {[0, 0.5, 1, 1.5, 2].map((v) => (
            <g key={`b${v}`}>
              <line x1={xb(v)} x2={xb(v)} y1={yBytes + barH + 2} y2={yBytes + barH + 7} stroke={ui.ink2} />
              <text x={xb(v)} y={yBytes + barH + 21} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v} GB</text>
            </g>
          ))}
          <text x={L} y={yBytes + barH + 44} fontSize={fs - 1} fill={ui.ink2}>
            KV cache: {context.toLocaleString('en-GB')} tokens × 98,304 B = {fmtGB(s.kvBytes)}
          </text>

          <text x={L} y={yOps - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>Operations for one token: {(s.ops / GB).toFixed(2)} GOP</text>
          <rect x={L} y={yOps} width={oW - L} height={barH} fill={ui.ok} rx="3" />
          {label(L, oW, narrow ? 'weights × 2' : `2 per weight: ${(s.weightOps / GB).toFixed(2)} GOP`, yOps)}
          <rect x={oW} y={yOps} width={Math.max(0, oEnd - oW)} height={barH} fill="#8fbf9f" />
          {label(oW, oEnd, 'attention', yOps, ui.ink)}
          {[0, 1, 2, 3, 4].map((v) => (
            <g key={`o${v}`}>
              <line x1={xo(v)} x2={xo(v)} y1={yOps + barH + 2} y2={yOps + barH + 7} stroke={ui.ink2} />
              <text x={xo(v)} y={yOps + barH + 21} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v} GOP</text>
            </g>
          ))}
          <line x1={kvEnd} x2={oEnd} y1={yBytes + barH} y2={yOps} stroke={ui.ink2} strokeDasharray="4 4" />
          <text x={L} y={H - 6} fontSize={fs - 1} fill={ui.ink2}>
            {narrow ? 'Scales line up 1 GB with 2 GOP.' : 'The scales line up 1 GB with 2 GOP: equal bars mean 2 operations per byte.'}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
