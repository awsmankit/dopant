import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { A100, linearIntensity, linearCounts, ridge, ridgeLabel, tokensForIntensity, fmt } from './rooflineModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Intensity of a 4096 x 4096 FP16 linear layer against the number of tokens sharing one weight read.

const M_MAX = 2048;
const MARKS = [1, 8, 64, 256, 2048];
const RIDGE = ridge(312, A100.bandwidthGBs);
const label = (I) => (I < 10 ? I.toFixed(1) : String(Math.round(I)));

export default function LinearLayerIntensityVsTokens() {
  const [logM, setLogM] = useState(Math.log10(8));
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = narrow ? 420 : 380;
  const M = { l: 64, r: 16, t: 20, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([1, M_MAX], [M.l, W - M.r]);
  const y = log10([1, 2000], [H - M.b, M.t]);
  const m = Math.round(10 ** logM);
  const I = linearIntensity(m);
  const c = linearCounts(m);
  const compute = I >= RIDGE;
  const curve = Array.from({ length: 150 }, (_, i) => {
    const mm = 10 ** ((i / 149) * Math.log10(M_MAX));
    return `${i ? 'L' : 'M'}${x(mm).toFixed(1)},${y(linearIntensity(mm)).toFixed(1)}`;
  }).join('');
  const clampLog = (v) => Math.min(Math.log10(M_MAX), Math.max(0, v));
  const mRidge = tokensForIntensity(RIDGE);

  return (
    <FigureFrame
      title="A linear layer's intensity is set by its token count"
      kind="interactive"
      hint="Drag the dot along the curve to change how many tokens share one read of the weights."
      caption="Every token reuses the same 4096 × 4096 weights, so intensity is about M FLOP per byte while the weights dominate the bytes. One token is the worst case (1 FLOP per byte); a 2048-token prompt reaches 1024 as the activations start to count."
      description={`Log-log plot of arithmetic intensity against tokens M for a 4096 by 4096 FP16 linear layer: 1.0 at M = 1, 8.0 at 8, 62 at 64, 228 at 256 and 1024 at 2048. The line follows M at small M and bends over. The A100 FP16 Tensor Core ridge of 200.6 is crossed at about ${Math.ceil(mRidge)} tokens. Current M = ${m}: intensity ${label(I)} FLOP per byte, ${compute ? 'compute' : 'memory'}-bound on that chip.`}
      controls={
        <>
          <Readout label="Tokens M" value={m} />
          <Readout label="FLOPs" value={`${fmt(c.flops / 1e9)} GFLOP`} />
          <Readout label="Bytes: weights + activations" value={`${fmt(c.weightBytes / 1e6)} + ${fmt(c.activationBytes / 1e6)} MB`} />
          <Readout label="Intensity" value={`${label(I)} FLOP/byte`} />
          <Readout label="On an A100 (FP16 tensor)" value={compute ? 'compute-bound' : 'memory-bound'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Arithmetic intensity against number of tokens">
        <rect x={M.l} y={M.t} width={W - M.r - M.l} height={y(RIDGE) - M.t} fill={ui.accent} opacity="0.07" />
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="tokens M sharing one read of the weights (log scale)" ticks={[1, 8, 64, 256, 2048]} format={String} fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="FLOP per byte (log scale)" ticks={[1, 10, 100, 1000]} format={String} fs={fs - 0.5} titleGap={46} />
        <line x1={x(1)} y1={y(1)} x2={x(2000)} y2={y(2000)} stroke={ui.ink2} strokeDasharray="4 4" />
        <HaloText x={x(700)} y={y(1300)} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
          2M / b = M (weights only)
        </HaloText>
        <line x1={M.l} x2={W - M.r} y1={y(RIDGE)} y2={y(RIDGE)} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="6 4" />
        <HaloText x={M.l + 6} y={y(RIDGE) - 7} fontSize={fs - 0.5} fontWeight="700" fill={ui.accent}>
          A100 FP16 tensor ridge {ridgeLabel(RIDGE)}: compute-bound above
        </HaloText>
        <path d={curve} fill="none" stroke={ui.ink} strokeWidth="3" />
        {MARKS.map((mm) => (
          <g key={mm}>
            <circle cx={x(mm)} cy={y(linearIntensity(mm))} r="4.5" fill={ui.ink} />
            <HaloText x={x(mm) + (mm === 2048 ? -8 : 8)} y={y(linearIntensity(mm)) + (mm === 1 ? -10 : 17)} textAnchor={mm === 2048 ? 'end' : 'start'} fontSize={fs - 0.5} fontWeight="700" fill={ui.ink}>
              {label(linearIntensity(mm))}
            </HaloText>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={x(m)}
          y={y(I)}
          axis="x"
          label="Number of tokens"
          valueText={`${m} tokens, ${label(I)} FLOP per byte`}
          onDrag={(p) => setLogM(clampLog(Math.log10(x.invert(p.x))))}
          onStep={(dir, big) => setLogM(clampLog(Math.log10(Math.max(1, m + dir * (big ? m : Math.max(1, Math.round(m * 0.1)))))))}
        />
        <HaloText x={x(m) - 12} y={y(I) - 12} textAnchor="end" fontSize={fs + 1} fontWeight="800" fill={ui.accent}>
          M = {m}: {label(I)}
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
