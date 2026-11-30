import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { MONO } from '../verilog-systemverilog-basics/hdlStyle.js';
import { PIPE, pipeTiming } from './rtlModel.js';

// A multiply-accumulate datapath with one spare pipeline register. The learner drags it onto the
// datapath; the timing bars and readouts come from pipeTiming(). Inside the adder the register sits
// in the accumulate loop, and the figure says what that does to the function.

const X0 = 46; // where the logic starts (after the input registers)
const K = 88; // px per ns on the datapath
const LOGIC = PIPE.mult + PIPE.add;
const DY = 64; // datapath centre line
const PARK = { x: 30, y: 130 };
const TK = 70; // px per ns on the timing bars
const TX = 66;

const snap = (v) => Math.round(v / 0.05) * 0.05;
const ns = (v) => v.toFixed(2);

function StageBar({ y, label, logic, parts, worst }) {
  const segs = [
    { w: PIPE.clkq, c: '#b9a58c', t: 'clk-to-Q' },
    ...parts,
    { w: PIPE.setup, c: '#b9a58c', t: 'setup' },
  ];
  let x = TX;
  const total = segs.reduce((s, p) => s + p.w, 0);
  return (
    <g>
      <text x={TX - 6} y={y + 13} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
        {label}
      </text>
      {segs.map((s, i) => {
        const w = s.w * TK;
        const el = <rect key={i} x={x} y={y} width={Math.max(w, 0)} height={18} fill={s.c} stroke="#fff" strokeWidth="1" />;
        x += w;
        return el;
      })}
      <rect x={TX} y={y} width={total * TK} height={18} fill="none" stroke={worst ? ui.bad : 'none'} strokeWidth="2.2" />
      <text x={TX + total * TK + 5} y={y + 13} fontSize="11" fontWeight="800" fill={worst ? ui.bad : ui.ink} className="fk-num">
        {ns(total)} ns
      </text>
      <title>{`${label}: ${logic}`}</title>
    </g>
  );
}

export default function PipelineBalance() {
  const svgRef = useRef(null);
  const [cut, setCut] = useState(null);
  const t = pipeTiming(cut);
  const parked = cut === null;
  const cx = parked ? PARK.x : X0 + cut * K;
  const cy = parked ? PARK.y : DY;
  const loopColor = t.inLoop ? ui.bad : ui.ink2;
  const multEnd = X0 + PIPE.mult * K;
  const addEnd = X0 + LOGIC * K;

  const onDrag = ({ x, y }) => {
    if (y > 104 || x < X0 - 12) setCut(null);
    else setCut(Math.max(0, Math.min(LOGIC, snap((x - X0) / K))));
  };
  const onStep = (d, big) => {
    const s = big ? 0.25 : 0.05;
    setCut((c) => {
      if (c === null) return d > 0 ? 0 : null;
      const n = snap(c + d * s);
      return n < 0 ? null : Math.min(LOGIC, n);
    });
  };

  // Stage pieces for the timing bars.
  const multColor = '#e9a06a';
  const addColor = '#8fa9dc';
  let rowsData;
  if (parked) {
    rowsData = [{ label: 'one stage', parts: [{ w: PIPE.mult, c: multColor }, { w: PIPE.add, c: addColor }] }];
  } else {
    const m1 = Math.min(cut, PIPE.mult);
    const a1 = Math.max(0, cut - PIPE.mult);
    rowsData = [
      { label: 'stage 1', parts: [{ w: m1, c: multColor }, { w: a1, c: addColor }] },
      { label: 'stage 2', parts: [{ w: PIPE.mult - m1, c: multColor }, { w: PIPE.add - a1, c: addColor }] },
    ];
  }
  const worstIdx = t.stages.indexOf(Math.max(...t.stages));
  const where = parked
    ? 'no pipeline register'
    : t.inLoop
      ? 'inside the accumulate loop'
      : Math.abs(cut - PIPE.mult) < 1e-9
        ? 'between the multiplier and the adder'
        : cut < 1e-9
          ? 'right after the input registers'
          : `${ns(cut)} ns into the multiplier`;

  return (
    <FigureFrame
      title="Where to put a pipeline register"
      kind="interactive"
      hint="Drag the orange register from its spare slot onto the datapath, and slide it along (or use the arrow keys)."
      caption="The slowest stage sets the clock period, so a register helps most where it balances the two stages. Anywhere in the multiplier is safe; inside the accumulate loop it changes what the circuit computes."
      illustrative="the delays (clock-to-Q 0.30 ns, setup 0.10 ns, multiplier 1.80 ns, adder 0.90 ns) are assumed, and a cut inside the multiplier assumes its delay can be split anywhere."
      description={`Register ${where}. ${t.stages.map((s, i) => `Stage ${i + 1}: ${ns(s)} ns`).join(', ')}. Clock period ${ns(t.period)} ns, ${Math.round(t.mhz)} MHz, ${t.speedup.toFixed(2)} times the single-stage speed.${t.inLoop ? ' The register is inside the accumulate loop, so the accumulator now keeps two separate sums.' : ''}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox="0 0 340 250" role="group" aria-label="Multiply-accumulate datapath with a movable pipeline register, and timing bars" style={{ maxWidth: 580, margin: '0 auto' }}>
        {/* input registers */}
        <rect x={10} y={DY - 22} width={26} height={44} rx="3" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
        <text x={23} y={DY + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
          a,b
        </text>
        <line x1={36} y1={DY} x2={X0} y2={DY} stroke={ui.ink} strokeWidth="2" />
        {/* multiplier and adder, widths proportional to delay */}
        <rect x={X0} y={DY - 16} width={PIPE.mult * K} height={32} rx="4" fill="#fbe0c8" stroke={ui.ink} strokeWidth="1.4" />
        <text x={(X0 + multEnd) / 2} y={DY + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
          multiply 1.80 ns
        </text>
        <rect x={multEnd} y={DY - 16} width={PIPE.add * K} height={32} rx="4" fill={t.inLoop ? '#fbd5d0' : '#dbe4f5'} stroke={t.inLoop ? ui.bad : ui.ink} strokeWidth="1.4" />
        <text x={(multEnd + addEnd) / 2} y={DY + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
          add 0.90
        </text>
        <line x1={addEnd} y1={DY} x2={addEnd + 6} y2={DY} stroke={ui.ink} strokeWidth="2" />
        {/* accumulator register and its feedback loop */}
        <rect x={addEnd + 6} y={DY - 22} width={24} height={44} rx="3" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
        <text x={addEnd + 18} y={DY + 4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
          acc
        </text>
        <path d={`M${addEnd + 30},${DY} H${336} V${DY - 40} H${(multEnd + addEnd) / 2} V${DY - 16}`} fill="none" stroke={loopColor} strokeWidth={t.inLoop ? 2.6 : 1.6} />
        <text x={268} y={DY - 45} textAnchor="middle" fontSize="10" fontWeight="700" fill={loopColor}>
          {t.inLoop ? '2 registers in the loop' : 'accumulate loop'}
        </text>
        {/* valid bit travels with the data */}
        <line x1={10} y1={DY + 36} x2={addEnd + 18} y2={DY + 36} stroke={ui.ink2} strokeWidth="1.3" strokeDasharray="4 3" />
        <text x={addEnd + 22} y={DY + 40} fontSize="10" fill={ui.ink2} style={{ fontFamily: MONO }}>
          valid
        </text>
        {!parked && <rect x={cx - 5} y={DY + 30} width={10} height={12} rx="2" fill={ui.accent} />}

        {/* the spare slot */}
        <rect x={PARK.x - 14} y={PARK.y - 18} width={28} height={36} rx="5" fill="none" stroke={ui.ink2} strokeDasharray="3 3" />
        <text x={PARK.x + 20} y={PARK.y + 4} fontSize="10" fill={ui.ink2}>
          {parked ? 'spare pipeline register: drag it onto the datapath' : 'drag here to remove'}
        </text>

        {/* the movable register */}
        {!parked && <rect x={cx - 4} y={DY - 24} width={8} height={48} rx="2" fill={t.inLoop ? ui.bad : ui.accent} />}
        <DragHandle svgRef={svgRef} x={cx} y={parked ? cy : DY - 30} axis="xy" label="Pipeline register position" valueText={where} onDrag={onDrag} onStep={onStep}>
          <rect x={-8} y={-10} width={16} height={20} rx="3" fill={t.inLoop ? ui.bad : ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>

        {/* timing bars */}
        <text x={8} y={160} fontSize="11" fontWeight="800" fill={ui.ink}>
          Time per stage
        </text>
        {rowsData.map((r, i) => (
          <StageBar key={i} y={168 + i * 26} label={r.label} logic={r.label} parts={r.parts} worst={rowsData.length > 1 && i === worstIdx} />
        ))}
        <line x1={TX + t.single * TK} y1={164} x2={TX + t.single * TK} y2={222} stroke={ui.ink2} strokeDasharray="2 3" />
        <text x={TX + t.single * TK} y={234} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>
          3.10 ns, no register
        </text>
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', padding: '4px 12px' }}>
        <div className="fk-readout">
          <span className="fk-readout__label">Clock period</span>
          <span className="fk-readout__value fk-num">{ns(t.period)} ns</span>
        </div>
        <div className="fk-readout">
          <span className="fk-readout__label">Clock rate</span>
          <span className="fk-readout__value fk-num">{Math.round(t.mhz)} MHz</span>
        </div>
        <div className={`fk-readout ${t.inLoop ? 'fk-readout--bad' : t.speedup > 1.001 ? 'fk-readout--good' : ''}`}>
          <span className="fk-readout__label">Speed-up</span>
          <span className="fk-readout__value fk-num">{t.inLoop ? 'wrong result' : `${t.speedup.toFixed(2)}×`}</span>
        </div>
        <div className="fk-readout">
          <span className="fk-readout__label">Latency</span>
          <span className="fk-readout__value fk-num">+{t.extraCycles} cycle</span>
        </div>
      </div>
      <div className={`fk-panel ${t.inLoop ? 'fk-panel--bad' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{parked ? 'No pipeline register' : `Register ${where}`}</p>
        <p>
          {parked
            ? 'One stage: clock-to-Q + multiply + add + setup = 3.10 ns.'
            : t.inLoop
              ? 'The new sum now arrives a cycle late, so the accumulator alternates between two separate sums (odd and even terms). The function changed. To speed up the add, keep two partial sums and add them at the end.'
              : cut < 1e-9
                ? 'Nothing is split: stage 2 still holds the multiplier and the adder, so the period stays 3.10 ns.'
                : Math.abs(cut - PIPE.mult) < 1e-9
                  ? 'The multiplier stage now sets the period. Cost: one cycle of latency, 16 flip-flops for the product, and one for the valid bit.'
                  : 'Inside the multiplier the stages balance better, but the half-finished partial products are wider than the product, so the cut needs more flip-flops.'}
        </p>
      </div>
    </FigureFrame>
  );
}
