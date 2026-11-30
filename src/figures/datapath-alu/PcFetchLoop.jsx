import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { usePlayhead, useWidth } from '../logic/circuitHooks.js';
import { Arrows, DpStyle, Pill, WireLabel } from './dpParts.jsx';
import { COMB_FILL, HOT, IDLE, STATE_FILL } from './dpTheme.js';
import { PROGRAM, hexShort, hex32, u32 } from './datapathModel.js';

// Aha: the PC is the only thing here that holds a value. Between clock edges the memory and the
// adder just follow it; at the edge the PC takes PC + 4 and everything downstream settles again.

const ROWS = [...PROGRAM, { pc: 0x110, asm: '(next instruction)', word: null }];

const LAYOUT = {
  wide: {
    W: 690, H: 372,
    clock: { x: 30, y: 14 },
    pc: { x: 30, y: 110, w: 110, h: 76 },
    adder: { x: 50, y: 236, w: 100, h: 52 },
    mem: { x: 290, y: 58, w: 240, h: 262 },
    out: { x: 560, y: 104, w: 122, h: 88 },
    legendY: 352,
  },
  narrow: {
    W: 360, H: 600,
    clock: { x: 20, y: 14 },
    pc: { x: 20, y: 100, w: 110, h: 76 },
    adder: { x: 210, y: 112, w: 100, h: 52 },
    mem: { x: 20, y: 232, w: 320, h: 222 },
    out: { x: 100, y: 484, w: 160, h: 62 },
    legendY: 572,
  },
};

export default function PcFetchLoop() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const L = narrow ? LAYOUT.narrow : LAYOUT.wide;
  const [pc, setPc] = useState(0x100);
  const [edges, setEdges] = useState(0);
  const [t] = usePlayhead(1, edges, 520);
  const settled = t >= 1;
  const row = ROWS.find((r) => r.pc === pc);
  const next = u32(pc + 4);
  const atEnd = pc >= 0x110;

  const edge = () => {
    if (atEnd) return;
    setPc(next);
    setEdges((e) => e + 1);
  };
  const reset = () => {
    setPc(0x100);
    setEdges((e) => e + 1);
  };

  const { pc: P, adder: A, mem: M, out: O } = L;
  const pcMidY = P.y + P.h / 2;
  const wire = (hot) => ({ stroke: hot ? HOT : IDLE, strokeWidth: hot ? 3.5 : 2.5, strokeDasharray: hot ? undefined : '5 4', fill: 'none' });
  const settleWire = wire(settled);
  const rowH = narrow ? 30 : 40;
  const rowsY = M.y + (narrow ? 34 : 44);

  // wire geometry
  const jx = narrow ? 170 : 186;
  const toMem = narrow ? `M${P.x + P.w},${pcMidY} H${jx} V${M.y - 2}` : `M${P.x + P.w},${pcMidY} H${M.x - 2}`;
  const toAdder = narrow ? `M${jx},${pcMidY} H${A.x - 2}` : `M${jx},${pcMidY} V${A.y + A.h / 2} H${A.x + A.w + 2}`;
  const loop = narrow
    ? `M${A.x + A.w},${A.y + A.h / 2} H${L.W - 10} V80 H8 V${pcMidY} H${P.x - 2}`
    : `M${A.x},${A.y + A.h / 2} H14 V${pcMidY} H${P.x - 2}`;
  const memOut = narrow ? `M${L.W / 2},${M.y + M.h} V${O.y - 2}` : `M${M.x + M.w},${pcMidY} H${O.x - 2}`;

  return (
    <FigureFrame
      title="The fetch loop: a register, a memory and an adder"
      kind="interactive"
      hint="Click clock edge. The PC jumps to the next address at the edge, then the memory and the adder settle on the new value."
      caption="The PC (program counter) is a register: it changes only at a clock edge. The instruction memory and the +4 adder are combinational: their outputs simply follow the PC, so the next address is already waiting before the edge arrives."
      description={`The PC holds ${hexShort(pc)}. The instruction memory outputs ${row.word === null ? 'the next instruction (beyond the four-instruction example)' : `${hex32(row.word)}, which is ${row.asm}`}. The adder outputs PC + 4 = ${hexShort(next)}, which loops back to the PC's input and is loaded at the next clock edge. ${edges} clock edges so far.`}
      controls={
        <>
          <Readout label="PC" value={hexShort(pc)} />
          <Readout label="Instruction out" value={row.word === null ? '…' : row.asm} />
          <Readout label="Waiting at the PC input" value={hexShort(next)} />
          <Button onClick={reset}>Back to 0x100</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="Program counter, instruction memory and the PC + 4 adder">
          <DpStyle />
          <Arrows prefix="pcl" />

          {/* clock */}
          <Pill x={L.clock.x} y={L.clock.y} w={140} h={30} primary={!atEnd} label={atEnd ? 'end of example' : 'clock edge ▸'} ariaLabel={atEnd ? 'End of the example; use Back to 0x100' : `Clock edge: load ${hexShort(next)} into the PC`} onClick={edge} />
          <line x1={P.x + P.w / 2} x2={P.x + P.w / 2} y1={L.clock.y + 30} y2={P.y} stroke={ui.ink} strokeWidth="1.6" />
          <text x={L.clock.x + 150} y={L.clock.y + 20} fontSize="11.5" fontWeight="700" fill={settled ? ui.ok : HOT}>
            {settled ? 'settled: ready for the next edge' : 'settling…'}
          </text>

          {/* wires */}
          <path d={toMem} {...wire(true)} markerEnd="url(#pcl-hot)" />
          <path d={toAdder} {...wire(true)} markerEnd="url(#pcl-hot)" />
          <circle cx={jx} cy={pcMidY} r="4.5" fill={HOT} />
          <path d={loop} {...settleWire} markerEnd={settled ? 'url(#pcl-hot)' : 'url(#pcl-idle)'} />
          <path d={memOut} {...settleWire} markerEnd={settled ? 'url(#pcl-hot)' : 'url(#pcl-idle)'} />
          <WireLabel x={narrow ? jx + 6 : (jx + M.x) / 2} y={narrow ? (pcMidY + M.y) / 2 + 30 : pcMidY - 9} anchor={narrow ? 'start' : 'middle'} text={`address ${hexShort(pc)}`} />
          <WireLabel x={narrow ? L.W / 2 : 100} y={narrow ? 74 : A.y + A.h + 22} text={settled ? `next PC = ${hexShort(next)}` : 'next PC = ?'} hot={settled} />

          {/* PC register: state */}
          <rect x={P.x} y={P.y} width={P.w} height={P.h} rx="6" fill={STATE_FILL} stroke={ui.ink} strokeWidth="2" />
          <path d={`M${P.x + P.w / 2 - 8},${P.y} L${P.x + P.w / 2},${P.y + 9} L${P.x + P.w / 2 + 8},${P.y}`} fill="none" stroke={ui.ink} strokeWidth="1.5" />
          <text x={P.x + P.w / 2} y={P.y + 32} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>PC</text>
          <text x={P.x + P.w / 2} y={P.y + 56} textAnchor="middle" fontSize="15" fontWeight="800" fill={HOT} className="fk-num">{hexShort(pc)}</text>

          {/* adder: combinational */}
          <rect x={A.x} y={A.y} width={A.w} height={A.h} rx="8" fill={COMB_FILL} stroke={ui.ink} strokeWidth="1.8" />
          <text x={A.x + A.w / 2} y={A.y + 24} textAnchor="middle" fontSize="17" fontWeight="800" fill={ui.ink}>+ 4</text>
          <text x={A.x + A.w / 2} y={A.y + 42} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>adder</text>

          {/* instruction memory: combinational read */}
          <rect x={M.x} y={M.y} width={M.w} height={M.h} rx="8" fill={COMB_FILL} stroke={ui.ink} strokeWidth="1.8" />
          <text x={M.x + 12} y={M.y + 20} fontSize="13" fontWeight="800" fill={ui.ink}>instruction memory</text>
          {ROWS.map((r, i) => {
            const y = rowsY + i * rowH;
            const on = r.pc === pc;
            return (
              <g key={r.pc}>
                {on && <rect x={M.x + 6} y={y - 4} width={M.w - 12} height={rowH - 4} rx="5" fill={HOT} opacity={settled ? 0.2 : 0.1} stroke={HOT} strokeWidth="1.5" />}
                <text x={M.x + 14} y={y + 13} fontSize="11.5" fontWeight="700" fill={ui.ink2} className="fk-num">{hexShort(r.pc)}</text>
                <text x={M.x + (narrow ? 64 : 68)} y={y + 13} fontSize="12" fontWeight={on ? 800 : 500} fill={r.word === null ? ui.ink2 : ui.ink}>{r.asm}</text>
                {r.word !== null && (
                  <text x={narrow ? M.x + M.w - 12 : M.x + 68} y={narrow ? y + 13 : y + 28} textAnchor={narrow ? 'end' : 'start'} fontSize="10" fill={ui.ink2} className="fk-num">{hex32(r.word)}</text>
                )}
              </g>
            );
          })}

          {/* output */}
          <rect x={O.x} y={O.y} width={O.w} height={O.h} rx="8" fill="#fff" stroke={settled ? HOT : IDLE} strokeWidth="1.8" />
          <text x={O.x + O.w / 2} y={O.y + 18} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>instruction word</text>
          <text x={O.x + O.w / 2} y={O.y + (narrow ? 36 : 42)} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink} className="fk-num">{settled ? (row.word === null ? '…' : hex32(row.word)) : '?'}</text>
          <text x={O.x + O.w / 2} y={O.y + (narrow ? 54 : 64)} textAnchor="middle" fontSize="11.5" fill={ui.ink}>{settled && row.word !== null ? row.asm : ''}</text>

          {/* legend */}
          <g fontSize="11" fill={ui.ink}>
            <rect x={narrow ? 20 : 30} y={L.legendY - 10} width="14" height="12" fill={STATE_FILL} stroke={ui.ink} />
            <text x={narrow ? 40 : 50} y={L.legendY}>state: changes only at a clock edge</text>
            {!narrow && <rect x={300} y={L.legendY - 10} width="14" height="12" fill={COMB_FILL} stroke={ui.ink} />}
            {!narrow && <text x={320} y={L.legendY}>combinational: output follows its inputs</text>}
          </g>
          {narrow && (
            <g fontSize="11" fill={ui.ink}>
              <rect x={20} y={L.legendY + 8} width="14" height="12" fill={COMB_FILL} stroke={ui.ink} />
              <text x={40} y={L.legendY + 18}>combinational: output follows its inputs</text>
            </g>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
