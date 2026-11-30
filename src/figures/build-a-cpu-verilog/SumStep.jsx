import { useMemo } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { PROGRAM, run, explain, hex, ALU_NAMES } from './cpuModel.js';
import { MONO, useWidth, pressable } from './cpuStyle.js';
import { Leds } from './Leds.jsx';

// Step the sum program cycle by cycle on a model of the chapter's Verilog: the instruction at the PC is
// highlighted, the registers, RAM word 0 and the LEDs show their values during the cycle, and the
// panel says what the control unit sets and what changes at the clock edge.

const CYCLES = 37; // the final jal is first reached in cycle 37
const REGS = [
  { k: 'x1', name: 'x1', role: 'sum' },
  { k: 'x2', name: 'x2', role: 'i' },
  { k: 'x3', name: 'x3', role: 'limit' },
  { k: 'x4', name: 'x4', role: 'LED address' },
];
const RESULT = ['ALU', 'memory', 'PC + 4'];
const PC_SRC = { plus4: 'PC + 4', target: 'PC + imm', jalr: 'rs1 + imm' };
const SHORT_NOTES = ['sum = 0', 'i = 1', 'limit = 11', 'sum += i', 'i += 1', 'loop', 'RAM[0] = sum', 'x4 = LEDs', 'LEDs = sum', 'stop'];

export default function SumStep() {
  const [wrapRef, width] = useWidth(760);
  const narrow = width < 600;
  const trace = useMemo(() => run({ cycles: CYCLES }), []);
  const stepper = useStepper(CYCLES, { intervalMs: 900 });
  const r = trace[stepper.step];
  const c = r.ctrl;

  // where each register's value is written at the edge ending this cycle
  const wrote = Object.fromEntries(r.writes.map((w) => [w.what, w.value]));
  const runTo = (addr) => {
    const s = stepper.step;
    const next = trace.findIndex((t, i) => i > s && t.pc === addr);
    const first = trace.findIndex((t) => t.pc === addr);
    stepper.pause();
    stepper.setStep(next >= 0 ? next : first);
  };

  const W = narrow ? 360 : 760;
  const fs = narrow ? 12.5 : 12.5;
  const rowH = narrow ? 24 : 25;
  const listX = narrow ? 6 : 10;
  const listW = narrow ? 348 : 392;
  const listY = 30;
  const listH = PROGRAM.length * rowH;
  // right-hand (or lower) state panel
  const sx = narrow ? 6 : 420;
  const sy = narrow ? listY + listH + 22 : listY;
  const sw = narrow ? 348 : 330;
  const regW = (sw - 10) / 2;
  const regH = narrow ? 44 : 48;
  const pcY = sy;
  const regY = sy + 58;
  const memY = regY + 2 * (regH + 8) + 4;
  const ctrlY = narrow ? memY + 76 : listY + listH + 16;
  const ctrlX = narrow ? 6 : 10;
  const ctrlW = narrow ? 348 : 740;

  const chip = (x, y, label, value, on, key) => {
    const w = (label.length + String(value).length + 1) * (fs - 2) * 0.62 + 14;
    return (
      <g key={key}>
        <rect x={x} y={y} width={w} height={22} rx="11" fill={on ? '#fde3cc' : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth="1.3" />
        <text x={x + 7} y={y + 15} fontSize={fs - 2} fontFamily={MONO} fill={ui.ink}>
          {label}
          <tspan fontWeight="800" fill={on ? '#a8410f' : ui.ink2}>{` ${value}`}</tspan>
        </text>
      </g>
    );
  };
  const chips = [
    ['reg_write', c.regWrite, c.regWrite === 1],
    ['b_sel', c.bSel ? 'imm' : 'rs2', c.bSel === 1],
    ['alu_op', ALU_NAMES[c.aluOp], c.aluOp !== 0],
    ['mem_write', c.memWrite, c.memWrite === 1],
    ['result_sel', RESULT[c.resultSel], c.resultSel !== 0],
    ['branch & take', r.taken, r.taken === 1],
    ['next PC', PC_SRC[r.pcSrc], r.pcSrc !== 'plus4'],
  ];
  let cx = ctrlX + 8;
  let cy = ctrlY + 24;
  const chipEls = chips.map(([l, v, on], i) => {
    const w = (l.length + String(v).length + 1) * (fs - 2) * 0.62 + 14;
    if (cx + w > ctrlX + ctrlW - 4) {
      cx = ctrlX + 8;
      cy += 28;
    }
    const el = chip(cx, cy, l, v, on, i);
    cx += w + 6;
    return el;
  });
  const H = cy + 30;

  const edgeText = [
    ...r.writes.map((w) => `${w.what} ← ${w.what === 'leds' ? `0x${hex(w.value)}` : w.what === 'x4' ? `0x${hex(w.value, 8)}` : w.value}`),
    `PC ← 0x${hex(r.pcNext)}`,
  ].join(',  ');
  const caption = `Cycle ${r.cycle}, PC = 0x${hex(r.pc)}: ${r.asm}. ${explain(r)} At the rising edge: ${edgeText}.`;

  return (
    <FigureFrame
      title="The sum program, one clock tick at a time"
      kind="interactive"
      hint="Click the clock (or Next) to tick one cycle, or click a program line to run until it executes next."
      caption="One instruction per cycle: between edges the control signals steer the datapath, and at each rising edge one register (or the RAM, or the LEDs) and the PC change. A taken branch is only a different next PC."
      description={`${caption} Registers during this cycle: x1 = ${r.during.x1}, x2 = ${r.during.x2}, x3 = ${r.during.x3}, x4 = 0x${hex(r.during.x4, 8)}; RAM word 0 = ${r.during.ram0}; LEDs = 0x${hex(r.during.leds)}. Control: ${chips.map(([l, v]) => `${l} ${v}`).join(', ')}.`}
      controls={<StepControls stepper={stepper} count={CYCLES} caption={caption} />}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Sum program running on the CPU">
          {/* program listing */}
          <text x={listX} y={listY - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Program (instruction ROM)
          </text>
          {PROGRAM.map((p, i) => {
            const y = listY + i * rowH;
            const cur = p.addr === r.pc;
            return (
              <g key={p.addr} {...pressable(() => runTo(p.addr))} aria-label={`Run to ${p.asm} at 0x${hex(p.addr)}`}>
                <rect x={listX} y={y} width={listW} height={rowH - 2} rx="4" fill={cur ? '#fde3cc' : i % 2 ? '#fbf3e3' : '#fffaf0'} stroke={cur ? ui.accent : 'none'} strokeWidth="2" />
                {cur && (
                  <text x={listX + 4} y={y + rowH / 2 + 3} fontSize={fs - 2} fontWeight="800" fill={ui.accent} fontFamily={MONO}>
                    PC▸
                  </text>
                )}
                <text x={listX + (narrow ? 30 : 34)} y={y + rowH / 2 + 3} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink2}>
                  {hex(p.addr)}
                </text>
                {!narrow && (
                  <text x={listX + 60} y={y + rowH / 2 + 3} fontSize={fs - 2.5} fontFamily={MONO} fill={ui.ink2}>
                    {hex(p.word, 8)}
                  </text>
                )}
                <text x={listX + (narrow ? 54 : 132)} y={y + rowH / 2 + 3} fontSize={fs - 0.5} fontFamily={MONO} fontWeight={cur ? 800 : 500} fill={ui.ink}>
                  {p.label ? `${p.label}: ` : ''}
                  {p.asm}
                </text>
                <text x={listX + listW - 6} y={y + rowH / 2 + 3} fontSize={fs - 2.5} textAnchor="end" fill={ui.ink2}>
                  {narrow ? SHORT_NOTES[i] : p.note}
                </text>
              </g>
            );
          })}

          {/* PC and the clock */}
          <g>
            <rect x={sx} y={pcY} width={narrow ? 200 : 210} height={46} rx="8" fill="#fffaf0" stroke={ui.ink2} />
            <text x={sx + 10} y={pcY + 19} fontSize={fs - 1} fill={ui.ink2}>
              PC (program counter)
            </text>
            <text x={sx + 10} y={pcY + 38} fontSize={fs + 3} fontWeight="800" fontFamily={MONO} fill={ui.ink}>
              0x{hex(r.pc)}
              <tspan fontSize={fs} fill={ui.accent}>{`  → 0x${hex(r.pcNext)}`}</tspan>
            </text>
          </g>
          <g
            {...pressable(() => {
              stepper.pause();
              stepper.next();
            })}
            aria-label="Clock: tick one cycle"
          >
            <rect x={sx + sw - (narrow ? 136 : 110)} y={pcY} width={narrow ? 136 : 110} height={46} rx="8" fill={ui.accent} opacity={stepper.step >= CYCLES - 1 ? 0.4 : 1} />
            <path d={`M${sx + sw - (narrow ? 124 : 98)},${pcY + 32} h10 v-18 h12 v18 h12 v-18 h10`} fill="none" stroke="#fff" strokeWidth="2.2" />
            <path d={`M${sx + sw - (narrow ? 102 : 76)},${pcY + 22} l-4,6 h8 z`} fill="#fff" />
            <text x={sx + sw - (narrow ? 50 : 24)} y={pcY + 29} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">
              tick
            </text>
          </g>

          {/* registers */}
          {REGS.map((g, i) => {
            const x = sx + (i % 2) * (regW + 10);
            const y = regY + Math.floor(i / 2) * (regH + 8);
            const v = r.during[g.k];
            const nv = wrote[g.k];
            const show = (n) => (g.k === 'x4' ? `0x${hex(n, 8)}` : String(n));
            return (
              <g key={g.k}>
                <rect x={x} y={y} width={regW} height={regH} rx="8" fill={nv !== undefined ? '#fde3cc' : '#fffaf0'} stroke={nv !== undefined ? ui.accent : ui.ink2} strokeWidth={nv !== undefined ? 2 : 1} />
                <text x={x + 8} y={y + 17} fontSize={fs - 1} fill={ui.ink2}>
                  <tspan fontFamily={MONO} fontWeight="800" fill={ui.ink}>{g.name}</tspan> {g.role}
                </text>
                <text x={x + 8} y={y + regH - 10} fontSize={g.k === 'x4' ? fs - 1 : fs + 3} fontWeight="800" fontFamily={MONO} fill={ui.ink}>
                  {show(v)}
                  {nv !== undefined && <tspan fill={ui.accent} fontSize={fs - 0.5}>{` → ${show(nv)}`}</tspan>}
                </text>
              </g>
            );
          })}

          {/* RAM word 0 and the LEDs */}
          <g>
            <rect x={sx} y={memY} width={regW} height={narrow ? 60 : 62} rx="8" fill={wrote['RAM word 0'] !== undefined ? '#fde3cc' : '#fffaf0'} stroke={wrote['RAM word 0'] !== undefined ? ui.accent : ui.ink2} />
            <text x={sx + 8} y={memY + 18} fontSize={fs - 1} fill={ui.ink2}>
              RAM word 0
            </text>
            <text x={sx + 8} y={memY + 44} fontSize={fs + 3} fontWeight="800" fontFamily={MONO} fill={ui.ink}>
              {r.during.ram0}
              {wrote['RAM word 0'] !== undefined && <tspan fill={ui.accent} fontSize={fs - 0.5}>{` → ${wrote['RAM word 0']}`}</tspan>}
            </text>
            <rect x={sx + regW + 10} y={memY} width={regW} height={narrow ? 60 : 62} rx="8" fill={wrote.leds !== undefined ? '#fde3cc' : '#fffaf0'} stroke={wrote.leds !== undefined ? ui.accent : ui.ink2} />
            <text x={sx + regW + 18} y={memY + 18} fontSize={fs - 1} fill={ui.ink2}>
              LEDs <tspan fontFamily={MONO}>0x{hex(wrote.leds ?? r.during.leds)}</tspan>
              {wrote.leds !== undefined ? ' (at the edge)' : ''}
            </text>
            <Leds x={sx + regW + 10 + (regW - 7 * (narrow ? 17 : 18)) / 2} y={memY + 36} value={wrote.leds ?? r.during.leds} r={narrow ? 6 : 6.5} gap={narrow ? 17 : 18} label={false} />
          </g>

          {/* control signals */}
          <text x={ctrlX} y={ctrlY + 14} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Control unit, this cycle
            <tspan fontWeight="400" fill={ui.ink2} fontSize={fs - 1.5}>{'   (orange = not the default)'}</tspan>
          </text>
          {chipEls}
        </svg>
      </div>
    </FigureFrame>
  );
}
