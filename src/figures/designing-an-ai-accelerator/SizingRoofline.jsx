import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { decadeTicks, linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { achievable, attainable, chunkBuffers, decodeStep, minChunk, peakOps, ridge } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: sharing each fetched weight among T prompt tokens gives 2T operations per byte. Past the ridge
// (T ≥ 18) the array, not memory, is the limit, but the T tokens' activations must sit in SRAM, so the
// ridge point decides how much on-chip memory to build.

const PEAK = peakOps(1024);
const BW = achievable(64);
const RIDGE = ridge(PEAK, BW); // 34.3 operations per byte
const MIN_T = minChunk(PEAK, BW); // 18
const DECODE = decodeStep();
const CHUNKS = [1, 2, 4, 8, 12, 16, 18, 24, 32, 48, 64, 96, 128, 192, 256];
const SRAM_MIB = 2;
const G = 1e9;

export default function SizingRoofline() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [T, setT] = useState(64);
  const I = 2 * T;
  const rate = attainable(I, PEAK, BW);
  const computeBound = rate >= PEAK;
  const buf = chunkBuffers(T);
  const fits = buf.total <= SRAM_MIB * 1024 * 1024;

  const W = narrow ? 380 : 680;
  const fs = narrow ? 13 : 12.5;
  const M = { l: 56, r: 16, t: 20, b: 44 };
  const plotH = narrow ? 250 : 260;
  const xs = log10([1, 1000], [M.l, W - M.r]);
  const ysG = log10([30, 3000], [M.t + plotH, M.t]);
  const ys = (opsPerSecond) => ysG(opsPerSecond / G); // plotted in GOPS
  const sy = M.t + plotH + M.b + 26; // SRAM bar
  const H = sy + 62;
  const sx = linear([0, 4.5], [M.l, W - M.r]); // MiB

  const roof = `${xs(1)},${ys(attainable(1, PEAK, BW))} ${xs(RIDGE)},${ys(PEAK)} ${xs(1000)},${ys(PEAK)}`;
  const snap = (t) => CHUNKS.reduce((b, c) => (Math.abs(Math.log(c / t)) < Math.abs(Math.log(b / t)) ? c : b), 1);
  const gops = (v) => `${Math.round(v / G).toLocaleString('en-GB')} GOPS`;
  const kib = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MiB` : `${Math.round(b / 1024)} KiB`);

  return (
    <FigureFrame
      title="The ridge point sizes the on-chip memory"
      kind="interactive"
      hint="Drag the orange prefill dot along the roofline to share each weight among more prompt tokens."
      caption={`Each weight byte fetched gives 2 operations per token that shares it. From ${MIN_T} tokens the dot is past the ridge and the array is the limit, but every extra token needs room in SRAM: 64 tokens need 1,168 KiB, so the chip gets 2 MiB.`}
      illustrative="the exercise design (1,024 MACs at an assumed 800 MHz, 47.8 GB/s usable); the operations per byte count weight traffic only, and the buffer sizes assume INT8 activations and a 256 KiB weight double buffer."
      description={`Ridge point ${RIDGE.toFixed(1)} operations per byte. Prefill with ${T} tokens per weight fetch: ${I} operations per byte, ${gops(rate)}, ${computeBound ? 'limited by the array' : 'limited by memory'}. Its buffers need ${kib(buf.total)}, which ${fits ? 'fits' : 'does not fit'} in 2 MiB. Decode sits at 2.0 operations per byte and 96 GOPS.`}
      controls={
        <>
          <Readout label="Tokens per weight fetch" value={T} />
          <Readout label="Operations per byte" value={I} />
          <Readout label="Prefill speed" value={gops(rate)} tone={computeBound ? 'good' : 'bad'} />
          <Readout label="SRAM needed" value={kib(buf.total)} tone={fits ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Roofline of the designed chip with prefill and decode">
          <rect x={M.l} y={M.t} width={xs(RIDGE) - M.l} height={plotH} fill={ui.blue} opacity="0.06" />
          <rect x={xs(RIDGE)} y={M.t} width={W - M.r - xs(RIDGE)} height={plotH} fill={ui.ok} opacity="0.06" />
          {decadeTicks(30, 3000).map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={W - M.r} y1={ysG(v)} y2={ysG(v)} stroke={ui.grid} />
              <text x={M.l - 6} y={ysG(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v.toLocaleString('en-GB')}</text>
            </g>
          ))}
          {decadeTicks(1, 1000).map((v) => (
            <g key={`x${v}`}>
              <line x1={xs(v)} x2={xs(v)} y1={M.t} y2={M.t + plotH} stroke={ui.grid} />
              <text x={xs(v)} y={M.t + plotH + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          <text x={(M.l + W - M.r) / 2} y={M.t + plotH + 36} textAnchor="middle" fontSize={fs} fill={ui.ink}>operations per byte from DRAM</text>
          <text x={14} y={M.t + plotH / 2} textAnchor="middle" fontSize={fs} fill={ui.ink} transform={`rotate(-90 14 ${M.t + plotH / 2})`}>GOPS reached</text>

          <polyline points={roof} fill="none" stroke={ui.ink} strokeWidth="3" />
          <text x={W - M.r - 4} y={ys(PEAK) + 18} textAnchor="end" fontSize={fs} fill={ui.ink}>peak 1,638 GOPS</text>
          <line x1={xs(RIDGE)} x2={xs(RIDGE)} y1={ys(PEAK)} y2={M.t + plotH} stroke={ui.ink} strokeDasharray="5 4" />
          <text x={xs(RIDGE) + 5} y={M.t + plotH - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>ridge {RIDGE.toFixed(1)}</text>
          {!narrow && (
            <text x={xs(1.2)} y={ys(attainable(1.2, PEAK, BW)) - 26} fontSize={fs - 1} fill={ui.blue} transform={`rotate(-32 ${xs(1.2)} ${ys(attainable(1.2, PEAK, BW)) - 26})`}>
              memory: 47.8 GB/s
            </text>
          )}

          <circle cx={xs(DECODE.intensity)} cy={ys(attainable(DECODE.intensity, PEAK, BW))} r="6" fill={ui.blue} stroke="#fff" strokeWidth="2" />
          <text x={xs(DECODE.intensity) + 9} y={ys(attainable(DECODE.intensity, PEAK, BW)) + 18} fontSize={fs} fontWeight="700" fill={ui.blue}>decode, batch 1</text>

          <text x={xs(I)} y={ys(rate) - 16} textAnchor={I > 300 ? 'end' : 'middle'} fontSize={fs} fontWeight="800" fill={ui.accent}>
            prefill, {T} {T === 1 ? 'token' : 'tokens'}
          </text>
          <DragHandle
            svgRef={svgRef}
            x={xs(I)}
            y={ys(rate)}
            axis="x"
            label="Prompt tokens sharing each weight fetch"
            valueText={`${T} tokens, ${I} operations per byte, ${gops(rate)}`}
            onDrag={({ x }) => setT(snap(xs.invert(Math.max(xs(2), Math.min(xs(512), x))) / 2))}
            onStep={(d) => setT((t) => CHUNKS[Math.max(0, Math.min(CHUNKS.length - 1, CHUNKS.indexOf(t) + d))])}
          />

          {/* SRAM needed for this chunk */}
          <text x={M.l} y={sy - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>SRAM for {T} {T === 1 ? 'token' : 'tokens'}: {kib(buf.total)}</text>
          <rect x={M.l} y={sy} width={W - M.r - M.l} height={24} fill={ui.grid} opacity="0.5" />
          <rect x={M.l} y={sy} width={Math.min(sx(4.5), sx(buf.total / 1024 / 1024)) - M.l} height={24} fill={fits ? ui.ok : ui.bad} />
          <line x1={sx(SRAM_MIB)} x2={sx(SRAM_MIB)} y1={sy - 4} y2={sy + 28} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
          <text x={sx(SRAM_MIB) + 4} y={sy + 42} fontSize={fs - 1} fill={ui.ink}>2 MiB on chip</text>
          {(narrow ? [0, 1, 4] : [0, 1, 3, 4]).map((v) => (
            <text key={`s${v}`} x={sx(v)} y={sy + 42} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v} MiB</text>
          ))}
        </svg>
      </div>
    </FigureFrame>
  );
}
