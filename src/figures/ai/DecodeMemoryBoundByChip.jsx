import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { CHIPS, WEIGHT_FORMATS, singleStream, weightBytes, fmtInt } from './rooflineModel.js';
import { LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Single-stream decode bound (bandwidth / weight bytes) for the 6.44 B-parameter model on three chips
// and three weight formats. The learner drags a target speed and sees which combinations reach it.

const COLORS = [series[2], series[4], series[3]];
const Y_MAX = 1600;

export default function DecodeMemoryBoundByChip() {
  const [target, setTarget] = useState(450);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = 380;
  const M = { l: 70, r: 16, t: 24, b: 66 };
  const y = linear([0, Y_MAX], [H - M.b, M.t]);
  const groupW = (W - M.l - M.r) / CHIPS.length;
  const barW = groupW / 4.2;
  const rows = CHIPS.flatMap((c) => WEIGHT_FORMATS.map((f) => ({ chip: c, f, ...singleStream(c.bandwidthGBs, f.bits) })));
  const meets = rows.filter((r) => r.tokensPerS >= target);

  return (
    <FigureFrame
      title="Decode speed is bandwidth divided by weight bytes"
      kind="interactive"
      hint="Drag the orange target line up and down, and see which chips and formats reach that many tokens per second."
      caption="One stream of decode reads every weight once per token, so its speed is bounded by bandwidth ÷ weight bytes and the multipliers never enter. Halving the bytes per weight doubles the bound, and so does doubling the bandwidth: 4-bit weights on an A100 (483 tok/s) are about as fast as 8-bit weights on an H100 (520)."
      description={`Single-stream decode bounds for the 6.44 billion parameter model (FP16 12.9 GB, 8-bit 6.44 GB, 4-bit 3.22 GB per token). A100 40 GB at 1555 GB/s: 121, 241, 483 tokens per second. H100 SXM at 3350 GB/s: 260, 520, 1040. H200 at 4800 GB/s: 373, 745, 1490. With a target of ${Math.round(target)} tokens per second, ${meets.length} of 9 combinations reach it.`}
      controls={
        <>
          <Readout label="Target" value={`${Math.round(target)} tok/s`} />
          <Readout label="Combinations that reach it" value={meets.length ? meets.map((r) => `${r.chip.name} ${r.f.label}`).join(', ') : 'none'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bar chart of single-stream decode speed by chip and weight format">
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="tokens per second, one stream" ticks={[0, 400, 800, 1200, 1600]} format={String} titleGap={52} />
        {CHIPS.map((c, gi) => {
          const gx = M.l + gi * groupW + groupW * 0.08;
          return (
            <g key={c.id}>
              {WEIGHT_FORMATS.map((f, fi) => {
                const r = singleStream(c.bandwidthGBs, f.bits);
                const bx = gx + fi * barW * 1.15;
                const ok = r.tokensPerS >= target;
                return (
                  <g key={f.id}>
                    <rect x={bx} y={y(r.tokensPerS)} width={barW} height={y(0) - y(r.tokensPerS)} fill={COLORS[fi]} opacity={ok ? 1 : 0.35} rx="2" />
                    <text x={bx + barW / 2} y={y(r.tokensPerS) - 5} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink}>
                      {fmtInt(r.tokensPerS)}
                    </text>
                  </g>
                );
              })}
              <text x={gx + barW * 1.7} y={H - M.b + 18} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.ink}>
                {c.name}
              </text>
              <text x={gx + barW * 1.7} y={H - M.b + 33} textAnchor="middle" fontSize="11" fill={ui.ink2}>
                {c.bandwidthGBs} GB/s
              </text>
            </g>
          );
        })}
        <g transform={`translate(${M.l} ${H - 12})`}>
          {WEIGHT_FORMATS.map((f, fi) => (
            <g key={f.id} transform={`translate(${fi * (narrow ? 125 : 170)} 0)`}>
              <rect width="11" height="11" y="-10" fill={COLORS[fi]} />
              <text x="15" y="0" fontSize="11.5" fill={ui.ink2}>
                {f.label}: {(weightBytes(f.bits) / 1e9).toFixed(f.bits === 16 ? 1 : 2)} GB per token
              </text>
            </g>
          ))}
        </g>
        <line x1={M.l} x2={W - M.r} y1={y(target)} y2={y(target)} stroke={ui.accent} strokeWidth="2" strokeDasharray="7 4" />
        <HaloText x={M.l + 4} y={y(target) - 7} fontSize="12" fontWeight="800" fill={ui.accent}>
          target {Math.round(target)} tok/s
        </HaloText>
        <DragHandle
          svgRef={svgRef}
          x={W - M.r - 10}
          y={y(target)}
          axis="y"
          label="Target decode speed"
          valueText={`${Math.round(target)} tokens per second, ${meets.length} combinations reach it`}
          onDrag={(p) => setTarget(Math.max(20, Math.min(Y_MAX, y.invert(p.y))))}
          onStep={(dir, big) => setTarget(Math.max(20, Math.min(Y_MAX, target + dir * (big ? 200 : 20))))}
        />
      </svg>
    </FigureFrame>
  );
}
