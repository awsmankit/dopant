import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { NUMBERS } from '../../data/numbers.js';
import { feeds, matmulFmas, peakTflops, race, SM_RATES, TC_FMA_PER_CLOCK, TC_SHAPE } from './gpuArchModel.js';
import { useNarrow } from './useNarrow.js';

// Top: one tensor core's work in one clock, an 8 × 4 tile of A times a 4 × 8 tile of B added into an
// 8 × 8 tile of C. Clicking an output shows the row and column that feed it. Bottom: the same 64 × 64
// × 64 product on one SM's FP32 lanes and on its tensor cores; the learner drags the clock along.

const FMAS = matmulFmas(64, 64, 64);
const TOTAL_CLOCKS = race(FMAS, 0).fp32.clocks; // 4096
const SMS = NUMBERS['a100.sms'].value;
const GHZ = NUMBERS['a100.boostClock'].value / 1000;
const fmt = (n) => n.toLocaleString('en-GB');

export default function TensorCoreRace() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [sel, setSel] = useState([2, 5]);
  const [clock, setClock] = useState(256);
  const r = race(FMAS, clock);
  const f = feeds(sel[0], sel[1]);
  const inA = (i, k) => f.a.some(([a, b]) => a === i && b === k);
  const inB = (k, j) => f.b.some(([a, b]) => a === k && b === j);

  const W = narrow ? 360 : 640;
  const fs = narrow ? 13 : 12.5;
  const c = narrow ? 15 : 16;
  const { m, k, n } = TC_SHAPE;
  // tile layout: B above C, A to the left of C
  const ox = narrow ? 60 : 70;
  const oy = 34;
  const aX = ox;
  const cX = ox + k * c + 10;
  const bY = oy;
  const cY = oy + k * c + 10;
  const tileBottom = cY + m * c;

  const sideX = narrow ? 12 : cX + n * c + 44;
  const sideY = narrow ? tileBottom + 40 : oy + 4;
  const raceTop = narrow ? sideY + 112 : tileBottom + 46;
  const M = { l: narrow ? 12 : 20, r: narrow ? 16 : 24 };
  const xs = linear([0, TOTAL_CLOCKS], [M.l + (narrow ? 0 : 100), W - M.r]);
  const barH = 20;
  const H = raceTop + 30 + 2 * (barH + 22) + 34;

  const fp32Peak = peakTflops(SMS, SM_RATES.fp32.fmaPerClock, GHZ);
  const tcPeak = peakTflops(SMS, SM_RATES.tensor.fmaPerClock, GHZ);

  const cellProps = (on, base) => ({ fill: on ? ui.accent : base, stroke: ui.ink2, strokeWidth: 0.6 });

  return (
    <FigureFrame
      title="A tensor core multiplies whole tiles"
      kind="interactive"
      hint="Click any square of C to see what feeds it, then drag the clock along the race below."
      caption={`One tensor core does an 8 × 4 × 8 tile, 256 multiply-adds, every clock. An SM's four tensor cores do 1,024 per clock against 64 on its FP32 lanes, so the same matrix product finishes 16 times sooner.`}
      illustrative="the race assumes both units stay fed every clock, which real kernels rarely achieve; per-clock rates and the 16× ratio are from the A100 whitepaper (2020)."
      description={`One tensor core per clock: A (8 × 4) times B (4 × 8) added into C (8 × 8), 256 multiply-adds. Output C(${sel[0]}, ${sel[1]}) uses row ${sel[0]} of A and column ${sel[1]} of B: 4 multiply-adds. A 64 × 64 × 64 product (${fmt(FMAS)} multiply-adds) on one A100 SM: FP32 lanes at 64 per clock need ${fmt(r.fp32.clocks)} clocks, tensor cores at 1,024 per clock need ${fmt(r.tensor.clocks)}. After ${fmt(clock)} clocks the FP32 lanes are ${Math.round(r.fp32.done * 100)} % done and the tensor cores ${Math.round(r.tensor.done * 100)} %. Whole chip at ${NUMBERS['a100.boostClock'].value} MHz: ${fp32Peak.toFixed(1)} TFLOPS FP32, ${tcPeak.toFixed(1)} TFLOPS FP16 on tensor cores.`}
      controls={
        <>
          <Readout label="Clock" value={fmt(clock)} />
          <Readout label="FP32 lanes done" value={`${Math.round(r.fp32.done * 100)} %`} />
          <Readout label="Tensor cores done" value={`${Math.round(r.tensor.done * 100)} %`} tone={r.tensor.done === 1 ? 'good' : undefined} />
          <Readout label="A100 peak: FP32 vs tensor FP16" value={`${fp32Peak.toFixed(1)} vs ${tcPeak.toFixed(1)} TFLOPS`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One tensor core clock, and a race between FP32 lanes and tensor cores">
        <text x={narrow ? 12 : 20} y={18} fontSize={fs} fontWeight="700" fill={ui.ink}>one tensor core, one clock: C += A × B</text>
        {/* B: k rows × n cols, above C */}
        <text x={cX - 6} y={bY + (k * c) / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.blue}>B</text>
        {Array.from({ length: k * n }, (_, i) => {
          const kk = Math.floor(i / n);
          const j = i % n;
          return <rect key={`b${i}`} x={cX + j * c} y={bY + kk * c} width={c} height={c} {...cellProps(inB(kk, j), '#dbe4f4')} />;
        })}
        {/* A: m rows × k cols, left of C */}
        <text x={aX + (k * c) / 2} y={tileBottom + 15} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ok}>A</text>
        {Array.from({ length: m * k }, (_, i) => {
          const ii = Math.floor(i / k);
          const kk = i % k;
          return <rect key={`a${i}`} x={aX + kk * c} y={cY + ii * c} width={c} height={c} {...cellProps(inA(ii, kk), '#d6eadb')} />;
        })}
        {/* C: m × n, clickable */}
        <text x={cX + (n * c) / 2} y={tileBottom + 15} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>C (8 × 8)</text>
        {Array.from({ length: m * n }, (_, idx) => {
          const i = Math.floor(idx / n);
          const j = idx % n;
          const on = sel[0] === i && sel[1] === j;
          const lit = sel[0] === i || sel[1] === j;
          return (
            <rect
              key={`c${idx}`}
              x={cX + j * c}
              y={cY + i * c}
              width={c}
              height={c}
              fill={on ? ui.accent : lit ? '#f6d9bd' : '#fff8ec'}
              stroke={ui.ink2}
              strokeWidth="0.6"
              style={{ cursor: 'pointer' }}
              tabIndex={0}
              role="button"
              aria-label={`Output C row ${i} column ${j}`}
              aria-pressed={on}
              onClick={() => setSel([i, j])}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSel([i, j]);
                }
              }}
            />
          );
        })}
        <g fontSize={fs} fill={ui.ink}>
          <text x={sideX} y={sideY + 0}><tspan fontWeight="700">C({sel[0]}, {sel[1]})</tspan> = row {sel[0]} of A · column {sel[1]} of B</text>
          <text x={sideX} y={sideY + 18}>= {f.fmas} multiply-adds this clock</text>
          <text x={sideX} y={sideY + 40}>all 64 outputs: 8 × 4 × 8 = <tspan fontWeight="700">{TC_FMA_PER_CLOCK}</tspan></text>
          <text x={sideX} y={sideY + 64} fill={ui.ink2}>per SM per clock: FP32 lanes 64,</text>
          <text x={sideX} y={sideY + 82} fill={ui.ink2}>4 tensor cores × 256 = 1,024</text>
        </g>

        <text x={M.l} y={raceTop} fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? `one SM: 64 × 64 × 64 (${fmt(FMAS)} multiply-adds)` : `one SM, a 64 × 64 × 64 product (${fmt(FMAS)} multiply-adds)`}</text>
        {[
          { id: 'fp32', label: 'FP32 lanes', done: r.fp32.done, clocks: r.fp32.clocks },
          { id: 'tensor', label: 'Tensor cores', done: r.tensor.done, clocks: r.tensor.clocks },
        ].map((b, i) => {
          const y = raceTop + 14 + i * (barH + 22);
          const x0 = xs(0);
          const full = xs(b.clocks) - x0;
          return (
            <g key={b.id}>
              <text x={narrow ? x0 : M.l} y={narrow ? y - 3 : y + barH / 2 + 4} fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? '' : b.label}</text>
              <rect x={x0} y={y + (narrow ? 2 : 0)} width={full} height={barH} rx="3" fill="none" stroke={ui.ink2} strokeDasharray="3 3" />
              <rect x={x0} y={y + (narrow ? 2 : 0)} width={full * b.done} height={barH} rx="3" fill={b.done === 1 ? ui.ok : ui.accentSoft} opacity="0.85" />
              <text x={Math.min(x0 + full + 6, W - M.r - 4)} y={y + barH / 2 + 6 + (narrow ? 2 : 0)} textAnchor={x0 + full + 120 > W ? 'end' : 'start'} fontSize={fs - 1} fill={ui.ink}>
                {narrow ? `${b.label}: ` : ''}{fmt(b.clocks)} clocks
              </text>
            </g>
          );
        })}
        {(() => {
          const axisY = raceTop + 14 + 2 * (barH + 22);
          return (
            <g>
              <line x1={xs(0)} x2={xs(TOTAL_CLOCKS)} y1={axisY} y2={axisY} stroke={ui.ink2} />
              {[0, 1024, 2048, 3072, 4096].map((v) => (
                <text key={v} x={xs(v)} y={axisY + 16} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2}>{v}</text>
              ))}
              <line x1={xs(clock)} x2={xs(clock)} y1={raceTop + 10} y2={axisY} stroke={ui.accent} strokeWidth="1.5" />
              <DragHandle
                svgRef={svgRef}
                x={xs(clock)}
                y={axisY}
                axis="x"
                label="Clock cycle"
                valueText={`clock ${clock}: FP32 lanes ${Math.round(r.fp32.done * 100)} percent done, tensor cores ${Math.round(r.tensor.done * 100)} percent done`}
                onDrag={({ x }) => setClock(Math.round(Math.min(TOTAL_CLOCKS, Math.max(0, xs.invert(x))) / 16) * 16)}
                onStep={(dir, big) => setClock((v) => Math.min(TOTAL_CLOCKS, Math.max(0, v + dir * (big ? 512 : 64))))}
              />
              <text x={xs(TOTAL_CLOCKS)} y={axisY + 30} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>clock cycles</text>
            </g>
          );
        })()}
      </svg>
    </FigureFrame>
  );
}
