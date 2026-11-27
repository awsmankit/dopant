import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { INTERFACES, interfaceGBs, pinsFor } from './memoryModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Width (data pins) against rate per pin, with iso-bandwidth diagonals. The learner drags a design point
// and reads its bandwidth; graphics memory sits top-left (few fast pins), HBM bottom-right (many slow).

const X = [32, 8192];
const Y = [1, 30];
const ISO = [100, 1000, 10000];
const fmtBW = (g) => (g >= 2000 ? `${Number((g / 1000).toPrecision(3))} TB/s` : `${Math.round(g)} GB/s`);
const isoLabel = (g) => (g >= 1000 ? `${g / 1000} TB/s` : `${g} GB/s`);

export default function BandwidthWidthRateChart() {
  const [pt, setPt] = useState({ pins: 512, rate: 8 });
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = narrow ? 440 : 420;
  const M = { l: 60, r: 16, t: 20, b: 52 };
  const fs = narrow ? 13.5 : 12;
  const x = log10(X, [M.l, W - M.r]);
  const y = log10(Y, [H - M.b, M.t]);
  const bw = interfaceGBs(pt.pins, pt.rate);
  const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
  // iso line pins * rate = 8 * GB/s, clipped to the plot
  const iso = (g) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const p = 10 ** (Math.log10(X[0]) + (i / 60) * Math.log10(X[1] / X[0]));
      const r = (8 * g) / p;
      if (r >= Y[0] && r <= Y[1]) pts.push([x(p), y(r)]);
    }
    return pts;
  };

  return (
    <FigureFrame
      title="Bandwidth is width times rate"
      kind="interactive"
      hint="Drag the orange design point: sideways adds pins, upwards makes each pin faster. The diagonals are constant bandwidth."
      caption={`Graphics memory reaches its bandwidth with a few very fast pins; HBM uses many slow ones, which is easy only inside a package. The A100's 5120 pins at 2.43 Gb/s give 1555 GB/s; at GDDR6X's 24 Gb/s the same bandwidth would need ${Math.round(pinsFor(1555, 24))} pins on a circuit board.`}
      description={`Log-log chart of data pins (32 to 8192) against Gb/s per pin (1 to 30), with diagonals at 100 GB/s, 1 TB/s and 10 TB/s. GDDR6X device: 32 pins at 19 to 24 Gb/s (76 to 96 GB/s). 12 GDDR6X devices: 384 pins at 24 Gb/s, 1152 GB/s. HBM2 stack: 1024 pins at 2.43 Gb/s, 311 GB/s. A100: 5120 pins at 2.43 Gb/s, 1555 GB/s. HBM3E stack: 1024 pins at 9.2 Gb/s, about 1.2 TB/s. Design point: ${Math.round(pt.pins)} pins at ${pt.rate.toPrecision(3)} Gb/s = ${fmtBW(bw)}.`}
      controls={
        <>
          <Readout label="Your interface" value={`${Math.round(pt.pins)} pins × ${pt.rate.toPrecision(3)} Gb/s`} />
          <Readout label="Bandwidth" value={fmtBW(bw)} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Memory interface width against per-pin rate">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} ticks={[32, 128, 512, 2048, 8192]} format={String} label="data pins (interface width, log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} ticks={[1, 3, 10, 30]} format={String} label="Gb/s per pin (log scale)" fs={fs - 0.5} titleGap={42} />
        {ISO.map((g) => {
          const pts = iso(g);
          if (pts.length < 2) return null;
          const [lx, ly] = pts[Math.floor(pts.length * 0.15)];
          return (
            <g key={g}>
              <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')} fill="none" stroke={ui.ink2} strokeDasharray="5 5" />
              <HaloText x={lx + 4} y={ly - 6} fontSize={fs - 0.5} fontWeight="700" fill={ui.ink2}>
                {isoLabel(g)}
              </HaloText>
            </g>
          );
        })}
        {INTERFACES.map((d) => {
          const c = d.kind === 'hbm' ? ui.blue : '#8e1f6b';
          const right = d.pins < 2000;
          return (
            <g key={d.id}>
              {d.rateMin && <line x1={x(d.pins)} x2={x(d.pins)} y1={y(d.rateMin)} y2={y(d.rate)} stroke={c} strokeWidth="6" strokeLinecap="round" opacity="0.5" />}
              <circle cx={x(d.pins)} cy={y(d.rate)} r="6" fill={c} stroke="#fff" strokeWidth="1.5" />
              <HaloText x={x(d.pins) + (right ? 10 : -10)} y={y(d.rate) + d.dy} textAnchor={right ? 'start' : 'end'} fontSize={fs - 0.5} fontWeight="700" fill={c}>
                {d.label}, {d.bw}
              </HaloText>
            </g>
          );
        })}
        <DragHandle
          svgRef={svgRef}
          x={x(pt.pins)}
          y={y(pt.rate)}
          axis="xy"
          label="Design point: pins and rate"
          valueText={`${Math.round(pt.pins)} pins at ${pt.rate.toPrecision(3)} Gb/s, ${fmtBW(bw)}`}
          onDrag={(p) => setPt({ pins: clamp(x.invert(p.x), X), rate: clamp(y.invert(p.y), Y) })}
          onStep={(dir, big) => setPt({ ...pt, pins: clamp(pt.pins * 2 ** (dir * (big ? 1 : 0.25)), X) })}
        />
        <HaloText x={x(pt.pins) + 12} y={y(pt.rate) - 12} fontSize={fs + 0.5} fontWeight="800" fill={ui.accent}>
          {fmtBW(bw)}
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
