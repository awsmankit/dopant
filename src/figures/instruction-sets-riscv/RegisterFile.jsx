import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { REG_PROGRAM, makeState, run, regInfo, hex32, REG_GROUPS } from './riscvModel.js';
import { buttonProps, useWidth, dec, minus, MONO } from './figUtil.js';
import { Legend } from './parts.jsx';

// The 32 registers x0..x31 with their calling-convention names, and a five-instruction program the
// learner steps through. Each step writes one register; the write aimed at x0 is dropped.

const GROUP_STYLE = {
  zero: { fill: '#e4ddd3', stroke: '#6a4a33' },
  link: { fill: '#f9d9c0', stroke: '#d9621f' },
  arg: { fill: '#d6e0f3', stroke: '#2457b5' },
  saved: { fill: '#d3e7d9', stroke: '#2a6b43' },
  temp: { fill: '#f3e6b3', stroke: '#b38600' },
  special: { fill: '#ecd5e4', stroke: '#8e1f6b' },
};

export default function RegisterFile() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const trace = useMemo(() => run(REG_PROGRAM.map((p) => p.word), makeState()), []);
  const count = REG_PROGRAM.length + 1;
  const stepper = useStepper(count, { intervalMs: 1400 });
  const k = stepper.step; // instructions done
  const regs = k === 0 ? makeState().regs : trace[k - 1].state.regs;
  const last = k === 0 ? null : trace[k - 1];
  const [sel, setSel] = useState(10);
  const info = regInfo(sel);

  const cols = narrow ? 4 : 8;
  const cw = narrow ? 98 : 92;
  const ch = narrow ? 54 : 58;
  const W = narrow ? 400 : 760;
  const gx = (W - cols * cw) / 2;
  const lineH = 24;
  const listTop = 14;
  const gy = listTop + REG_PROGRAM.length * lineH + 18;
  const H = gy + (32 / cols) * ch + 8;
  const fs = narrow ? 13.5 : 13;

  const caption = k === 0
    ? 'Every register starts at 0 here. Press Next to run the first instruction.'
    : `${REG_PROGRAM[k - 1].asm}: ${REG_PROGRAM[k - 1].note}`;

  return (
    <FigureFrame
      title="Thirty-two registers, and x0 is always zero"
      kind="interactive"
      hint="Press Next to run each instruction and watch which register changes. Click any register to see its job."
      caption="A RISC-V program sees 32 registers. x1 to x31 are all alike to the hardware; the names (a0, sp, t0 …) are a software agreement about who uses which. x0 is wired to zero, so writing it does nothing."
      description={`A grid of 32 registers, x0 to x31, each with its software name. ${k} of ${REG_PROGRAM.length} instructions run. a0 = ${dec(regs[10])}, a1 = ${dec(regs[11])}, t0 = ${dec(regs[5])}, t1 = ${dec(regs[6])}, x0 = 0. Selected: x${sel} (${info.name}): ${info.role}`}
      controls={<StepControls stepper={stepper} count={count} caption={caption} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A short program above the 32 registers">
        {REG_PROGRAM.map((p, i) => {
          const done = i < k;
          const cur = i === k - 1;
          const y = listTop + i * lineH;
          return (
            <g key={p.asm} {...buttonProps(() => stepper.setStep(i + 1), `Run up to: ${p.asm}`, cur)}>
              <rect x={gx} y={y} width={cols * cw} height={lineH - 3} rx="4" fill={cur ? '#fde3cf' : 'transparent'} stroke="none" />
              <text x={gx + 8} y={y + 16} fontSize={fs} fill={cur ? ui.accent : ui.ink2} fontWeight="700">{cur ? '▶' : done ? '✓' : ''}</text>
              <text x={gx + 28} y={y + 16} fontSize={fs} fontFamily={MONO} fill={done ? ui.ink : ui.ink2} fontWeight={cur ? 800 : 500}>{minus(p.asm)}</text>
              {!narrow && <text x={gx + 240} y={y + 16} fontSize="12" fontFamily={MONO} fill={ui.ink2}>{hex32(p.word)}</text>}
            </g>
          );
        })}
        {Array.from({ length: 32 }, (_, r) => {
          const col = r % cols;
          const row = Math.floor(r / cols);
          const x = gx + col * cw;
          const y = gy + row * ch;
          const g = regInfo(r);
          const st = GROUP_STYLE[g.group];
          const changed = last?.wrote?.reg === r;
          const aimed = last?.dropped && r === 0;
          const on = sel === r;
          return (
            <g key={r} {...buttonProps(() => setSel(r), `x${r}, ${g.name}, value ${dec(regs[r])}`, on)}>
              <rect
                x={x + 3} y={y + 3} width={cw - 6} height={ch - 6} rx="6"
                fill={changed ? '#ffd2b0' : st.fill}
                stroke={aimed ? ui.bad : changed || on ? ui.accent : st.stroke}
                strokeWidth={changed || on || aimed ? 3 : 1.3}
                style={{ transition: 'fill 300ms' }}
              />
              <text x={x + 10} y={y + 20} fontSize="11.5" fill={ui.ink2} fontFamily={MONO}>x{r}</text>
              <text x={x + cw - 10} y={y + 20} fontSize="13" fontWeight="800" fill={st.stroke} textAnchor="end">{g.name}</text>
              <text x={x + cw / 2} y={y + ch - 13} fontSize="15" fontWeight="700" fill={ui.ink} textAnchor="middle" fontFamily={MONO}>{dec(regs[r])}</text>
              {aimed && <text x={x + cw / 2} y={y - 2} fontSize="11.5" fontWeight="800" fill={ui.bad} textAnchor="middle">write dropped</text>}
            </g>
          );
        })}
      </svg>
      <Legend items={Object.entries(GROUP_STYLE).map(([k2, s]) => ({ label: k2 === 'link' ? 'Return address, stack pointer' : REG_GROUPS[k2].label, ...s }))} />
      <div className="fk-panel" aria-live="polite" style={{ '--c': GROUP_STYLE[info.group].stroke }}>
        <p className="fk-panel__title">x{sel} = {info.name}: {dec(regs[sel])} ({hex32(regs[sel])})</p>
        <p>{info.role}</p>
        <p className="fk-panel__meta">Kept safe across a function call? {info.saved}.</p>
      </div>
    </FigureFrame>
  );
}
