import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { busyCount, isBusy, latency, utilisation, passCounts } from './systolicModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Fill and drain on a 3 x 3 output-stationary array. The learner drags K (the dot-product length) along
// the utilisation curve; the strip of per-cycle grids above shows where the idle corners go.

const N = 3;
const K_MIN = 1;
const K_MAX = 256;
const MARKS = [3, 12, 192];
const pct = (u) => `${Math.round(u * 100)}%`;

function MiniGrid({ cycle, K, x, y, size }) {
  const c = size / N;
  const n = busyCount(N, N, K, cycle);
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: N }, (_, i) =>
        Array.from({ length: N }, (_, j) => {
          const on = isBusy(i, j, K, cycle);
          return <rect key={`${i}${j}`} x={j * c + 1} y={i * c + 1} width={c - 2} height={c - 2} rx="2" fill={on ? ui.accent : '#e9dcc4'} stroke={on ? '#a8410f' : '#d6c3a0'} />;
        }),
      )}
      <text x={size / 2} y={size + 15} textAnchor="middle" fontSize="12" fontWeight="700" fill={n === N * N ? ui.ok : ui.ink2}>
        {n}
      </text>
      <text x={size / 2} y={-6} textAnchor="middle" fontSize="11" fill={ui.ink2}>
        c{cycle}
      </text>
    </g>
  );
}

export default function Systolic3x3Utilisation() {
  const [K, setK] = useState(3);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const T = latency(N, N, K);
  const U = utilisation(N, N, K);

  // Strip of grids: all cycles if they fit, otherwise the fill, a gap, and the drain.
  const maxShown = narrow ? 8 : 13;
  const size = narrow ? 40 : 36;
  const gap = narrow ? 13 : 13;
  const cycles = T <= maxShown ? Array.from({ length: T }, (_, c) => c) : [0, 1, 2, 3, null, null, T - 4, T - 3, T - 2, T - 1];
  const stripW = cycles.length * (size + gap) - gap;
  const stripX = (W - stripW) / 2;

  const top = 120; // plot starts below the strip
  const H = top + (narrow ? 300 : 260);
  const M = { l: 62, r: 16, t: top + 14, b: 46 };
  const x = log10([K_MIN, K_MAX], [M.l, W - M.r]);
  const y = linear([0, 1], [H - M.b, M.t]);
  const curve = Array.from({ length: 160 }, (_, i) => {
    const k = 10 ** ((i / 159) * Math.log10(K_MAX));
    return `${i ? 'L' : 'M'}${x(k).toFixed(1)},${y(utilisation(N, N, k)).toFixed(1)}`;
  }).join('');
  const setKc = (k) => setK(Math.round(Math.min(K_MAX, Math.max(K_MIN, k))));

  return (
    <FigureFrame
      title="Fill and drain: why a 3 × 3 array idles"
      kind="interactive"
      hint="Drag the dot along the curve to lengthen the dot product K. The idle corners stay the same size while the busy middle grows."
      caption="Each pass costs K + 4 cycles on a 3 × 3 array, and the 4 extra cycles are the fill and drain triangles where some PEs wait. Utilisation K / (K + 4) is 43% at K = 3, 75% at K = 12 and 98% at K = 192."
      description={`A 3 by 3 output-stationary array computing with dot-product length ${K} takes ${T} cycles. Busy PEs per cycle: ${Array.from({ length: Math.min(T, 20) }, (_, c) => busyCount(N, N, K, c)).join(', ')}${T > 20 ? ', …' : ''}. Utilisation is ${pct(U)}. Marked values: 43% at K = 3, 75% at K = 12, 98% at K = 192.`}
      controls={
        <>
          <Readout label="Dot-product length K" value={K} />
          <Readout label="Cycles T = K + 4" value={T} />
          <Readout label="MACs / PE-cycles" value={`${passCounts(N, N, K).macs} / ${passCounts(N, N, K).peCycles}`} />
          <Readout label="Utilisation" value={pct(U)} tone={U > 0.9 ? 'good' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Busy processing elements per cycle and utilisation against K">
        <text x={16} y={22} fontSize="13" fontWeight="800" fill={ui.ink}>
          Busy PEs in each cycle (orange = doing a MAC)
        </text>
        {cycles.map((c, idx) =>
          c === null ? (idx === 5 ? null : (
            <text key="gap" x={stripX + idx * (size + gap) + size + gap / 2} y={46 + size / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ok}>
              {T - 8} more full cycles
            </text>
          )) : (
            <MiniGrid key={c} cycle={c} K={K} x={stripX + idx * (size + gap)} y={46} size={size} />
          ),
        )}
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="dot-product length K (log scale)" ticks={[1, 3, 12, 48, 192]} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="utilisation" ticks={[0, 0.25, 0.5, 0.75, 1]} format={(v) => `${v * 100}%`} titleGap={50} />
        {MARKS.map((k) => (
          <g key={k}>
            <rect x={x(k) - 7} y={y(utilisation(N, N, k))} width="14" height={H - M.b - y(utilisation(N, N, k))} fill={ui.blue} opacity="0.22" />
            <HaloText x={x(k)} y={y(utilisation(N, N, k)) - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.blue}>
              {pct(utilisation(N, N, k))}
            </HaloText>
          </g>
        ))}
        <path d={curve} fill="none" stroke={ui.ink} strokeWidth="2.5" />
        <line x1={x(K)} x2={x(K)} y1={y(U)} y2={H - M.b} stroke={ui.accent} strokeDasharray="5 4" />
        <DragHandle
          svgRef={svgRef}
          x={x(K)}
          y={y(U)}
          axis="x"
          label="Dot-product length K"
          valueText={`K ${K}, ${T} cycles, utilisation ${pct(U)}`}
          onDrag={(p) => setKc(x.invert(p.x))}
          onStep={(dir, big) => setKc(big ? K * 2 ** dir : K + dir)}
        />
        <HaloText x={x(K) + (K > 60 ? -14 : 14)} y={y(U) + 22} textAnchor={K > 60 ? 'end' : 'start'} fontSize="13" fontWeight="800" fill={ui.accent}>
          K = {K}: {pct(U)}
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
