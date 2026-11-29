import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { shareOfPeak, TPU, TPU_MEAN_TOPS, TPU_PEAK_TOPS, WORKLOADS } from './drawingsModel.js';

// The first Google TPU (Jouppi et al., 2017): the 92 TOPS headline against the TOPS measured on six
// production workloads. Click a bar to see how far below the headline it is, and why.

const H = 340;
const M = { l: 52, r: 16, t: 40, b: 46 };
const MAX = 100;
const y = (v) => H - M.b - (v / MAX) * (H - M.t - M.b);
const BARS = [...WORKLOADS, { id: 'Mean', tops: TPU_MEAN_TOPS, limit: 'mean' }];

const COLOUR = { memory: ui.blue, idle: '#8e1f6b', 'near peak': ui.ok, mean: ui.ink };
const WHY = {
  memory: 'The paper puts this gap down mostly to memory bandwidth: the weights cannot arrive fast enough to keep the matrix unit busy.',
  idle: 'The matrix unit is active on less than half the cycles, and on those only about half its MACs hold useful weights, because some layers are shallow.',
  'near peak': 'The best case: this workload keeps the matrix unit busy almost all the time.',
  mean: 'The average of the six. A buyer who read only the headline would expect more than four times this.',
};

export default function TpuPeakVsMeasured() {
  const [sel, setSel] = useState(6);
  const [boxRef, narrow] = useNarrow();
  const W = narrow ? 440 : 640;
  const SLOT = (W - M.l - M.r) / BARS.length;
  const BW = SLOT * 0.62;
  const b = BARS[sel];
  const pct = shareOfPeak(b.tops) * 100;

  return (
    <FigureFrame
      title="The headline against the measurements"
      kind="interactive"
      hint="Click a bar to compare that workload with the 92 TOPS headline."
      caption="The headline peak is units × 2 × clock: 65,536 multiply-accumulate units at 700 MHz. Real workloads reached 3 % to 93.5 % of it, 23 % on average, mostly because memory could not keep up."
      description={`First Google TPU: peak ${TPU.quotedPeak} TOPS (65,536 × 2 × 700 MHz = ${TPU_PEAK_TOPS.toFixed(2)}). Measured: ${WORKLOADS.map((w) => `${w.id} ${w.tops}`).join(', ')} TOPS, mean ${TPU_MEAN_TOPS}. Selected ${b.id}: ${b.tops} TOPS, ${pct.toFixed(1)} % of peak. ${WHY[b.limit]}`}
      controls={
        <>
          <Readout label="Workload" value={b.id} />
          <Readout label="Measured" value={`${b.tops.toFixed(1)} TOPS`} />
          <Readout label="Share of 92 TOPS" value={`${pct.toFixed(1)} %`} tone={pct > 50 ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={boxRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bar chart of measured TOPS for six workloads and their mean, with the peak line">
        {[0, 20, 40, 60, 80, 100].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v}</text>
          </g>
        ))}
        <text x={14} y={(M.t + H - M.b) / 2} textAnchor="middle" fontSize="12.5" fill={ui.ink} transform={`rotate(-90 14 ${(M.t + H - M.b) / 2})`}>TOPS (8-bit)</text>
        <line x1={M.l} x2={W - M.r} y1={y(TPU_PEAK_TOPS)} y2={y(TPU_PEAK_TOPS)} stroke={ui.bad} strokeWidth="2.5" strokeDasharray="7 4" />
        <text x={M.l + 6} y={y(TPU_PEAK_TOPS) - 8} fontSize="13" fontWeight="700" fill={ui.bad}>headline peak: 65,536 MACs × 2 × 700 MHz = 92 TOPS</text>
        {BARS.map((w, i) => {
          const x = M.l + i * SLOT + (SLOT - BW) / 2;
          const on = i === sel;
          const pick = () => setSel(i);
          return (
            <g
              key={w.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${w.id}: ${w.tops} TOPS`}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick();
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect x={M.l + i * SLOT + 2} y={M.t} width={SLOT - 4} height={H - M.t - M.b} fill={on ? ui.accent : 'transparent'} opacity={on ? 0.1 : 1} />
              <rect x={x} y={y(w.tops)} width={BW} height={y(0) - y(w.tops)} rx="3" fill={COLOUR[w.limit]} stroke={on ? ui.accent : 'none'} strokeWidth="3" />
              <text x={x + BW / 2} y={w.tops > 75 ? y(w.tops) + 18 : y(w.tops) - 6} textAnchor="middle" fontSize="13" fontWeight="800" fill={w.tops > 75 ? '#fff' : ui.ink}>{w.tops.toFixed(1)}</text>
              <text x={x + BW / 2} y={H - M.b + 18} textAnchor="middle" fontSize="12.5" fontWeight={on ? 800 : 600} fill={on ? ui.accent : ui.ink}>{w.id}</text>
            </g>
          );
        })}
        <text x={W - M.r} y={H - 8} textAnchor="end" fontSize="11.5" fill={ui.ink2}>blue: memory-bound · purple: matrix unit underused · green: near peak</text>
      </svg>
      </div>
      <div className="fk-panel" aria-live="polite" style={{ '--c': COLOUR[b.limit] }}>
        <p className="fk-panel__title">{`${b.id}: ${b.tops.toFixed(1)} of 92 TOPS`}</p>
        <p>{WHY[b.limit]}</p>
      </div>
    </FigureFrame>
  );
}
