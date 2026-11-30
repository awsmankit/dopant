import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { Arrows, DpStyle, ScrollOnPhone, WireLabel } from './dpParts.jsx';
import { COMB_FILL, CTRL, HOT, IDLE, STATE_FILL, act } from './dpTheme.js';
import { ALU_NAME, PROGRAM, activity, hex32, hexShort, trace, u32 } from './datapathModel.js';

// Aha: every instruction runs on the same wires. Picking add, lw, sw or beq only changes which
// wires carry a value that matters, where the three multiplexers point, and what is written at the edge.

const W = 880;
const H = 530;
const fmt = (v) => (v === null || v === undefined ? '—' : u32(v) < 1024 ? String(u32(v)) : hexShort(v));
const addr = (v) => (v === null || v === undefined ? '—' : hexShort(v));

function Wire({ d, hot, arrow = true, prefix = 'dp' }) {
  return <path d={d} fill="none" stroke={hot ? HOT : IDLE} strokeWidth={hot ? 3.2 : 1.6} markerEnd={arrow ? `url(#${prefix}-${hot ? 'hot' : 'idle'})` : undefined} strokeLinejoin="round" />;
}
const Dot = ({ x, y, hot }) => <circle cx={x} cy={y} r="3.6" fill={hot ? HOT : IDLE} />;

function Block({ x, y, w, h, title, state = false, hot = true, children }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill={state ? STATE_FILL : COMB_FILL} stroke={hot ? ui.ink : IDLE} strokeWidth="1.8" />
      <text x={x + w / 2} y={y + 15} textAnchor="middle" fontSize="11" fontWeight="800" fill={hot ? ui.ink : ui.ink2}>{title}</text>
      {state && <path d={`M${x + w / 2 - 7},${y + h} l7,-8 l7,8`} fill="none" stroke={ui.ink} strokeWidth="1.3" />}
      {children}
    </g>
  );
}

function MuxShape({ x, y, h, n, sel, name, hotLabel }) {
  const step = h / (n + 1);
  return (
    <g>
      <path d={`M${x},${y} L${x + 22},${y + 10} L${x + 22},${y + h - 10} L${x},${y + h} Z`} fill={COMB_FILL} stroke={ui.ink} strokeWidth="1.6" />
      {Array.from({ length: n }, (_, i) => (
        <text key={i} x={x + 6} y={y + step * (i + 1) + 3.5} fontSize="10" fontWeight={i === sel ? 800 : 400} fill={i === sel ? HOT : ui.ink2}>{i}</text>
      ))}
      <text x={x + 11} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>{name}{hotLabel !== undefined ? ` = ${hotLabel}` : ''}</text>
    </g>
  );
}

export default function SingleCycleDatapath() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 700;
  const [idx, setIdx] = useState(0);
  const [x10, setX10] = useState(0);
  const rows = trace(x10);
  const t = rows[idx];
  const A = activity(t);
  const on = (k) => A.on.has(k);
  const { c, d } = t;
  const name = PROGRAM[idx].asm;
  const memWord = (addr) => fmt(t.before.mem[addr] ?? 0);

  const steps = [
    `Fetch: the PC (${hexShort(t.pc)}) reads ${hex32(d.word)} from the instruction memory.`,
    c.b_sel
      ? `Read and compute: the register file outputs x${d.rs1} = ${fmt(t.rs1v)}${c.b_sel === 'rs2' || c.mem_write ? ` and x${d.rs2} = ${fmt(t.rs2v)}` : ''}; the ALU does ${ALU_NAME[c.alu_op]} on ${fmt(t.aluA)} and ${fmt(t.aluB)}${c.b_sel === 'imm' ? ` (the immediate ${t.imm})` : ''}, giving ${fmt(t.alu.result)}.`
      : '',
    d.group === 'LOAD' ? `Memory: the data memory reads address ${fmt(t.memAddr)} and returns ${fmt(t.memData)}.` : '',
    d.group === 'STORE' ? `Memory: at the clock edge the data memory writes ${fmt(t.storeData)} at address ${fmt(t.memAddr)}. No register changes.` : '',
    d.group === 'BRANCH' ? `Branch: zero = ${t.alu.zero}, so the branch is ${t.taken ? 'taken' : 'not taken'}. The separate adder computed PC + ${t.imm} = ${addr(t.pcImm)}.` : '',
    c.reg_write ? `Write back: at the clock edge x${d.rd} ← ${fmt(t.result)}.` : '',
    `Next PC: ${A.nextSel ? 'PC + imm' : 'PC + 4'} = ${addr(t.nextPc)}.`,
  ].filter(Boolean);

  // geometry (see the plan in the comments)
  const J1 = 142;
  const BUS = 285;
  const ctlItems = [
    ['reg_write', c.reg_write],
    ['b_sel', c.b_sel ?? '—'],
    ['imm_sel', c.imm_sel ?? '—'],
    ['alu_op', c.alu_op === null ? '—' : ALU_NAME[c.alu_op]],
    ['mem_write', c.mem_write],
    ['result_sel', c.result_sel ?? '—'],
    ['branch', c.branch],
  ];

  return (
    <FigureFrame
      title="One datapath, four instructions"
      kind="interactive"
      hint="Click an instruction in the program at the top left. Orange wires carry values the instruction uses; pale ones are wired but ignored. For beq, click x10 to see the branch not taken."
      caption="All of this settles within one clock period; only the PC, the register file and the data memory change, at the clock edge. The three multiplexers (b_sel, result_sel and the next-PC mux) are what make one set of wires do every instruction."
      illustrative="control signals are written beside the parts they steer instead of being drawn as wires from the control unit. The a_sel multiplexer (used by lui and auipc) and the jalr path are left out; the control table lists them. Starting state: x1 = 5, x2 = 0x2000, x4 = 9, and memory holds 42 at 0x2008."
      description={`${name} at PC ${hexShort(t.pc)}. ${steps.join(' ')}`}
      controls={
        <>
          <Readout label="Instruction" value={name} />
          <Readout label="ALU result" value={t.alu ? fmt(t.alu.result) : '—'} />
          <Readout label="Written at the edge" value={c.reg_write ? `x${d.rd} ← ${fmt(t.result)}` : c.mem_write ? `mem[${fmt(t.memAddr)}] ← ${fmt(t.storeData)}` : 'nothing'} />
          <Readout label="Next PC" value={addr(t.nextPc)} />
        </>
      }
    >
      <div ref={wrapRef}>
        <ScrollOnPhone narrow={narrow} min={720}>
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Single-cycle RISC-V datapath running ${name}`}>
            <DpStyle />
            <Arrows prefix="dp" />
            <g transform="translate(14 0)">
              {/* program picker */}
              <text x={16} y={22} fontSize="11.5" fontWeight="800" fill={ui.ink}>program: click an instruction</text>
              <g role="radiogroup" aria-label="Instruction to run">
                {PROGRAM.map((p, i) => {
                  const sel = i === idx;
                  return (
                    <g key={p.pc} className="dp-click" role="radio" aria-checked={sel} tabIndex={0} aria-label={`${hexShort(p.pc)}: ${p.asm}`} {...act(() => setIdx(i))}>
                      <rect x={16} y={30 + i * 26} width={236} height={23} rx="6" fill={sel ? HOT : '#fffaf0'} stroke={sel ? HOT : '#dfc59a'} />
                      <rect className="dp-hover" x={16} y={30 + i * 26} width={236} height={23} rx="6" fill={ui.ink} opacity="0" />
                      <rect className="dp-focus" x={13} y={27 + i * 26} width={242} height={29} rx="8" fill="none" stroke={ui.ink} strokeWidth="2" />
                      <text x={24} y={46 + i * 26} fontSize="11" fontWeight="700" fill={sel ? '#fff' : ui.ink2} className="fk-num">{hexShort(p.pc)}</text>
                      <text x={72} y={46 + i * 26} fontSize="12" fontWeight="800" fill={sel ? '#fff' : ui.ink}>{p.asm}</text>
                    </g>
                  );
                })}
              </g>
              <g className="dp-click" role="button" tabIndex={0} aria-label={`x10 holds ${x10}; click to set it to ${x10 ? 0 : 3}`} {...act(() => setX10((v) => (v ? 0 : 3)))}>
                <rect x={16} y={138} width={236} height={22} rx="11" fill="#fff" stroke={ui.ink2} />
                <rect className="dp-hover" x={16} y={138} width={236} height={22} rx="11" fill={ui.ink} opacity="0" />
                <rect className="dp-focus" x={13} y={135} width={242} height={28} rx="14" fill="none" stroke={ui.ink} strokeWidth="2" />
                <text x={134} y={153} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink}>x10 = {x10} (click to set {x10 ? 0 : 3})</text>
              </g>

              {/* control unit */}
              <Block x={300} y={12} w={220} h={140} title="control unit (a lookup table)">
                <text x={410} y={44} textAnchor="middle" fontSize="10" fill={ui.ink2}>reads opcode, funct3, bit 30</text>
                {ctlItems.map(([k, v], i) => (
                  <text key={k} x={i < 4 ? 310 : 408} y={68 + (i % 4) * 21} fontSize="10.5" fontWeight="700" fill={CTRL} className="fk-num">{k} = {String(v)}</text>
                ))}
              </Block>
              <Wire d={`M${BUS},${120} H298`} hot />

              {/* next-PC mux and PC */}
              <MuxShape x={16} y={245} h={80} n={2} sel={A.nextSel} name="" />
              <text x={27} y={338} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink2}>next PC</text>
              <Wire d={`M38,285 H66`} hot />
              <WireLabel x={27} y={354} text={addr(t.nextPc)} />
              <Block x={68} y={255} w={60} h={60} title="PC" state>
                <text x={98} y={292} textAnchor="middle" fontSize="12" fontWeight="800" fill={HOT} className="fk-num">{hexShort(t.pc)}</text>
              </Block>
              <Wire d={`M128,285 H158`} hot />
              <Dot x={J1} y={285} hot />

              {/* instruction memory */}
              <Block x={160} y={235} w={100} h={100} title="instruction">
                <text x={210} y={262} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>memory</text>
                <text x={210} y={292} textAnchor="middle" fontSize="11" fontWeight="800" fill={HOT} className="fk-num">{hex32(d.word)}</text>
                <text x={210} y={312} textAnchor="middle" fontSize="10" fill={ui.ink2}>read, no clock</text>
              </Block>
              <Wire d={`M260,285 H${BUS}`} hot arrow={false} />
              <line x1={BUS} x2={BUS} y1={120} y2={410} stroke={HOT} strokeWidth="4" />
              <Dot x={BUS} y={285} hot />

              {/* field taps */}
              <Wire d={`M${BUS},245 H330`} hot={on('rs1')} />
              <Wire d={`M${BUS},275 H330`} hot={on('rs2')} />
              <Wire d={`M${BUS},305 H330`} hot={on('rd')} />
              <Wire d={`M${BUS},410 H330`} hot={on('imm')} />
              <text x={289} y={241} fontSize="10" fill={on('rs1') ? ui.ink : ui.ink2} className="fk-num">[19:15]</text>
              <text x={289} y={271} fontSize="10" fill={on('rs2') ? ui.ink : ui.ink2} className="fk-num">[24:20]</text>
              <text x={289} y={301} fontSize="10" fill={on('rd') ? ui.ink : ui.ink2} className="fk-num">[11:7]</text>
              <text x={289} y={406} fontSize="10" fill={on('imm') ? ui.ink : ui.ink2} className="fk-num">[31:7]</text>

              {/* register file */}
              <Block x={332} y={225} w={118} h={130} title="register file" state>
                <text x={391} y={258} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>reg_write = {c.reg_write}</text>
                <text x={336} y={249} fontSize="10" fill={on('rs1') ? ui.ink : ui.ink2} className="fk-num">A1 x{d.rs1}</text>
                <text x={336} y={279} fontSize="10" fill={on('rs2') ? ui.ink : ui.ink2} className="fk-num">A2 x{d.rs2}</text>
                <text x={336} y={309} fontSize="10" fill={on('rd') ? ui.ink : ui.ink2} className="fk-num">A3 x{d.rd}</text>
                <text x={336} y={342} fontSize="10" fill={ui.ink2}>WD</text>
                <text x={446} y={251} textAnchor="end" fontSize="10" fill={ui.ink2}>RD1</text>
                <text x={446} y={321} textAnchor="end" fontSize="10" fill={ui.ink2}>RD2</text>
                {c.reg_write ? (
                  <text x={398} y={292} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={HOT} className="fk-num">x{d.rd} ← {fmt(t.result)}</text>
                ) : (
                  <text x={398} y={292} textAnchor="middle" fontSize="10" fill={ui.ink2}>no write</text>
                )}
                <text x={398} y={306} textAnchor="middle" fontSize="10" fill={ui.ink2}>{c.reg_write ? 'at the edge' : ''}</text>
              </Block>

              {/* RD1 to ALU A */}
              <Wire d={`M450,247 H538`} hot={on('rd1')} />
              <WireLabel x={494} y={241} text={fmt(t.rs1v)} hot={on('rd1')} />
              {/* RD2 to the b_sel mux and to the data memory */}
              <Wire d={`M450,317 H486`} hot={on('bsel0')} />
              <Dot x={468} y={317} hot={on('rd2')} />
              <WireLabel x={466} y={311} text={fmt(t.rs2v)} hot={on('rd2')} anchor="end" />
              <Wire d={`M468,317 V380 H650 V330 H668`} hot={on('memWD')} />

              {/* immediate generator */}
              <Block x={332} y={390} w={118} h={44} title="immediate gen.">
                <text x={391} y={426} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>imm_sel = {c.imm_sel ?? '—'}</text>
              </Block>
              <Wire d={`M450,412 H476 V344 H486`} hot={on('bsel1')} />
              <Wire d={`M476,412 H568`} hot={on('pcImm') && on('imm')} />
              <Dot x={476} y={412} hot={on('imm')} />
              {t.imm !== null && <WireLabel x={516} y={406} text={`imm ${t.imm}`} hot={on('imm')} />}

              {/* b_sel mux and ALU */}
              <MuxShape x={488} y={290} h={80} n={2} sel={A.bSel} name="b_sel" />
              <Wire d={`M510,330 H538`} hot={on('aluB')} />
              <WireLabel x={524} y={348} text={fmt(t.aluB)} hot={on('aluB')} />
              <path d="M540,225 L610,250 L610,320 L540,345 L540,300 L552,285 L540,270 Z" fill={COMB_FILL} stroke={ui.ink} strokeWidth="2" />
              <text x={584} y={282} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>ALU</text>
              <text x={584} y={298} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>{c.alu_op === null ? '' : ALU_NAME[c.alu_op]}</text>
              <Wire d={`M610,285 H668`} hot={on('memAddr')} />
              <Dot x={628} y={285} hot />
              <WireLabel x={640} y={279} text={fmt(t.alu?.result)} />

              {/* zero flag and branch logic */}
              <Wire d={`M575,237 V202`} hot={on('zero')} />
              <WireLabel x={580} y={220} anchor="start" text={`zero ${t.alu.zero}`} hot={on('zero')} size={10} />
              <rect x={540} y={168} width={100} height={32} rx="6" fill={COMB_FILL} stroke={on('zero') ? ui.ink : IDLE} strokeWidth="1.6" />
              <text x={590} y={182} textAnchor="middle" fontSize="10" fontWeight="800" fill={ui.ink}>branch logic</text>
              <text x={590} y={195} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>branch = {c.branch} {c.branch ? (t.taken ? '→ take' : '→ not taken') : ''}</text>
              <path d={`M540,184 H27 V250`} fill="none" stroke={CTRL} strokeWidth={A.nextSel ? 2.4 : 1.3} strokeDasharray="5 3" markerEnd="url(#dp-ctrl)" />

              {/* data memory */}
              <Block x={670} y={245} w={100} h={110} title="data memory" state hot={on('memAddr')}>
                <text x={720} y={276} textAnchor="middle" fontSize="10" fontWeight="700" fill={CTRL}>mem_write = {c.mem_write}</text>
                <text x={674} y={289} fontSize="10" fill={ui.ink2}>A</text>
                <text x={674} y={334} fontSize="10" fill={ui.ink2}>WD</text>
                <text x={766} y={304} textAnchor="end" fontSize="10" fill={ui.ink2}>RD</text>
                {d.group === 'LOAD' && <text x={720} y={318} textAnchor="middle" fontSize="10" fontWeight="800" fill={HOT} className="fk-num">[{fmt(t.memAddr)}] = {memWord(t.memAddr)}</text>}
                {d.group === 'STORE' && <text x={720} y={318} textAnchor="middle" fontSize="10" fontWeight="800" fill={HOT} className="fk-num">[{fmt(t.memAddr)}] ← {fmt(t.storeData)}</text>}
              </Block>
              {on('memWD') && <WireLabel x={640} y={374} text={`store ${fmt(t.storeData)}`} />}
              <Wire d={`M770,300 H782 V315 H798`} hot={on('memRD')} />
              {/* ALU result bypassing the memory */}
              <Wire d={`M628,285 V214 H790 V285 H798`} hot={on('res0')} />

              {/* result mux */}
              <MuxShape x={800} y={255} h={120} n={3} sel={A.resultSel} name="result_sel" />
              <Wire d={`M822,315 H846 V492 H310 V338 H330`} hot={on('wb')} />
              {on('wb') && <WireLabel x={600} y={487} text={`write back: x${d.rd} ← ${fmt(t.result)}`} />}

              {/* PC + 4 */}
              <Wire d={`M${J1},285 V415 H158`} hot />
              <Block x={160} y={395} w={70} h={40} title="+ 4">
                <text x={195} y={428} textAnchor="middle" fontSize="10" fill={ui.ink2}>adder</text>
              </Block>
              <Wire d={`M195,435 V470`} hot arrow={false} />
              <Dot x={195} y={470} hot />
              <Wire d={`M195,470 H-6 V272 H14`} hot={on('next0')} />
              <Wire d={`M195,470 H794 V345 H798`} hot={on('res2')} />
              <WireLabel x={100} y={465} text={`PC + 4 = ${addr(t.pc4)}`} hot={on('next0')} />

              {/* PC + imm */}
              <Wire d={`M${J1},415 V452 H556 V430 H568`} hot={on('pcImm')} />
              <Block x={570} y={398} w={60} h={46} title="+">
                <text x={600} y={436} textAnchor="middle" fontSize="10" fill={ui.ink2}>PC + imm</text>
              </Block>
              <Wire d={`M630,421 H654 V512 H4 V298 H14`} hot={on('next1') || on('pcImm')} />
              {t.pcImm !== null && <WireLabel x={330} y={508} text={`PC + imm = ${addr(t.pcImm)}`} hot={on('pcImm')} />}
            </g>
          </svg>
        </ScrollOnPhone>
        <div className="fk-panel" style={{ '--c': ui.accent }}>
          <p className="fk-panel__title">{name}: one clock cycle</p>
          {steps.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      </div>
    </FigureFrame>
  );
}
