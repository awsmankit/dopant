import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { A100, PLACEMENT, attainable, ridge, ridgeLabel, decodeInt8Intensity, linearIntensity, fmt } from './rooflineModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Workloads of the previous chapter placed on the A100 FP16 Tensor Core roofline. Clicking a point
// selects it; clicking a move arrow (or its button) applies fusion or INT8 quantisation and the point
// slides to its new intensity.

const PEAK = 312;
const BW = A100.bandwidthGBs;
const RIDGE = ridge(PEAK, BW);
const roof = (I) => attainable(I, PEAK, BW);

export default function RooflineKernelPlacement() {
  const [fused, setFused] = useState(false);
  const [int8, setInt8] = useState(false);
  const [sel, setSel] = useState('attn');
  const narrow = useNarrow();
  const W = narrow ? 460 : 700;
  const H = narrow ? 440 : 420;
  const M = { l: 64, r: 16, t: 20, b: 52 };
  const fs = narrow ? 13.5 : 12;
  const x = log10([0.1, 10000], [M.l, W - M.r]);
  const y = log10([0.1, 1000], [H - M.b, M.t]);

  const points = PLACEMENT.map((p) => {
    let I = p.intensity;
    if (p.id === 'attn' && fused) I = p.moved;
    if (p.id === 'decode' && int8) I = decodeInt8Intensity();
    const label = p.id === 'attn' && fused ? 'fused attention' : p.id === 'decode' && int8 ? 'decode, INT8 weights' : p.label;
    return { ...p, I, perf: roof(I), label };
  });
  const cur = points.find((p) => p.id === sel);
  const attn = PLACEMENT.find((p) => p.id === 'attn');
  const attnTo = { x: x(attn.moved), y: y(roof(attn.moved)) };
  const attnFrom = { x: x(attn.intensity), y: y(roof(attn.intensity)) };
  const dFrom = { x: x(linearIntensity(1)), y: y(roof(linearIntensity(1))) };
  const dTo = { x: x(decodeInt8Intensity()), y: y(roof(decodeInt8Intensity())) };
  const ang = (Math.atan2(y(100) - y(1), x(100 / (BW / 1000)) - x(1 / (BW / 1000))) * 180) / Math.PI;
  const labelPos = { relu: [10, 18, 'start'], decode: [10, 16, 'start'], lin8: [10, 16, 'start'], lin64: [10, 16, 'start'], lin256: [-10, 20, 'end'], attn: [-10, -10, 'end'], gemm: [0, 22, 'middle'] };

  return (
    <FigureFrame
      title="Where real workloads sit on the A100 roofline"
      kind="interactive"
      hint="Click the dashed arrows to fuse attention or quantise decode to INT8, and click any point to read its ceiling."
      caption="Decode and element-wise work sit far down the memory roof; big GEMMs and fused attention sit on the flat roof. Fusing attention moves it right from 60 to 1024 FLOP per byte; 8-bit weights double decode's intensity from 1 to 2. Both are moves to the right, the only kind that helps a memory-bound point."
      description={`A100 FP16 Tensor Core roofline: 312 TFLOPS roof, 1555 GB/s diagonal, ridge 200.6 FLOP per byte. Points: ${points.map((p) => `${p.label} at ${fmt(p.I)} FLOP per byte, ${fmt(p.perf)} TFLOPS`).join('; ')}. Selected: ${cur.label}.`}
      controls={
        <>
          <Readout label="Selected" value={cur.label} />
          <Readout label="Intensity" value={`${fmt(cur.I)} FLOP/byte`} />
          <Readout label="Ceiling" value={`${fmt(cur.perf)} TFLOPS (${fmt((cur.perf / PEAK) * 100, 2)}% of peak)`} />
          <Button primary={fused} onClick={() => setFused(!fused)} aria-pressed={fused}>
            {fused ? 'Unfuse attention' : 'Fuse attention'}
          </Button>
          <Button primary={int8} onClick={() => setInt8(!int8)} aria-pressed={int8}>
            {int8 ? 'Back to FP16 weights' : 'Quantise decode to INT8'}
          </Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A100 roofline with workload points">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="arithmetic intensity (FLOP per byte, log scale)" fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="TFLOPS (log scale)" fs={fs - 0.5} titleGap={46} />
        <path d={`M${x(0.1)},${y(roof(0.1))} L${x(RIDGE)},${y(PEAK)} L${x(10000)},${y(PEAK)}`} fill="none" stroke={ui.ink} strokeWidth="3" />
        <HaloText transform={`translate(${x(14)} ${y(roof(14)) - 8}) rotate(${ang})`} fontSize={fs} fontWeight="700" fill={ui.ink}>
          1555 GB/s
        </HaloText>
        <HaloText x={W - M.r - 4} y={y(PEAK) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>
          312 TFLOPS
        </HaloText>
        <line x1={x(RIDGE)} x2={x(RIDGE)} y1={y(PEAK)} y2={H - M.b} stroke={ui.ink2} strokeDasharray="2 4" />
        <HaloText x={x(RIDGE) + 5} y={H - M.b - 8} fontSize={fs - 0.5} fontWeight="700" fill={ui.ink2}>
          ridge {ridgeLabel(RIDGE)}
        </HaloText>
        {/* move arrows */}
        {[
          { id: 'fuse', on: fused, from: attnFrom, to: attnTo, label: 'fuse: 60 → 1024', toggle: () => setFused(!fused), dy: -26 },
          { id: 'int8', on: int8, from: dFrom, to: dTo, label: 'INT8: 1 → 2', toggle: () => setInt8(!int8), dy: -30 },
        ].map((a) => (
          <g key={a.id} onClick={a.toggle} style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label={a.label} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), a.toggle())} className="fk-drag">
            <path d={`M${a.from.x},${a.from.y - 8} Q ${(a.from.x + a.to.x) / 2},${Math.min(a.from.y, a.to.y) + a.dy} ${a.to.x},${a.to.y - 8}`} fill="none" stroke="transparent" strokeWidth="14" />
            <path d={`M${a.from.x},${a.from.y - 8} Q ${(a.from.x + a.to.x) / 2},${Math.min(a.from.y, a.to.y) + a.dy} ${a.to.x},${a.to.y - 8}`} fill="none" stroke={ui.accent} strokeWidth="2.5" strokeDasharray={a.on ? undefined : '6 4'} markerEnd="url(#kp-arrow)" />
            {!a.on && (
              <HaloText x={(a.from.x + a.to.x) / 2} y={Math.min(a.from.y, a.to.y) + a.dy / 2 - 6} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>
                {a.label}
              </HaloText>
            )}
          </g>
        ))}
        <defs>
          <marker id="kp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.accent} />
          </marker>
        </defs>
        {points.map((p) => {
          const [dx, dy, anchor] = labelPos[p.id];
          const on = p.id === sel;
          return (
            <g key={p.id} onClick={() => setSel(p.id)} style={{ cursor: 'pointer', transition: 'transform 400ms' }} role="button" tabIndex={0} aria-label={`${p.label}, ${fmt(p.I)} FLOP per byte`} aria-pressed={on} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(p.id))} className="fk-drag">
              <circle cx={x(p.I)} cy={y(p.perf)} r="14" fill="transparent" />
              <circle cx={x(p.I)} cy={y(p.perf)} r={on ? 8 : 6} fill={p.I < RIDGE ? ui.blue : ui.accent} stroke={on ? ui.ink : '#fff'} strokeWidth="2" />
              {(!narrow || on) && (
                <HaloText x={x(p.I) + dx} y={y(p.perf) + dy} textAnchor={anchor} fontSize={fs - 0.5} fontWeight={on ? 800 : 600} fill={ui.ink}>
                  {p.label} ({fmt(p.I, 2)})
                </HaloText>
              )}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
