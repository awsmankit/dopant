import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { DpStyle, Pill } from './dpParts.jsx';
import { STATE_FILL } from './dpTheme.js';
import { START, readReg, u32, writeReg } from './datapathModel.js';

// Aha: the two read ports answer at once, with no clock, wherever you point them; the write port
// does nothing until the clock edge, needs reg_write = 1, and can never change x0.

const PORTS = [
  { key: 'rs1', color: '#2457b5', name: 'read port 1', fx: 0, dy: 5 },
  { key: 'rs2', color: '#2a6b43', name: 'read port 2', fx: 1, dy: 5 },
  { key: 'rd', color: ui.accent, name: 'write port', fx: 1, dy: 23 },
];
const TAG_W = 28;
const TAG_H = 15;

const fmt = (v) => (u32(v) < 1024 ? String(u32(v)) : `0x${u32(v).toString(16)}`);
const FIRST = { text: 'Nothing written yet: the write waits for a clock edge.', short: '—', bad: false };

export default function RegisterFilePorts() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [regs, setRegs] = useState(START.regs);
  const [sel, setSel] = useState({ rs1: 1, rs2: 4, rd: 3 });
  const [regWrite, setRegWrite] = useState(1);
  const [msg, setMsg] = useState(FIRST);

  const cols = narrow ? 4 : 8;
  const cw = narrow ? 76 : 66;
  const ch = 56;
  const gx = narrow ? 24 : 72;
  const gy = 64;
  const rows = 32 / cols;
  const W = narrow ? 360 : 680;
  const gridBottom = gy + rows * ch;
  const cellXY = (r) => ({ x: gx + (r % cols) * cw, y: gy + Math.floor(r / cols) * ch });
  const cellAt = (x, y) => {
    const c = Math.max(0, Math.min(cols - 1, Math.floor((x - gx) / cw)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor((y - gy) / ch)));
    return r * cols + c;
  };

  const rd1 = readReg(regs, sel.rs1);
  const rd2 = readReg(regs, sel.rs2);
  const wd = u32(rd1 + rd2);

  const edge = () => {
    const next = writeReg(regs, sel.rd, wd, regWrite);
    if (!regWrite) setMsg({ text: `Clock edge with reg_write = 0: nothing was written; x${sel.rd} keeps ${fmt(readReg(regs, sel.rd))}.`, short: 'nothing written', bad: true });
    else if (sel.rd === 0) setMsg({ text: `Clock edge: x0 ignores writes, so it still reads 0 (the ${fmt(wd)} was thrown away).`, short: 'x0 ignored it', bad: true });
    else setMsg({ text: `Clock edge: x${sel.rd} ← ${fmt(wd)}.`, short: `x${sel.rd} ← ${fmt(wd)}`, bad: false });
    setRegs(next);
  };
  const reset = () => {
    setRegs(START.regs);
    setSel({ rs1: 1, rs2: 4, rd: 3 });
    setRegWrite(1);
    setMsg(FIRST);
  };

  // output boxes
  const boxY = gridBottom + 26;
  const boxes = narrow
    ? [
        { x: 24, y: boxY, w: 150, h: 84 },
        { x: 186, y: boxY, w: 150, h: 84 },
        { x: 24, y: boxY + 98, w: 312, h: 112 },
      ]
    : [
        { x: 72, y: boxY, w: 150, h: 112 },
        { x: 236, y: boxY, w: 150, h: 112 },
        { x: 400, y: boxY, w: 266, h: 112 },
      ];
  const H = boxes[2].y + boxes[2].h + 12;

  return (
    <FigureFrame
      title="The register file: two reads and one write"
      kind="interactive"
      hint="Drag the blue rs1, green rs2 and orange rd tags onto any register, then click clock edge. Try rd on x0."
      caption="The read ports are combinational: move rs1 or rs2 and the output changes at once. The write port only acts at the clock edge, only when reg_write is 1, and never on x0."
      illustrative="the write data here is always RD1 + RD2, as if the instruction were add rd, rs1, rs2. The starting values are the chapter's: x1 = 5, x2 = 0x2000, x4 = 9."
      description={`Read port 1 points at x${sel.rs1} and outputs ${fmt(rd1)}. Read port 2 points at x${sel.rs2} and outputs ${fmt(rd2)}. The write port points at x${sel.rd}, with write data ${fmt(wd)} and reg_write = ${regWrite}. ${msg.text}`}
      controls={
        <>
          <Readout label="RD1 (from rs1)" value={`x${sel.rs1} = ${fmt(rd1)}`} />
          <Readout label="RD2 (from rs2)" value={`x${sel.rs2} = ${fmt(rd2)}`} />
          <Readout label="Last clock edge" value={msg.short} tone={msg.bad ? 'bad' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A register file of 32 registers with two read ports and one write port">
          <DpStyle />
          <text x={gx} y={24} fontSize="13.5" fontWeight="800" fill={ui.ink}>register file: 32 registers × 32 bits</text>
          <text x={gx} y={44} fontSize="11" fill={ui.ink2}>{narrow ? 'x0 is wired to read 0' : 'state element: changes only at a clock edge. x0 is wired to read 0.'}</text>
          <rect x={gx - 8} y={gy - 8} width={cols * cw + 16} height={rows * ch + 16} rx="8" fill={STATE_FILL} stroke={ui.ink} strokeWidth="2" />

          {Array.from({ length: 32 }, (_, r) => {
            const { x, y } = cellXY(r);
            const hit = PORTS.filter((p) => sel[p.key] === r);
            return (
              <g key={r}>
                <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx="4" fill={r === 0 ? '#efe2c8' : '#fffaf0'} stroke={hit.length ? hit[0].color : '#dfc59a'} strokeWidth={hit.length ? 2.2 : 1} />
                <text x={x + 7} y={y + 35} fontSize="10.5" fontWeight="700" fill={ui.ink2} className="fk-num">x{r}</text>
                <text x={x + cw - 7} y={y + 48} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink} className="fk-num">{fmt(readReg(regs, r))}</text>
              </g>
            );
          })}

          {PORTS.map((p) => {
            const { x, y } = cellXY(sel[p.key]);
            return (
              <DragHandle
                key={p.key}
                svgRef={svgRef}
                x={x + 5 + TAG_W / 2 + p.fx * (cw - 10 - TAG_W)}
                y={y + p.dy + TAG_H / 2 - 2}
                axis="xy"
                hitRadius={14}
                label={`${p.key} tag, ${p.name}`}
                valueText={`x${sel[p.key]}`}
                onDrag={({ x: px, y: py }) => setSel((s) => ({ ...s, [p.key]: cellAt(px, py) }))}
                onStep={(dir) => setSel((s) => ({ ...s, [p.key]: (s[p.key] + dir + 32) % 32 }))}
              >
                <rect x={-TAG_W / 2 - 3} y={-TAG_H / 2 - 3} width={TAG_W + 6} height={TAG_H + 6} rx="7" fill={p.color} opacity="0.2" className="fk-drag__halo" />
                <rect x={-TAG_W / 2} y={-TAG_H / 2} width={TAG_W} height={TAG_H} rx="5" fill={p.color} stroke="#fff" strokeWidth="1.2" />
                <text y={4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#fff">{p.key}</text>
              </DragHandle>
            );
          })}

          {/* read port 1 and 2 */}
          {[0, 1].map((i) => {
            const p = PORTS[i];
            const b = boxes[i];
            const v = i === 0 ? rd1 : rd2;
            return (
              <g key={p.key}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill="#fff" stroke={p.color} strokeWidth="2" />
                <text x={b.x + 10} y={b.y + 20} fontSize="11.5" fontWeight="800" fill={p.color}>{p.name}</text>
                <text x={b.x + 10} y={b.y + 38} fontSize="11" fill={ui.ink2}>{p.key} = x{sel[p.key]}</text>
                <text x={b.x + 10} y={b.y + (narrow ? 64 : 70)} fontSize="18" fontWeight="800" fill={ui.ink} className="fk-num">RD{i + 1} = {fmt(v)}</text>
                {!narrow && <text x={b.x + 10} y={b.y + 96} fontSize="10.5" fill={ui.ink2}>no clock: answers at once</text>}
              </g>
            );
          })}

          {/* write port */}
          {(() => {
            const b = boxes[2];
            const p = PORTS[2];
            return (
              <g>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill="#fff" stroke={p.color} strokeWidth="2" />
                <text x={b.x + 10} y={b.y + 20} fontSize="11.5" fontWeight="800" fill={p.color}>write port (acts at the clock edge)</text>
                <text x={b.x + 10} y={b.y + 40} fontSize="12" fill={ui.ink} className="fk-num">rd = x{sel.rd}, data = RD1 + RD2 = {fmt(wd)}</text>
                <Pill x={b.x + 10} y={b.y + 56} w={118} h={28} label={`reg_write = ${regWrite}`} active={regWrite === 1} pressed={regWrite === 1} ariaLabel={`reg_write is ${regWrite}; click to set it to ${1 - regWrite}`} onClick={() => setRegWrite((v) => 1 - v)} />
                <Pill x={b.x + 138} y={b.y + 56} w={118} h={28} primary label="clock edge ▸" ariaLabel={`Clock edge: write ${fmt(wd)} into x${sel.rd}`} onClick={edge} />
                <text x={b.x + 10} y={b.y + 102} fontSize="10.5" fontWeight="700" fill={msg.bad ? ui.bad : ui.ink2}>
                  {msg.short === '—' ? 'waiting for a clock edge' : `last edge: ${msg.short}`}
                </text>
                <g className="dp-click" role="button" tabIndex={0} aria-label="Reset the registers" onClick={reset} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reset(); } }}>
                  <text x={b.x + b.w - 10} y={b.y + 20} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.link} textDecoration="underline">reset</text>
                </g>
              </g>
            );
          })()}
        </svg>
      </div>
    </FigureFrame>
  );
}
