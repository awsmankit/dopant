import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { bytes, count, gemm, perByte } from './workloadModel.js';
import { useWidth } from './useWidth.js';

// Aha: the arithmetic is the product M × N × K, but the bytes are three areas added together. Grow all
// three sides and the FLOPs outrun the bytes; make one side 1 (a single token) and every weight is used
// once, so there is only 1 FLOP per byte.

const MAXLOG = 12; // 4096
const SPAN = 150;
const GAP = 14;
const len = (v) => 6 + (Math.log2(v) / MAXLOG) * SPAN;
const fromLen = (px) => 2 ** Math.round(Math.max(0, Math.min(MAXLOG, ((px - 6) / SPAN) * MAXLOG)));
const step = (v, dir) => Math.max(1, Math.min(4096, dir > 0 ? 2 ** (Math.floor(Math.log2(v)) + 1) : 2 ** (Math.ceil(Math.log2(v)) - 1)));

const COL = { A: ui.blue, B: ui.ok, C: ui.accent };

const PRESETS = [
  { id: 'square', label: 'Big square', M: 4096, N: 4096, K: 4096 },
  { id: 'token', label: 'One token', M: 1, N: 4096, K: 4096 },
  { id: 'batch', label: '64 tokens', M: 64, N: 4096, K: 4096 },
  { id: 'conv', label: '3 × 3 convolution', M: 3136, N: 64, K: 576 },
];

export default function GemmFlopsBytes() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [dims, setDims] = useState({ M: 64, N: 4096, K: 4096 });
  const { M, N, K } = dims;
  const g = gemm(M, N, K);
  const set = (k, v) => setDims((d) => ({ ...d, [k]: v }));

  const W = narrow ? 400 : 680;
  const H = narrow ? 650 : 400;
  const ox = narrow ? 206 : 486;
  const oy = narrow ? 196 : 200;
  const lM = len(M);
  const lN = len(N);
  const lK = len(K);
  const fs = narrow ? 15 : 13;
  const tx = narrow ? 18 : 18;
  const ty = narrow ? 436 : 46;

  const box = (id, x, y, w, h, dimsText) => {
    const big = w > 34 && h > 26;
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill={COL[id]} opacity="0.85" stroke={ui.ink} strokeWidth="1" />
        <text x={big ? x + w / 2 : x + w + 6} y={big ? y + h / 2 + 5 : y + Math.min(h, 14) + 2} textAnchor={big ? 'middle' : 'start'} fontSize={fs + 2} fontWeight="800" fill={big ? '#fff' : COL[id]}>
          {id}
        </text>
        <text x={x + w / 2} y={y - 6} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
          {dimsText}
        </text>
      </g>
    );
  };

  const barW = narrow ? 364 : 260;
  const fA = (g.bytesA / g.bytes) * barW;
  const fB = (g.bytesB / g.bytes) * barW;
  const shares = [
    { id: 'A', x: 0, w: fA },
    { id: 'B', x: fA, w: fB },
    { id: 'C', x: fA + fB, w: barW - fA - fB },
  ];

  return (
    <div ref={wrapRef}>
      <FigureFrame
        title="A layer is a matrix multiply: count FLOPs and bytes"
        kind="interactive"
        hint="Drag the orange dots on the edges of A, B and C to change M, N and K. Try M = 1, one token."
        caption="Each of the M × N outputs is a dot product of length K, so the FLOPs are a product of all three sides. The bytes are the three matrices' areas added up. Big on every side means many FLOPs per byte; one thin side means few."
        illustrative="side lengths are drawn on a log scale (each step doubles), so areas are not to scale. Bytes are the minimum: each matrix read or written once, FP16 (2 bytes per value)."
        description={`C (${M} × ${N}) = A (${M} × ${K}) × B (${K} × ${N}). FLOPs = 2 × ${M} × ${N} × ${K} = ${count(g.flops)}. Bytes in FP16: A ${bytes(g.bytesA)}, B ${bytes(g.bytesB)}, C ${bytes(g.bytesC)}, total ${bytes(g.bytes)}. Arithmetic intensity ${perByte(g.intensity)} FLOP per byte.`}
        controls={
          <>
            {PRESETS.map((p) => (
              <Button key={p.id} primary={p.M === M && p.N === N && p.K === K} onClick={() => setDims({ M: p.M, N: p.N, K: p.K })}>
                {p.label}
              </Button>
            ))}
            <Readout label="Arithmetic intensity" value={`${perByte(g.intensity)} FLOP/byte`} tone={g.intensity < 10 ? 'bad' : 'good'} />
          </>
        }
      >
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Matrix multiply C = A times B with draggable sizes">
          {/* B: K × N above C */}
          {box('B', ox, oy - GAP - lK, lN, lK, `K × N = ${K.toLocaleString('en-US')} × ${N.toLocaleString('en-US')} (weights)`)}
          {/* A: M × K left of C */}
          {box('A', ox - GAP - lK, oy, lK, lM, '')}
          <text x={ox - GAP - lK / 2} y={oy + lM + 18} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
            M × K = {M.toLocaleString('en-US')} × {K.toLocaleString('en-US')}
          </text>
          <text x={ox - GAP - lK / 2} y={oy + lM + 18 + fs} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
            (tokens in)
          </text>
          {/* C: M × N */}
          {box('C', ox, oy, lN, lM, '')}
          <text x={ox + lN / 2} y={oy + lM + 18 + (narrow ? 2 * fs + 4 : 0)} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
            M × N = {M.toLocaleString('en-US')} × {N.toLocaleString('en-US')} (out)
          </text>
          {/* one dot product: a row of A meets a column of B */}
          <line x1={ox - GAP - lK} x2={ox - GAP} y1={oy + Math.min(4, lM / 2)} y2={oy + Math.min(4, lM / 2)} stroke="#fff" strokeWidth="2" />
          <line x1={ox + Math.min(4, lN / 2)} x2={ox + Math.min(4, lN / 2)} y1={oy - GAP - lK} y2={oy - GAP} stroke="#fff" strokeWidth="2" />
          <circle cx={ox + Math.min(4, lN / 2)} cy={oy + Math.min(4, lM / 2)} r="3" fill="#fff" stroke={ui.ink} />

          <DragHandle svgRef={svgRef} x={ox + lN / 2} y={oy + lM} axis="y" label="M, rows of A and C (tokens)" valueText={`M = ${M}`}
            onDrag={(p) => set('M', fromLen(p.y - oy))} onStep={(d) => set('M', step(M, d))} />
          <DragHandle svgRef={svgRef} x={ox + lN} y={oy + lM / 2} axis="x" label="N, columns of B and C (outputs)" valueText={`N = ${N}`}
            onDrag={(p) => set('N', fromLen(p.x - ox))} onStep={(d) => set('N', step(N, d))} />
          <DragHandle svgRef={svgRef} x={ox - GAP - lK} y={oy + lM / 2} axis="x" label="K, the length of each dot product (inputs)" valueText={`K = ${K}`}
            onDrag={(p) => set('K', fromLen(ox - GAP - p.x))} onStep={(d) => set('K', step(K, d))} />

          <g fontSize={fs - 1} fontWeight="800" fill={ui.accent}>
            <text x={ox + lN / 2 + 16} y={oy + lM + 20}>M</text>
            <text x={ox + lN + 16} y={oy + lM / 2 + 5}>N</text>
            <text x={ox - GAP - lK - 16} y={oy + lM / 2 + 5} textAnchor="end">K</text>
          </g>

          {/* the counting, live */}
          <g fontSize={fs}>
            <text x={tx} y={ty} fontWeight="800" fill={ui.ink}>FLOPs = 2 × M × N × K</text>
            <text x={tx} y={ty + fs + 6} fill={ui.ink2}>= {count(g.flops)}</text>
            <text x={tx} y={ty + 2 * fs + 26} fontWeight="800" fill={ui.ink}>Bytes = (MK + KN + MN) × 2</text>
            <text x={tx} y={ty + 3 * fs + 32} fill={ui.ink2}>= {bytes(g.bytes)}</text>
            <g transform={`translate(${tx} ${ty + 3 * fs + 44})`}>
              {shares.map(({ id, x, w }) => {
                return (
                  <g key={id}>
                    <rect x={x} y={0} width={Math.max(w, 0.5)} height="16" fill={COL[id]} opacity="0.85" />
                    {w > 22 && (
                      <text x={x + w / 2} y={12.5} textAnchor="middle" fontSize={fs - 3} fontWeight="800" fill="#fff">
                        {id}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={0} y={34} fontSize={fs - 3} fill={ui.ink2}>
                share of bytes: A {Math.round((g.bytesA / g.bytes) * 100)} %, B {Math.round((g.bytesB / g.bytes) * 100)} %, C {Math.round((g.bytesC / g.bytes) * 100)} %
              </text>
            </g>
            <text x={tx} y={ty + 4 * fs + 100} fontWeight="800" fill={ui.ink}>Intensity = FLOPs ÷ bytes</text>
            <text x={tx} y={ty + 6 * fs + 106} fontSize={fs + 12} fontWeight="800" fill={g.intensity < 10 ? ui.bad : ui.ok}>
              {perByte(g.intensity)}
              <tspan fontSize={fs} fontWeight="700" fill={ui.ink2}> FLOP per byte</tspan>
            </text>
          </g>
        </svg>
      </FigureFrame>
    </div>
  );
}
