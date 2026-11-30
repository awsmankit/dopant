import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { achievable, bandwidthNeeded, busPeak, decodeBound, decodeStep, TARGETS } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: tokens per second = bandwidth ÷ bytes per token. The line is straight, the compute never appears,
// and the 4-bit line is steeper because each token reads fewer bytes.

const GBs = 1e9;
const int8 = decodeStep({ weightBits: 8 });
const int4 = decodeStep({ weightBits: 4 });
const NEED = bandwidthNeeded(int8.bytes, TARGETS.tokensPerSecond) / GBs; // 28.2 GB/s
const USABLE = achievable(64) / GBs; // 47.8 GB/s
const PEAK = busPeak(64) / GBs; // 68.3 GB/s
const XMAX = 150;
const YMAX = 120;

export default function DecodeBandwidth() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [bw, setBw] = useState(Number(USABLE.toFixed(1)));

  const W = narrow ? 380 : 680;
  const H = narrow ? 340 : 330;
  const fs = narrow ? 13 : 12.5;
  const M = { l: 52, r: 16, t: 18, b: 46 };
  const xs = linear([0, XMAX], [M.l, W - M.r]);
  const ys = linear([0, YMAX], [H - M.b, M.t]);
  const rate8 = decodeBound(bw * GBs, int8.bytes);
  const rate4 = decodeBound(bw * GBs, int4.bytes);
  const ok = rate8 >= TARGETS.tokensPerSecond;
  const clampBw = (v) => Math.max(5, Math.min(XMAX, Math.round(v * 10) / 10));
  const end4 = Math.min(XMAX, (YMAX * int4.bytes) / GBs);

  return (
    <FigureFrame
      title="Memory bandwidth sets the decode speed"
      kind="interactive"
      hint="Drag the orange dot along the line to change the memory bandwidth."
      caption={`Each token must read ${(int8.bytes / GBs).toFixed(3)} GB, so tokens per second is just bandwidth divided by that. The 20 tokens/s target needs ${NEED.toFixed(1)} GB/s; a 64-bit LPDDR5X bus with 70 % of its peak usable gives ${USABLE.toFixed(1)} GB/s.`}
      illustrative="the 70 % usable share of peak bandwidth is a design-exercise assumption; compute and other traffic are ignored."
      description={`At ${bw.toFixed(1)} GB/s the exercise model decodes at most ${rate8.toFixed(1)} tokens per second with 8-bit weights and ${rate4.toFixed(1)} with 4-bit weights; the target of 20 is ${ok ? 'met' : 'missed'}.`}
      controls={
        <>
          <Readout label="Bandwidth" value={`${bw.toFixed(1)} GB/s`} />
          <Readout label="8-bit weights" value={`${rate8.toFixed(1)} tokens/s`} tone={ok ? 'good' : 'bad'} />
          <Readout label="4-bit weights" value={`${rate4.toFixed(1)} tokens/s`} tone={rate4 >= TARGETS.tokensPerSecond ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Tokens per second against memory bandwidth">
          <rect x={M.l} y={ys(TARGETS.tokensPerSecond)} width={W - M.l - M.r} height={ys(0) - ys(TARGETS.tokensPerSecond)} fill={ui.bad} opacity="0.06" />
          {[0, 20, 40, 60, 80, 100, 120].map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          {[0, 25, 50, 75, 100, 125, 150].map((v) => (
            <text key={`x${v}`} x={xs(v)} y={H - M.b + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 8} textAnchor="middle" fontSize={fs} fill={ui.ink}>memory bandwidth (GB/s)</text>
          <text x={14} y={(M.t + H - M.b) / 2} textAnchor="middle" fontSize={fs} fill={ui.ink} transform={`rotate(-90 14 ${(M.t + H - M.b) / 2})`}>most tokens per second</text>

          {/* the LPDDR5X bus */}
          <line x1={xs(PEAK)} x2={xs(PEAK)} y1={M.t} y2={ys(0)} stroke={ui.ink2} strokeDasharray="2 4" />
          <text x={xs(PEAK) + 4} y={ys(30)} fontSize={fs - 1} fill={ui.ink2}>{narrow ? 'peak' : '64-bit bus, peak'} {PEAK.toFixed(1)}</text>
          <line x1={xs(USABLE)} x2={xs(USABLE)} y1={M.t} y2={ys(0)} stroke={ui.ink2} strokeDasharray="6 3" />
          <text x={xs(USABLE) - 4} y={ys(112)} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>70 % usable {USABLE.toFixed(1)}</text>

          {/* target */}
          <line x1={M.l} x2={W - M.r} y1={ys(TARGETS.tokensPerSecond)} y2={ys(TARGETS.tokensPerSecond)} stroke={ui.bad} strokeDasharray="6 4" strokeWidth="1.5" />
          <text x={W - M.r - 4} y={ys(TARGETS.tokensPerSecond) + 15} textAnchor="end" fontSize={fs - 1} fill={ui.bad}>target 20 tokens/s</text>
          <circle cx={xs(NEED)} cy={ys(TARGETS.tokensPerSecond)} r="4" fill={ui.bad} />
          <text x={xs(NEED) + 8} y={ys(TARGETS.tokensPerSecond) + 16} fontSize={fs - 1} fill={ui.bad}>needs {NEED.toFixed(1)} GB/s</text>

          {/* lines */}
          <line x1={xs(0)} y1={ys(0)} x2={xs(end4)} y2={ys(decodeBound(end4 * GBs, int4.bytes))} stroke={ui.blue} strokeWidth="2.5" />
          <text x={xs(end4) + 6} y={M.t + 12} fontSize={fs} fontWeight="700" fill={ui.blue}>4-bit weights</text>
          <line x1={xs(0)} y1={ys(0)} x2={xs(XMAX)} y2={ys(decodeBound(XMAX * GBs, int8.bytes))} stroke={ui.accent} strokeWidth="3" />
          <text x={xs(narrow ? 100 : 118)} y={ys(decodeBound((narrow ? 100 : 118) * GBs, int8.bytes)) + 26} fontSize={fs} fontWeight="700" fill={ui.accent}>8-bit weights</text>

          <circle cx={xs(bw)} cy={ys(rate4)} r="5" fill={ui.blue} />
          <line x1={xs(bw)} x2={xs(bw)} y1={ys(rate8)} y2={ys(0)} stroke={ui.accent} strokeDasharray="3 3" />
          <text x={xs(bw) + 12} y={ys(rate8) + 24} fontSize={fs} fontWeight="800" fill={ui.ink}>{rate8.toFixed(1)} tokens/s</text>
          <DragHandle
            svgRef={svgRef}
            x={xs(bw)}
            y={ys(rate8)}
            axis="x"
            label="Memory bandwidth"
            valueText={`${bw.toFixed(1)} GB/s, ${rate8.toFixed(1)} tokens per second`}
            onDrag={({ x }) => setBw(clampBw(xs.invert(x)))}
            onStep={(d, big) => setBw((b) => clampBw(b + d * (big ? 10 : 1)))}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
