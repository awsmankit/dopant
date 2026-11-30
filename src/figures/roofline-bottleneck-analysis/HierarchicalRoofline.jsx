import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { LogTicksX, LogTicksY, HaloText } from '../ai/PlotAxes.jsx';
import { useNarrow } from '../ai/useNarrow.js';
import { HIER, attainable, ridge, hierBound } from './rooflineLessonsModel.js';

// A hierarchical roofline for the A100: one roof for HBM, one for on-chip SRAM, the Tensor Core peak
// and a lower ceiling for a kernel that misses the Tensor Cores. One kernel has two dots, its
// intensity against HBM and against on-chip memory; it runs at the lowest roof either dot touches.

const I_MIN = 0.5;
const I_MAX = 10000;
const P_MIN = 0.5;
const P_MAX = 1000;
const PRESETS = [
  { id: 'decode', label: 'Decode layer', hbm: 1, sram: 1 },
  { id: 'gemm', label: 'Well-tiled GEMM', hbm: 400, sram: 64 },
  { id: 'poor', label: 'GEMM, poor on-chip reuse', hbm: 400, sram: 8 },
];
const fmt = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(1) : v.toFixed(2));
const clampI = (v) => Math.min(I_MAX / 1.5, Math.max(I_MIN * 1.2, v));
const ADVICE = {
  hbm: 'raise reuse of HBM data: fuse, tile, batch or use smaller formats',
  sram: 'reuse values in registers instead of rereading on-chip memory',
  compute: 'at the compute roof: only a faster format or more hardware helps',
  ceiling: 'below the Tensor Core roof: make the kernel use the Tensor Cores',
};

export default function HierarchicalRoofline() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [iHbm, setIHbm] = useState(400);
  const [iSram, setISram] = useState(8);
  const [tensor, setTensor] = useState(true);
  const W = narrow ? 460 : 680;
  const H = narrow ? 450 : 420;
  const M = { l: narrow ? 62 : 66, r: 16, t: 22, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([I_MIN, I_MAX], [M.l, W - M.r]);
  const y = log10([P_MIN, P_MAX], [H - M.b, M.t]);

  const peak = tensor ? HIER.peak : HIER.noTensor;
  const k = hierBound(iHbm, iSram, { tensor });
  const limiter = k.limiter === 'compute' && !tensor ? 'ceiling' : k.limiter;
  const rHbm = ridge(HIER.peak, HIER.hbm);
  const rSram = ridge(HIER.peak, HIER.sram);
  const diag = (bw, r) => `M${x(I_MIN)},${y(attainable(I_MIN, HIER.peak, bw))} L${x(r)},${y(HIER.peak)}`;
  const toggle = () => setTensor(!tensor);
  const moveHbm = (v) => {
    const h = clampI(v);
    setIHbm(h);
    if (iSram > h) setISram(h);
  };
  const moveSram = (v) => setISram(Math.min(iHbm, clampI(v)));
  const by = y(k.bound);
  const ownRoof = (bw, I) => attainable(I, peak, bw);
  const angHbm = (Math.atan2(y(10) - y(1), x(10000 / HIER.hbm) - x(1000 / HIER.hbm)) * 180) / Math.PI;

  return (
    <FigureFrame
      title="Below the roof: ceilings and on-chip memory"
      kind="interactive"
      hint="Drag the kernel's two dots: blue is its intensity against HBM, green against on-chip memory. Click the dashed 78 TFLOPS line to switch the Tensor Cores off."
      caption="Every memory level has its own slope, and a kernel has a different intensity at each. It runs at the lowest roof any of its dots touches, so a kernel well clear of the HBM ridge can still be limited on chip, or by a ceiling such as missing the Tensor Cores."
      illustrative="On-chip bandwidth is FlashAttention's estimate of about 19 TB/s for the A100's SRAM; real chips have separate L2, shared-memory and register limits. The kernel intensities are examples, not measurements."
      description={`Hierarchical roofline for the A100: Tensor Core peak 312 TFLOPS, no-Tensor-Core ceiling 78 TFLOPS, HBM slope 1,555 GB/s (ridge ${fmt(rHbm)}), on-chip slope about 19 TB/s (ridge ${fmt(rSram)}). The kernel has ${fmt(iHbm)} FLOP per HBM byte and ${fmt(iSram)} FLOP per on-chip byte, Tensor Cores ${tensor ? 'on' : 'off'}. Limits: ${k.limits.map((l) => `${l.label} ${fmt(l.value)} TFLOPS`).join(', ')}. It is limited by ${k.limiterLabel} at ${fmt(k.bound)} TFLOPS.`}
      controls={
        <>
          <Readout label="Limited by" value={`${k.limiterLabel}, ${fmt(k.bound)} TFLOPS`} tone={limiter === 'compute' ? 'good' : 'bad'} />
          <Readout label="What would help" value={ADVICE[limiter]} />
          <Readout label="Each roof at its dot" value={k.limits.map((l) => `${l.id === 'compute' ? (tensor ? 'compute' : 'ceiling') : l.id === 'hbm' ? 'HBM' : 'on-chip'} ${fmt(l.value)}`).join(' · ')} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {PRESETS.map((p) => (
              <Button
                key={p.id}
                onClick={() => {
                  setIHbm(p.hbm);
                  setISram(p.sram);
                }}
              >
                {p.label}
              </Button>
            ))}
            <Button onClick={toggle} aria-pressed={!tensor}>
              {tensor ? 'Tensor Cores off' : 'Tensor Cores on'}
            </Button>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Hierarchical roofline with a two-dot kernel">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} ticks={[1, 10, 100, 1000, 10000]} label="FLOP per byte at that memory level (log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} ticks={[1, 10, 100, 1000]} label="TFLOPS (log scale)" fs={fs - 0.5} titleGap={46} />

        {/* the two slopes and the flat roof */}
        <path d={diag(HIER.sram, rSram)} fill="none" stroke={ui.ok} strokeWidth="3" />
        <path d={diag(HIER.hbm, rHbm)} fill="none" stroke={ui.blue} strokeWidth="3" />
        <line x1={x(rSram)} x2={x(I_MAX)} y1={y(HIER.peak)} y2={y(HIER.peak)} stroke={ui.ink} strokeWidth="3" opacity={tensor ? 1 : 0.3} />
        <HaloText x={x(I_MAX) - 4} y={y(HIER.peak) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink} opacity={tensor ? 1 : 0.5}>
          Tensor Core peak 312
        </HaloText>
        <HaloText transform={`translate(${x(0.6)} ${y(attainable(0.6, 1e9, HIER.sram)) - 8}) rotate(${angHbm})`} fontSize={fs - 0.5} fontWeight="700" fill={ui.ok}>
          on-chip ≈19 TB/s
        </HaloText>
        <HaloText transform={`translate(${x(1.2)} ${y(attainable(1.2, 1e9, HIER.hbm)) + 18}) rotate(${angHbm})`} fontSize={fs - 0.5} fontWeight="700" fill={ui.blue}>
          HBM 1,555 GB/s
        </HaloText>

        {/* the ceiling: clickable */}
        <g onClick={toggle} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle())} role="button" tabIndex={0} aria-pressed={!tensor} aria-label="78 TFLOPS ceiling: switch the Tensor Cores off or on" style={{ cursor: 'pointer' }} className="fk-drag">
          <line x1={x(ridge(HIER.noTensor, HIER.sram))} x2={x(I_MAX)} y1={y(HIER.noTensor)} y2={y(HIER.noTensor)} stroke="transparent" strokeWidth="16" />
          <line x1={x(ridge(HIER.noTensor, HIER.sram))} x2={x(I_MAX)} y1={y(HIER.noTensor)} y2={y(HIER.noTensor)} stroke={ui.accent} strokeWidth={tensor ? 2 : 3.5} strokeDasharray="8 5" />
          <HaloText x={x(I_MAX) - 4} y={y(HIER.noTensor) + 18} textAnchor="end" fontSize={fs - 0.5} fontWeight="700" fill={ui.accent}>
            {tensor ? (narrow ? '78: no Tensor Cores' : 'ceiling 78: no Tensor Cores (click)') : 'Tensor Cores off: 78 (click)'}
          </HaloText>
        </g>

        {/* the kernel: each dot's own roof above it, both dots at the bound */}
        {[
          { I: iHbm, bw: HIER.hbm, c: ui.blue },
          { I: iSram, bw: HIER.sram, c: ui.ok },
        ].map((d, i) => (
          <g key={i}>
            <line x1={x(d.I)} x2={x(d.I)} y1={y(ownRoof(d.bw, d.I))} y2={by} stroke={d.c} strokeDasharray="3 3" strokeWidth="1.5" />
            <circle cx={x(d.I)} cy={y(ownRoof(d.bw, d.I))} r="4" fill={d.c} />
          </g>
        ))}
        <line x1={x(iSram)} x2={x(iHbm)} y1={by} y2={by} stroke={ui.ink2} strokeWidth="2" />
        <HaloText x={(x(iSram) + x(iHbm)) / 2} y={by + 22} textAnchor="middle" fontSize={fs - 0.5} fontWeight="800" fill={ui.ink}>
          {fmt(k.bound)} TFLOPS
        </HaloText>
        <DragHandle
          svgRef={svgRef}
          x={x(iSram)}
          y={by}
          axis="x"
          label="Kernel intensity against on-chip memory"
          valueText={`${fmt(iSram)} FLOP per on-chip byte`}
          onDrag={(p) => moveSram(x.invert(p.x))}
          onStep={(dir, big) => moveSram(iSram * (big ? 2 : 1.25) ** dir)}
        >
          <circle r="11" fill={ui.ok} opacity="0.22" className="fk-drag__halo" />
          <circle r="7.5" fill={ui.ok} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={x(iHbm)}
          y={by}
          axis="x"
          label="Kernel intensity against HBM"
          valueText={`${fmt(iHbm)} FLOP per HBM byte`}
          onDrag={(p) => moveHbm(x.invert(p.x))}
          onStep={(dir, big) => moveHbm(iHbm * (big ? 2 : 1.25) ** dir)}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
          <circle r="7.5" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
