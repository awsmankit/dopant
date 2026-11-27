import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { A100, KERNELS, kernelOnRoof, ridge, fmt, ridgeLabel } from './rooflineModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// The roofline itself, on the A100's FP16 Tensor Core numbers (312 TFLOPS, 1555 GB/s, ridge 200.6).
// The learner drags the measured kernel: sideways changes its intensity (and so its ceiling), up and
// down changes how well it is tuned, but it can never pass the roof.

const PEAK = 312;
const BW = A100.bandwidthGBs;
const RIDGE = ridge(PEAK, BW);
const I_MIN = 0.1;
const I_MAX = 10000;
const P_MIN = 0.1;
const P_MAX = 1000;

const roofAt = (I) => kernelOnRoof(I, 1, PEAK, BW).ceiling;
const clampLog = (v, lo, hi) => Math.min(Math.log10(hi), Math.max(Math.log10(lo), v));

const PRESETS = [KERNELS[0], KERNELS[1], KERNELS[3], KERNELS[6]];

export default function RooflineAnatomy() {
  const [logI, setLogI] = useState(Math.log10(8)); // the linear layer at 8 tokens
  const [frac, setFrac] = useState(0.45); // measured / ceiling
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = narrow ? 420 : 410;
  const M = { l: narrow ? 64 : 66, r: 16, t: 20, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([I_MIN, I_MAX], [M.l, W - M.r]);
  const y = log10([P_MIN, P_MAX], [H - M.b, M.t]);
  const I = 10 ** logI;
  const k = kernelOnRoof(I, frac, PEAK, BW);
  const memory = k.region === 'memory';

  const roofPath = `M${x(I_MIN)},${y(roofAt(I_MIN))} L${x(RIDGE)},${y(PEAK)} L${x(I_MAX)},${y(PEAK)}`;
  const memArea = `M${x(I_MIN)},${y(P_MIN)} L${x(I_MIN)},${y(roofAt(I_MIN))} L${x(RIDGE)},${y(PEAK)} L${x(RIDGE)},${y(P_MIN)} Z`;
  const compArea = `M${x(RIDGE)},${y(P_MIN)} L${x(RIDGE)},${y(PEAK)} L${x(I_MAX)},${y(PEAK)} L${x(I_MAX)},${y(P_MIN)} Z`;
  // angle of the slope-1 diagonal on screen, for its label
  const ang = (Math.atan2(y(roofAt(100)) - y(roofAt(1)), x(100) - x(1)) * 180) / Math.PI;

  const onKey = (e) => {
    const big = e.shiftKey;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setLogI(clampLog(logI + (e.key === 'ArrowRight' ? 1 : -1) * (big ? 1 : 0.1), I_MIN, I_MAX));
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFrac(Math.min(1, Math.max(0.02, frac * (e.key === 'ArrowUp' ? 1.25 : 0.8))));
    }
  };

  const ceilY = y(k.ceiling);
  const measY = y(k.measured);

  return (
    <FigureFrame
      title="The roofline: two limits make one roof"
      kind="interactive"
      hint="Drag the orange kernel left and right to change its intensity, and up to tune it. It can never rise through the roof."
      caption="Performance is capped by min(peak compute, bandwidth × intensity). Left of the ridge the memory roof sets the ceiling, so a kernel's intensity fixes how fast it can ever go before anyone tunes it."
      description={`Log-log roofline for an A100 using FP16 Tensor Cores: a bandwidth diagonal of 1555 GB/s meets the 312 TFLOPS compute roof at a ridge of ${ridgeLabel(RIDGE)} FLOP per byte. The kernel is at ${fmt(I)} FLOP per byte, where the roof allows ${fmt(k.ceiling)} TFLOPS (${k.region}-bound, ${fmt(k.percentOfPeak)}% of peak). It measures ${fmt(k.measured)} TFLOPS, leaving ${fmt(k.headroom, 2)} times headroom.`}
      controls={
        <>
          <Readout label="Intensity" value={`${fmt(I)} FLOP/byte`} />
          <Readout label="Roof allows" value={`${fmt(k.ceiling)} TFLOPS (${fmt(k.percentOfPeak, 2)}% of peak)`} />
          <Readout label="Limited by" value={memory ? 'memory bandwidth' : 'peak compute'} />
          <Readout label="Measured" value={`${fmt(k.measured)} TFLOPS`} />
          <Readout label="Headroom" value={`${fmt(k.headroom, 2)}×`} />
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Jump to a kernel</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <Button key={p.id} onClick={() => setLogI(Math.log10(p.intensity))}>
                  {p.short} ({fmt(p.intensity, 2)})
                </Button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Roofline plot with a draggable kernel">
        <path d={memArea} fill={ui.blue} opacity="0.08" />
        <path d={compArea} fill={ui.accent} opacity="0.08" />
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="arithmetic intensity (FLOP per byte, log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="performance (TFLOPS, log scale)" fs={fs - 0.5} />
        <HaloText x={x(1.2)} y={y(0.22)} fontSize={fs + 2.5} fontWeight="800" fill={ui.blue}>
          memory-bound
        </HaloText>
        <HaloText x={x(1500)} y={y(0.22)} fontSize={fs + 2.5} fontWeight="800" fill={ui.accent} textAnchor="middle">
          compute-bound
        </HaloText>

        <path d={roofPath} fill="none" stroke={ui.ink} strokeWidth="3" strokeLinejoin="round" />
        <HaloText transform={`translate(${x(0.125)} ${y(roofAt(0.125)) - 9}) rotate(${ang})`} fontSize={fs} fontWeight="700" fill={ui.ink}>
          {narrow ? 'bandwidth roof, slope 1' : 'bandwidth roof, slope 1 (1555 GB/s)'}
        </HaloText>
        <HaloText x={x(I_MAX) - 4} y={y(PEAK) - 9} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>
          {narrow ? 'peak 312 TFLOPS' : 'peak compute 312 TFLOPS'}
        </HaloText>
        <line x1={x(RIDGE)} x2={x(RIDGE)} y1={y(PEAK)} y2={H - M.b} stroke={ui.ink2} strokeDasharray="2 4" />
        <circle cx={x(RIDGE)} cy={y(PEAK)} r="6" fill={ui.paper} stroke={ui.ink} strokeWidth="2.5" />
        <HaloText x={x(RIDGE) - 10} y={y(PEAK) - 10} textAnchor="end" fontSize={fs - 0.5} fontWeight="700" fill={ui.ink}>
          ridge {ridgeLabel(RIDGE)}{narrow ? '' : ' FLOP/byte'}
        </HaloText>

        {/* the kernel: its ceiling on the roof, the measured point, and the headroom between */}
        <line x1={x(I)} x2={x(I)} y1={ceilY} y2={H - M.b} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx={x(I)} cy={ceilY} r="6.5" fill={ui.paper} stroke={memory ? ui.blue : ui.accent} strokeWidth="3" />
        {memory && (
          <HaloText x={x(I) + 10} y={ceilY - 9} fontSize={fs} fontWeight="800" fill={ui.blue}>
            ceiling {fmt(k.ceiling)} TFLOPS
          </HaloText>
        )}
        {ceilY + 14 < measY && (
          <g>
            <line x1={x(I) + 14} x2={x(I) + 14} y1={ceilY + 4} y2={measY - 4} stroke={ui.ink2} strokeWidth="1.5" markerEnd="url(#rf-arrow)" markerStart="url(#rf-arrow)" />
            <HaloText x={x(I) + 20} y={(ceilY + measY) / 2 + 4} fontSize={fs - 0.5} fontWeight="700" fill={ui.ink2} textAnchor="start">
              headroom {fmt(k.headroom, 2)}×
            </HaloText>
          </g>
        )}
        <defs>
          <marker id="rf-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        <g onKeyDown={onKey}>
          <DragHandle
            svgRef={svgRef}
            x={x(I)}
            y={measY}
            axis="xy"
            label="Kernel: left and right change intensity, up and down change how well it is tuned"
            valueText={`${fmt(I)} FLOP per byte, measured ${fmt(k.measured)} TFLOPS of a ${fmt(k.ceiling)} TFLOPS ceiling`}
            onDrag={(p) => {
              const nextLogI = clampLog(Math.log10(x.invert(p.x)), I_MIN, I_MAX);
              const ceil = roofAt(10 ** nextLogI);
              setLogI(nextLogI);
              setFrac(Math.min(1, Math.max(0.02, y.invert(p.y) / ceil)));
            }}
          />
        </g>
        <HaloText x={x(I) - 13} y={measY + 5} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.accent}>
          measured
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
