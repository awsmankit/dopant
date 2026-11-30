import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { GPUS, ridge, fractionOfPeak, growth, fmt } from './memorySystemsModel.js';
import { useNarrow } from './useNarrow.js';

// Three GPUs' rooflines, each scaled to its own peak. The learner drags one kernel's arithmetic
// intensity along the axis and sees the same kernel fall further below peak on each newer chip,
// because compute grew faster than bandwidth and the ridge point moved right.

const X = [8, 1000];
const Y = [0.02, 1];
const COLORS = [series[0], series[2], series[4]];
const pct = (f) => `${Math.round(f * 100)}%`;

export default function MemoryWall() {
  const [I, setI] = useState(150);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 400 : 680;
  const legendH = narrow ? 3 * (15 + 6) + 14 : 0;
  const H = (narrow ? 440 : 380) + legendH;
  const fs = narrow ? 15 : 12.5;
  const M = { l: narrow ? 56 : 60, r: 18, t: 40, b: 58 + legendH };
  const x = log10(X, [M.l, W - M.r]);
  const y = log10(Y, [H - M.b, M.t]);
  const clampI = (v) => Math.min(X[1] * 0.9, Math.max(X[0] * 1.1, v));
  const [v100, , h100] = GPUS;
  const g = growth(v100, h100);
  const rows = GPUS.map((c) => ({ c, f: fractionOfPeak(I, c), r: ridge(c) }));

  return (
    <FigureFrame
      title="The same kernel, three GPU generations"
      kind="interactive"
      hint="Drag the orange kernel marker along the bottom axis and read how close each GPU gets to its peak."
      caption={`From V100 to H100, peak FP16 compute grew ${fmt(g.compute, 1)}× but memory bandwidth only ${fmt(g.bandwidth, 1)}×. Each newer chip needs more operations per byte (a higher ridge point) before memory stops being the limit, so a kernel that ran at full speed on the V100 runs at half speed on the H100.`}
      illustrative="each line is the simple roofline, scaled to that chip's own dense FP16 Tensor Core peak; real kernels land below their line."
      description={`Rooflines scaled to each GPU's peak. Ridge points: V100 ${fmt(ridge(GPUS[0]))}, A100 ${fmt(ridge(GPUS[1]))}, H100 ${fmt(ridge(GPUS[2]))} FLOP per byte. A kernel at ${fmt(I)} FLOP per byte reaches ${rows.map((r) => `${pct(r.f)} of peak on the ${r.c.name}`).join(', ')}.`}
      controls={
        <>
          <Readout label="Kernel" value={`${fmt(I)} FLOP/byte`} />
          {rows.map((r) => (
            <Readout key={r.c.id} label={r.c.name} value={`${pct(r.f)} of peak`} tone={r.f >= 0.999 ? 'good' : undefined} />
          ))}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Rooflines of three GPUs scaled to their peaks" style={{ userSelect: 'none' }}>
        {/* grid */}
        {[10, 30, 100, 300, 1000].map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={M.t} y2={H - M.b} stroke={ui.grid} />
            <text x={x(v)} y={H - M.b + fs + 6} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{v}</text>
          </g>
        ))}
        {[0.05, 0.1, 0.25, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>{pct(v)}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - legendH - 12} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink2}>
          operations per byte read from memory (log scale)
        </text>
        <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink2}>
          share of the chip’s peak
        </text>

        {/* rooflines */}
        {rows.map(({ c, r }, k) => {
          const path = `M${x(X[0])},${y(X[0] / r)} L${x(r)},${y(1)} L${x(X[1])},${y(1)}`;
          const lx = x(r);
          return (
            <g key={c.id}>
              <path d={path} fill="none" stroke={COLORS[k]} strokeWidth="3" strokeLinejoin="round" />
              <circle cx={lx} cy={y(1)} r="5" fill={COLORS[k]} />
            </g>
          );
        })}

        {/* legend: ridge points */}
        <g transform={`translate(${narrow ? M.l : M.l + 14} ${narrow ? H - legendH + fs + 8 : y(1) + fs + 14})`}>
          <rect x="-8" y={-fs - 6} width={narrow ? 200 : 234} height={3 * (fs + 6) + 10} rx="6" fill="#fffaf0" stroke="#dfc59a" />
          {rows.map(({ c, r }, k) => (
            <g key={c.id} transform={`translate(0 ${k * (fs + 6)})`}>
              <line x1="0" x2="18" y1={-fs / 3} y2={-fs / 3} stroke={COLORS[k]} strokeWidth="3" />
              <text x="24" y="0" fontSize={fs} fontWeight="700" fill={COLORS[k]}>
                {c.name}: ridge {fmt(r)}
              </text>
            </g>
          ))}
        </g>

        {/* the kernel */}
        <line x1={x(I)} x2={x(I)} y1={M.t} y2={H - M.b} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 4" />
        {rows.map(({ c, f }, k) => (
          <g key={c.id}>
            <circle cx={x(I)} cy={y(f)} r="6" fill="#fffaf0" stroke={COLORS[k]} strokeWidth="3" />
            {f < 0.999 && (
              <text x={x(I) - 9} y={y(f) + 4} textAnchor="end" fontSize={fs} fontWeight="800" fill={COLORS[k]} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
                {pct(f)}
              </text>
            )}
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={x(I)}
          y={H - M.b}
          axis="x"
          label="Kernel arithmetic intensity"
          valueText={`${fmt(I)} FLOP per byte`}
          onDrag={(p) => setI(clampI(x.invert(p.x)))}
          onStep={(d, big) => setI((v) => clampI(v * (big ? 1.5 : 1.1) ** d))}
        />
        <text x={x(I)} y={M.t - 14} textAnchor={x(I) > W - 120 ? 'end' : x(I) < M.l + 100 ? 'start' : 'middle'} fontSize={fs} fontWeight="800" fill={ui.accent}>
          kernel: {fmt(I)} FLOP/byte
        </text>
      </svg>
    </FigureFrame>
  );
}
