import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { exhaustive, sci, durationText, BIT_MARKS, DESIGNER_TIME_2024 } from './verifyModel.js';
import { useWidth, activate } from './layout.js';

// Aha: each extra bit doubles the cases. Bits grow in a straight line; the time to try every case
// grows so fast that by 64 bits it is centuries, even for an impossibly fast simulator.

const N_MAX = 256;
const TIME_MARKS = [
  { s: 1, label: '1 s' },
  { s: 86400, label: '1 day' },
  { s: 3.15576e7, label: '1 year' },
  { s: 3.15576e10, label: '1,000 years' },
  { s: 3.15576e13, label: '1 million years' },
];

export default function StateSpace() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [n, setN] = useState(64);
  const W = narrow ? 360 : 720;
  const L = narrow ? 18 : 30;
  const R = narrow ? 18 : 30;
  const H = narrow ? 250 : 220;
  const xb = linear([0, N_MAX], [L, W - R]);
  const LOG_MIN = -9;
  const LOG_MAX = 15; // log10 seconds shown on the time track
  const xt = linear([LOG_MIN, LOG_MAX], [L, W - R]);
  const e = exhaustive(n);
  const off = e.log10Seconds > LOG_MAX;
  const tx = xt(Math.min(LOG_MAX, Math.max(LOG_MIN, e.log10Seconds)));
  const yBits = 46;
  const yTime = narrow ? 156 : 140;
  const fs = narrow ? 11 : 12.5;
  const set = (v) => setN(Math.max(1, Math.min(N_MAX, Math.round(v))));

  return (
    <FigureFrame
      title="Every extra bit doubles the cases"
      kind="interactive"
      hint="Drag the orange handle to add bits of input and state, and watch the time to try every case."
      caption="A design with n bits of inputs and stored state has 2ⁿ combinations. Even a simulator that tried a billion a second would need centuries for one 32-bit adder's 64 input bits. So nobody tests every case: they choose what to check."
      illustrative="a billion cases a second is far faster than any real simulator runs a large design; it is an upper bound."
      description={`${n} bits give ${sci(e.log10Combos)} combinations. At a billion per second, trying each once takes ${durationText(e.log10Seconds)}. In the 2024 Wilson Research Group study, design engineers spent ${DESIGNER_TIME_2024.verification} % of their time on verification.`}
      controls={
        <>
          <Readout label="Bits" value={n} />
          <Readout label="Combinations" value={sci(e.log10Combos)} />
          <Readout label="At 10⁹ a second" value={durationText(e.log10Seconds)} tone={e.log10Years > 0 ? 'bad' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bits against time to test every case">
        {/* bits track */}
        <text x={L} y={20} fontSize={fs} fontWeight="800" fill={ui.ink}>Bits of input and state</text>
        <rect x={xb(0)} y={yBits - 7} width={xb(N_MAX) - xb(0)} height={14} rx="7" fill={ui.grid} />
        <rect x={xb(0)} y={yBits - 7} width={xb(n) - xb(0)} height={14} rx="7" fill={ui.blue} opacity="0.75" />
        {BIT_MARKS.map((m) => (
          <g key={m.n} role="button" tabIndex={0} aria-label={`Set ${m.n} bits: ${m.label}`} onClick={() => setN(m.n)} onKeyDown={activate(() => setN(m.n))} style={{ cursor: 'pointer' }}>
            <line x1={xb(m.n)} x2={xb(m.n)} y1={yBits + 9} y2={yBits + 16} stroke={ui.ink2} />
            <text x={xb(m.n)} y={yBits + 29} fontSize={fs - 1} textAnchor="middle" fill={ui.link} fontWeight="700">{m.n}</text>
          </g>
        ))}
        <text x={xb(N_MAX)} y={yBits + 29} fontSize={fs - 1} textAnchor="end" fill={ui.ink2}>256</text>
        <text x={L} y={yBits + 46} fontSize={fs - 1.5} fill={ui.ink2}>
          {narrow ? '64 = two 32-bit inputs of an adder' : 'Click a number: 8 = an 8-bit counter, 64 = the two inputs of a 32-bit adder, 128 = 128 flip-flops'}
        </text>

        {/* time track */}
        <text x={L} y={yTime - 30} fontSize={fs} fontWeight="800" fill={ui.ink}>Time to try every case once</text>
        <rect x={xt(LOG_MIN)} y={yTime - 7} width={xt(LOG_MAX) - xt(LOG_MIN)} height={14} rx="7" fill={ui.grid} />
        <rect x={xt(LOG_MIN)} y={yTime - 7} width={tx - xt(LOG_MIN)} height={14} rx="7" fill={e.log10Years > 0 ? ui.bad : ui.ok} opacity="0.7" />
        {TIME_MARKS.filter((m, i) => !narrow || i % 2 === 0).map((m) => (
          <g key={m.label}>
            <line x1={xt(Math.log10(m.s))} x2={xt(Math.log10(m.s))} y1={yTime - 12} y2={yTime + 12} stroke={ui.ink2} strokeDasharray="3 2" />
            <text x={xt(Math.log10(m.s))} y={yTime + 26} fontSize={fs - 1.5} textAnchor="middle" fill={ui.ink2}>{m.label}</text>
          </g>
        ))}
        <circle cx={tx} cy={yTime} r="8" fill={e.log10Years > 0 ? ui.bad : ui.ok} stroke="#fff" strokeWidth="2" />
        {off && (
          <text x={W - R} y={yTime - 14} fontSize={fs - 1} textAnchor="end" fontWeight="800" fill={ui.bad}>off the scale →</text>
        )}
        <text x={W / 2} y={H - 30} fontSize={fs} textAnchor="middle" fontWeight="700" fill={ui.ink}>
          {`${n} bits: ${sci(e.log10Combos)} cases, ${durationText(e.log10Seconds)}`}
        </text>
        <text x={W / 2} y={H - 10} fontSize={fs - 1.5} textAnchor="middle" fill={ui.ink2}>
          {narrow ? 'time axis: each step is ×10 (log scale)' : 'The time axis is logarithmic: each step to the right is ten times longer.'}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={xb(n)}
          y={yBits}
          axis="x"
          label="Number of bits"
          valueText={`${n} bits`}
          onDrag={({ x }) => set(xb.invert(x))}
          onStep={(dir, big) => set(n + dir * (big ? 16 : 1))}
        />
      </svg>
      <div className="fk-panel" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'center' }}>
        <p className="fk-panel__title" style={{ flex: '1 1 100%' }}>So checking is half the work</p>
        <div style={{ flex: '1 1 220px', display: 'flex', height: 22, borderRadius: 6, overflow: 'hidden', fontSize: '0.8rem', fontWeight: 700, color: '#fff' }} aria-hidden="true">
          <span style={{ width: `${DESIGNER_TIME_2024.design}%`, background: ui.blue, padding: '2px 6px' }}>design {DESIGNER_TIME_2024.design} %</span>
          <span style={{ width: `${DESIGNER_TIME_2024.verification}%`, background: ui.accent, padding: '2px 6px' }}>verification {DESIGNER_TIME_2024.verification} %</span>
        </div>
        <p style={{ flex: '1 1 220px' }} className="fk-panel__meta">A design engineer&apos;s time, 2024 Wilson Research Group study (Siemens EDA).</p>
      </div>
    </FigureFrame>
  );
}
