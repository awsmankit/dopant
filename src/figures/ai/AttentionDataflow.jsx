import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { si } from '../kit/scales.js';
import { attentionCounts } from './rooflineModel.js';

// One attention head drawn to scale: Q, K^T, V and O are N x d_h strips, S and P are N x N squares of the
// same height. The learner drags the corner of S to change N; the fused view keeps S and P as tiles in
// on-chip SRAM so they never reach DRAM.

const W = 740;
const SIDE = 130; // drawn height of N
const DH = 128;
const B = (b) => si(b, 'B');

export default function AttentionDataflow() {
  const [logN, setLogN] = useState(11); // N = 2048
  const [fused, setFused] = useState(false);
  const svgRef = useRef(null);
  const N = 2 ** logN;
  const a = attentionCounts(N);
  const strip = Math.max(2, (SIDE * DH) / N); // width of an N x d_h strip at the same scale
  const y0 = 70;
  const H = 330;
  const xQ = 20;
  const xK = xQ + strip + 14;
  const xMM1 = 150;
  const xS = 210;
  const xSM = xS + SIDE + 20;
  const xP = xSM + 66;
  const xMM2 = xP + SIDE + 22;
  const xV = xMM2 + 58;
  const xO = xV + strip + 26;
  const box = (x, label, sub) => (
    <g>
      <rect x={x} y={y0 + SIDE / 2 - 22} width="48" height="44" rx="8" fill="#fff" stroke={ui.ink} strokeWidth="1.5" />
      <text x={x + 24} y={y0 + SIDE / 2 - 2} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
        {label}
      </text>
      <text x={x + 24} y={y0 + SIDE / 2 + 12} textAnchor="middle" fontSize="8.5" fill={ui.ink2}>
        {sub}
      </text>
    </g>
  );
  const mat = (x, w, h, color, label, ghost) => (
    <g>
      <rect x={x} y={y0} width={w} height={h} fill={ghost ? 'none' : color} opacity={ghost ? 1 : 0.85} stroke={color} strokeWidth={ghost ? 1.5 : 1} strokeDasharray={ghost ? '5 4' : undefined} />
      <text x={x + w / 2} y={y0 - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill={color}>
        {label}
      </text>
    </g>
  );
  const arrow = (x1, x2) => <line x1={x1} y1={y0 + SIDE / 2} x2={x2} y2={y0 + SIDE / 2} stroke={ui.ink2} strokeWidth="1.8" markerEnd="url(#at-arrow)" />;
  const sq = '#8e1f6b';

  return (
    <FigureFrame
      title="Attention: where the quadratic cost sits"
      kind="interactive"
      hint="Drag the corner of the N × N score matrix to change the sequence length, then switch to the fused version."
      caption="Q, K, V and O grow with N, but the score and probability matrices grow with N². Unfused, they are written to DRAM and read back, and that traffic dominates. Fused (FlashAttention), they are computed tile by tile in on-chip SRAM and never leave the chip, so DRAM traffic stops growing with N²."
      illustrative="one head is drawn to scale for d_h = 128; the traffic read-outs are for a whole layer (32 heads, d_model = 4096, FP16)."
      description={`One attention head with N = ${N} and d_h = 128. Q and K transposed feed a matmul (2·N²·d_h = ${si(a.flopsPerHeadMatmul, 'FLOP')}) producing the N by N score matrix S, softmax gives P, and P times V gives O. For a whole layer the score matrix is ${B(a.scoreBytes)}; unfused DRAM traffic is ${B(a.unfusedBytes)} (intensity ${Math.round(a.unfusedIntensity)} FLOP per byte) against ${B(a.fusedBytes)} fused (${Math.round(a.fusedIntensity)}). At N = 2048 these are 268 MB, 1141 MB and 67 MB.`}
      controls={
        <>
          <Segmented
            label="Implementation"
            value={fused}
            onChange={setFused}
            options={[
              { value: false, label: 'Unfused: S and P go to DRAM' },
              { value: true, label: 'Fused: tiles stay in SRAM' },
            ]}
          />
          <Readout label="Sequence length N" value={N.toLocaleString('en-US')} />
          <Readout label="Score matrix, one layer" value={B(a.scoreBytes)} />
          <Readout label="DRAM traffic, one layer" value={B(fused ? a.fusedBytes : a.unfusedBytes)} tone={fused ? 'good' : 'bad'} />
          <Readout label="Intensity" value={`${Math.round(fused ? a.fusedIntensity : a.unfusedIntensity)} FLOP/byte`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Attention dataflow for one head">
        <defs>
          <marker id="at-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {fused && <rect x={xMM1 - 12} y={y0 - 34} width={xMM2 - xMM1 + 64} height={SIDE + 70} rx="12" fill="#e3f2e8" stroke={ui.ok} strokeWidth="2" />}
        {fused && (
          <text x={xMM1} y={y0 + SIDE + 28} fontSize="12" fontWeight="800" fill={ui.ok}>
            on-chip SRAM: S and P exist only one tile at a time
          </text>
        )}
        {mat(xQ, strip, SIDE, ui.blue, 'Q')}
        <text x={xQ} y={y0 + SIDE + 16} fontSize="10" fill={ui.ink2}>
          N × {DH}
        </text>
        {mat(xK, strip, SIDE, ui.blue, 'Kᵀ')}
        {arrow(xK + strip + 4, xMM1 - 2)}
        {box(xMM1, 'matmul', '2·N²·d_h')}
        {arrow(xMM1 + 50, xS - 4)}
        {mat(xS, SIDE, SIDE, sq, `S (N × N)`, fused)}
        {fused &&
          Array.from({ length: 4 }, (_, k) => (
            <rect key={k} x={xS + (k % 2) * 34 + 8} y={y0 + Math.floor(k / 2) * 34 + 8} width="28" height="28" fill={sq} opacity={k === 0 ? 0.9 : 0.25} />
          ))}
        {arrow(xS + SIDE + 4, xSM - 2)}
        <g>
          <rect x={xSM} y={y0 + SIDE / 2 - 18} width="48" height="36" rx="8" fill="#fff" stroke={ui.ink} strokeWidth="1.5" />
          <text x={xSM + 24} y={y0 + SIDE / 2 + 4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink}>
            softmax
          </text>
        </g>
        {arrow(xSM + 50, xP - 4)}
        {mat(xP, SIDE, SIDE, sq, 'P (N × N)', fused)}
        {arrow(xP + SIDE + 4, xMM2 - 2)}
        {box(xMM2, 'matmul', '2·N²·d_h')}
        {mat(xV, strip, SIDE, ui.ok, 'V')}
        {arrow(xV + strip + 4, xO - 4)}
        {mat(xO, strip, SIDE, ui.accent, 'O')}
        {!fused && (
          <g>
            {[xS + SIDE / 2, xP + SIDE / 2].map((cx) => (
              <g key={cx}>
                <line x1={cx} y1={y0 + SIDE + 4} x2={cx} y2={y0 + SIDE + 44} stroke={ui.bad} strokeWidth="2.5" markerEnd="url(#at-arrow)" />
                <line x1={cx + 14} y1={y0 + SIDE + 44} x2={cx + 14} y2={y0 + SIDE + 6} stroke={ui.bad} strokeWidth="2.5" markerEnd="url(#at-arrow)" />
              </g>
            ))}
            <rect x={xS - 10} y={y0 + SIDE + 48} width={xP + SIDE - xS + 20} height="34" rx="6" fill="#fbe7e2" stroke={ui.bad} />
            <text x={(xS + xP + SIDE) / 2} y={y0 + SIDE + 70} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.bad}>
              DRAM: S and P written and read back, 4 × {B(a.scoreBytes)} per layer
            </text>
          </g>
        )}
        <line x1={xS + SIDE - 3 * 22} x2={xS + SIDE + 4 * 22} y1={y0 + SIDE} y2={y0 + SIDE} stroke={ui.accent} strokeWidth="1" strokeDasharray="2 3" />
        <DragHandle
          svgRef={svgRef}
          x={xS + SIDE + (logN - 11) * 22}
          y={y0 + SIDE}
          axis="x"
          label="Sequence length N"
          valueText={`N = ${N}, score matrix ${B(a.scoreBytes)} per layer`}
          onDrag={(p) => setLogN(Math.max(8, Math.min(15, Math.round(11 + (p.x - (xS + SIDE)) / 22))))}
          onStep={(dir) => setLogN(Math.max(8, Math.min(15, logN + dir)))}
        />
        <text x={xS + SIDE + (logN - 11) * 22 + 12} y={y0 + SIDE + 24} textAnchor="start" fontSize="11.5" fontWeight="800" fill={ui.accent}>
          N = {N.toLocaleString('en-US')}
        </text>
      </svg>
    </FigureFrame>
  );
}
