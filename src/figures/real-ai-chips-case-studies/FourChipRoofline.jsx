import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { decadeTicks, log10 } from '../kit/scales.js';
import { CHIP, CONDITIONS, fmtRate, fmtRidge, placeKernel } from './chipsModel.js';
import { Clickable, RacStyle } from './chipParts.jsx';
import { useNarrow } from './useNarrow.js';

// Aha: the ridge point is a design decision. On one roofline at matched precision, the chips' ridges span
// three to four orders of magnitude, so the same kernel (say a batch-1 decode at 1 FLOP per byte) is
// memory-bound on the HBM chips and compute-bound on the wafer.

const M = { l: 62, r: 18, t: 22, b: 48 };
const X0 = 0.1;
const X1 = 10000;
const clampX = (v) => Math.min(X1, Math.max(X0, v));

function geometry(narrow) {
  const W = narrow ? 420 : 640;
  const H = narrow ? 460 : 400;
  return { W, H, xs: log10([X0, X1], [M.l, W - M.r]), ys: log10([0.001, 10000], [H - M.b, M.t]) };
}

function roofPoints(r, { xs, ys }) {
  const T = r.peak / 1e12;
  const B = r.bw / 1e12;
  const ridge = T / B;
  const pts = [];
  if (ridge > X0) pts.push(`${xs(X0)},${ys(B * X0)}`, `${xs(Math.min(ridge, X1))},${ys(Math.min(T, B * X1))}`);
  else pts.push(`${xs(X0)},${ys(T)}`);
  if (ridge < X1) pts.push(`${xs(X1)},${ys(T)}`);
  return pts.join(' ');
}

const fmtI = (v) => (v >= 10 ? Math.round(v).toLocaleString('en-GB') : String(Number(v.toPrecision(2))));

export default function FourChipRoofline() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const geo = geometry(narrow);
  const { W, H, xs, ys } = geo;
  const [condId, setCondId] = useState('fp16');
  const [intensity, setIntensity] = useState(1);
  const [sel, setSel] = useState(null);
  const cond = CONDITIONS[condId];
  const placed = placeKernel(condId, intensity);
  const unit = condId === 'fp16' ? 'FLOP' : 'op';
  const rateUnit = condId === 'fp16' ? 'TFLOPS' : 'TOPS';
  const selRoof = sel && cond.roofs[sel] ? { ...cond.roofs[sel], ...placed.find((p) => p.id === sel) } : null;

  const changeCond = (id) => {
    setCondId(id);
    setIntensity(CONDITIONS[id].decode);
    if (sel && !CONDITIONS[id].roofs[sel]) setSel(null);
  };

  const step = (dir, big) => setIntensity((v) => clampX(v * 10 ** (dir * (big ? 0.5 : 0.1))));

  return (
    <FigureFrame
      title="Four ridge points on one roofline"
      kind="interactive"
      hint="Drag the orange handle along the bottom to move the kernel; click a roof to pick out that chip."
      caption="Each roof is one chip: a slope where memory bandwidth limits, a flat top at peak compute. The corner is its ridge point. Left of a chip’s ridge, more compute would not help that chip."
      illustrative={`every roof uses the same precision and dense peaks, counting a multiply-accumulate as two operations. TPU v4 and the H100 are drawn against their HBM, TPU v1 against its DDR3, but WSE-2 against its on-chip SRAM, because it has no off-chip memory for compute: a different memory level. H100 values from its 2023 datasheet.`}
      description={`${cond.label}. Kernel at ${fmtI(intensity)} ${unit} per byte. ${placed.map((p) => `${CHIP[p.id].name}: ridge ${fmtRidge(p.ridge)}, reaches ${fmtRate(p.rate)} ${rateUnit}, ${p.memoryBound ? 'memory-bound' : 'compute-bound'}`).join('; ')}. ${Object.values(cond.missing).join('. ')}.`}
      controls={
        <>
          <Segmented label="Compare at" value={condId} options={[{ value: 'fp16', label: '16-bit float' }, { value: 'int8', label: '8-bit integer' }]} onChange={changeCond} />
          {placed.map((p) => (
            <Readout key={p.id} label={CHIP[p.id].name} value={`${fmtRate(p.rate)} ${rateUnit} (${p.share >= 0.995 ? '100' : (p.share * 100).toPrecision(2)} %)`} tone={p.memoryBound ? 'bad' : 'good'} />
          ))}
        </>
      }
    >
      <RacStyle />
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Roofline of ${Object.keys(cond.roofs).length} chips at ${cond.label}`}>
        {decadeTicks(0.001, 10000).map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v >= 1 ? v.toLocaleString('en-GB') : v}</text>
          </g>
        ))}
        {decadeTicks(X0, X1).map((v) => (
          <g key={`x${v}`}>
            <line x1={xs(v)} x2={xs(v)} y1={M.t} y2={H - M.b} stroke={ui.grid} />
            <text x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize="12" fill={ui.ink2}>{v >= 1 ? v.toLocaleString('en-GB') : v}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 8} textAnchor="middle" fontSize="12.5" fill={ui.ink}>{unit === 'FLOP' ? 'FLOP' : 'operations'} per byte read (arithmetic intensity)</text>
        <text x="14" y={(M.t + H - M.b) / 2} textAnchor="middle" fontSize="12.5" fill={ui.ink} transform={`rotate(-90 14 ${(M.t + H - M.b) / 2})`}>{rateUnit}, log scale</text>

        {/* batch-1 decode reference */}
        <line x1={xs(cond.decode)} x2={xs(cond.decode)} y1={M.t} y2={H - M.b} stroke={ui.ink2} strokeWidth="1" strokeDasharray="2 4" />
        <text x={xs(cond.decode) - 6} y={ys(0.1)} fontSize="12" fill={ui.ink2} textAnchor="middle" transform={`rotate(-90 ${xs(cond.decode) - 6} ${ys(0.1)})`}>batch-1 decode</text>

        {Object.entries(cond.roofs).map(([id, r]) => {
          const c = CHIP[id];
          const on = sel === id;
          const dim = sel && !on;
          const T = r.peak / 1e12;
          const rid = T / (r.bw / 1e12);
          return (
            <Clickable key={id} label={`${c.name}: ${r.note}, ridge ${fmtRidge(rid)}. Pick this chip`} pressed={on} onClick={() => setSel(on ? null : id)}>
              <polyline points={roofPoints(r, geo)} fill="none" stroke="transparent" strokeWidth="18" />
              <polyline points={roofPoints(r, geo)} fill="none" stroke={c.color} strokeWidth={on ? 5 : 3} opacity={dim ? 0.3 : 1} strokeLinejoin="round" />
              {rid > X0 && <circle cx={xs(rid)} cy={ys(T)} r={on ? 6 : 4.5} fill={c.color} stroke="#fff" strokeWidth="1.5" opacity={dim ? 0.3 : 1} />}
              <text x={W - M.r - 4} y={ys(T) - 7} textAnchor="end" fontSize="13" fontWeight="700" fill={c.color} opacity={dim ? 0.4 : 1}>
                {c.name} · ridge {fmtRidge(rid)}
              </text>
            </Clickable>
          );
        })}

        {/* the kernel */}
        <line x1={xs(intensity)} x2={xs(intensity)} y1={M.t + 20} y2={H - M.b} stroke={ui.accent} strokeWidth="2" strokeDasharray="6 4" />
        {placed.map((p) => (
          <circle key={p.id} cx={xs(intensity)} cy={ys(p.rate / 1e12)} r="5.5" fill="#fff" stroke={CHIP[p.id].color} strokeWidth="3" />
        ))}
        <text x={xs(intensity) + (intensity > 300 ? -8 : 8)} y={H - M.b - 26} textAnchor={intensity > 300 ? 'end' : 'start'} fontSize="13" fontWeight="700" fill={ui.accent}>
          kernel: {fmtI(intensity)} {unit}/byte
        </text>
        <DragHandle
          svgRef={svgRef}
          x={xs(intensity)}
          y={H - M.b}
          axis="x"
          label="Kernel arithmetic intensity"
          valueText={`${fmtI(intensity)} ${unit} per byte`}
          onDrag={({ x }) => setIntensity(clampX(xs.invert(Math.min(W - M.r, Math.max(M.l, x)))))}
          onStep={step}
        />
      </svg>
      <p style={{ margin: '2px 12px 0', fontSize: '0.85rem', color: ui.ink2 }}>Not drawn at this precision: {Object.values(cond.missing).join('; ')}.</p>
      {selRoof && (
        <div className="fk-panel" aria-live="polite" style={{ '--c': CHIP[sel].color }}>
          <p className="fk-panel__title">{CHIP[sel].name}: {selRoof.note}</p>
          <p>
            Peak {fmtRate(selRoof.peak)} {rateUnit} ÷ {fmtRate(selRoof.bw)} TB/s = ridge at {fmtRidge(selRoof.ridge)} {unit} per byte. At {fmtI(intensity)} {unit} per byte it reaches {fmtRate(selRoof.rate)} {rateUnit}, {selRoof.memoryBound ? 'limited by memory' : 'limited by compute'}.
          </p>
        </div>
      )}
    </FigureFrame>
  );
}
