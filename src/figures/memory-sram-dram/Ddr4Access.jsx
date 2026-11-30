import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { DDR4, accessCase, accessTimeline, clocksToNs } from './memoryModel.js';
import { Clickable, MemStyle } from './memParts.jsx';

// One DRAM bank and the DDR4-3200 commands a read needs. Click a row to read it: if it is the open row
// it is a hit (READ only), if no row is open a miss (ACT, READ), otherwise a conflict (PRE, ACT, READ).
// The timeline below is drawn in clock cycles from the model's accessTimeline().

const W = 520;
const H = 450;
const ROWS = 8;
const BANK = { x: 150, y: 34, w: 250, rh: 18 };
const BUF_Y = BANK.y + ROWS * BANK.rh + 12;
const TL = { l: 66, r: 500, cmd: 290, data: 334, axis: 404 };
const xc = linear([0, 72], [TL.l, TL.r]);
const CASE_TEXT = { hit: 'row hit', miss: 'row miss', conflict: 'row conflict' };
const CMD_COLOR = { PRE: ui.bad, ACT: ui.blue, READ: ui.ok };
const fmtNs = (v) => `${Number(v.toFixed(2))} ns`;

export default function Ddr4Access() {
  const svgRef = useRef(null);
  const [open, setOpen] = useState(2);
  const [last, setLast] = useState({ row: 2, kind: 'conflict', prev: 5 });
  const tl = accessTimeline(last.kind);

  const read = (row) => {
    const kind = accessCase(open, row);
    setLast({ row, kind, prev: open });
    setOpen(row);
  };

  const story =
    last.kind === 'hit'
      ? `Row ${last.row} was already open in the row buffer, so only READ was needed.`
      : last.kind === 'miss'
        ? `No row was open, so row ${last.row} had to be opened (ACT) before READ.`
        : `Row ${last.prev} was open, so it was closed (PRE) and row ${last.row} opened (ACT) before READ.`;

  return (
    <FigureFrame
      title="Row hit, miss and conflict in DDR4"
      kind="interactive"
      hint="Click a row of the bank to read from it. Click the same row again, then a different one, then close the row and read again."
      caption="A read copies a whole row into the row buffer (the sense amplifiers) and takes data from there. Reading the open row is quickest. Opening a closed row adds tRCD, and closing a different row first adds tRP too. The data burst itself is tiny next to that setup."
      illustrative="only 8 rows of one bank are drawn; the Micron 16 Gb x8 part has 128K rows in each of its 16 banks. Times are from the command to first data at the DRAM pins."
      description={`DDR4-3200, tCK = ${DDR4.tckNs} ns, CL = tRCD = tRP = 22 clocks (13.75 ns). Last read: row ${last.row}, a ${CASE_TEXT[last.kind]}. Commands: ${tl.cmds.map((c) => `${c.name} at clock ${c.clock}`).join(', ')}; first data at clock ${tl.dataClock}, ${fmtNs(tl.latencyNs)}; the 8-transfer burst takes 4 clocks (2.5 ns). Open row now: ${open === null ? 'none' : open}.`}
      controls={
        <>
          <Readout label="Last read" value={`row ${last.row}: ${CASE_TEXT[last.kind]}`} tone={last.kind === 'hit' ? 'good' : last.kind === 'conflict' ? 'bad' : undefined} />
          <Readout label="Time to first data" value={fmtNs(tl.latencyNs)} />
          <Button onClick={() => setOpen(null)} disabled={open === null}>Close the open row (PRE)</Button>
        </>
      }
    >
      <div style={{ maxWidth: 620, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A DRAM bank and the command timeline for one read">
        <MemStyle />
        <Label x={BANK.x} y={BANK.y - 12} size={12.5} color={ui.ink} weight={800}>one bank (8 rows drawn)</Label>
        {Array.from({ length: ROWS }, (_, r) => {
          const y = BANK.y + r * BANK.rh;
          const isOpen = r === open;
          return (
            <Clickable key={r} label={`Read row ${r}${isOpen ? ' (open)' : ''}`} onClick={() => read(r)} ring={{ x: BANK.x - 2, y: y + 1, w: BANK.w + 4, h: BANK.rh - 2, r: 4 }}>
              <rect x={BANK.x} y={y + 2} width={BANK.w} height={BANK.rh - 4} rx={3} fill={isOpen ? '#fde3cf' : r === last.row ? '#fbf1e2' : '#fffaf0'} stroke={isOpen ? ui.accent : ui.ink2} strokeWidth={isOpen ? 2.5 : 1} />
              {Array.from({ length: 16 }, (_, c) => (
                <rect key={c} x={BANK.x + 6 + c * 15.2} y={y + 6} width={9} height={BANK.rh - 12} rx={1.5} fill={(r * 7 + c * 3) % 5 < 2 ? signal.high : signal.low} opacity={isOpen ? 0.9 : 0.35} />
              ))}
              <Label x={BANK.x - 8} y={y + 13} anchor="end" size={12} color={isOpen ? ui.accent : ui.ink2} weight={isOpen ? 800 : 400}>row {r}</Label>
            </Clickable>
          );
        })}
        {/* row buffer */}
        <rect x={BANK.x} y={BUF_Y} width={BANK.w} height={26} rx={5} fill={open === null ? '#efe6d8' : '#fde3cf'} stroke={ui.accent} strokeWidth="2" />
        <Label x={BANK.x + BANK.w / 2} y={BUF_Y + 18} anchor="middle" size={12.5} color={ui.ink} weight={800}>
          row buffer: {open === null ? 'empty (precharged)' : `row ${open} open`}
        </Label>
        <Label x={BANK.x + BANK.w + 8} y={BUF_Y + 12} size={10.5} color={ui.ink2}>the sense</Label>
        <Label x={BANK.x + BANK.w + 8} y={BUF_Y + 25} size={10.5} color={ui.ink2}>amplifiers</Label>

        {/* timeline */}
        <Label x={TL.l - 8} y={TL.cmd + 5} anchor="end" size={12} color={ui.ink} weight={700}>cmd</Label>
        <Label x={TL.l - 8} y={TL.data + 5} anchor="end" size={12} color={ui.ink} weight={700}>data</Label>
        <line x1={TL.l} x2={TL.r} y1={TL.cmd} y2={TL.cmd} stroke={ui.grid} strokeWidth="2" />
        <line x1={TL.l} x2={TL.r} y1={TL.data} y2={TL.data} stroke={ui.grid} strokeWidth="2" />
        {tl.cmds.map((c) => (
          <g key={c.name}>
            <rect x={xc(c.clock) - 1} y={TL.cmd - 13} width={42} height={26} rx={5} fill={CMD_COLOR[c.name]} />
            <text x={xc(c.clock) + 20} y={TL.cmd + 5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">{c.name}</text>
            <path d={`M${xc(c.clock)},${TL.cmd - 18} v-6 H${xc(c.clock + c.gapClocks)} v6`} fill="none" stroke={CMD_COLOR[c.name]} strokeWidth="1.8" />
            <Label x={(xc(c.clock) + xc(c.clock + c.gapClocks)) / 2} y={TL.cmd - 30} anchor="middle" size={11.5} color={CMD_COLOR[c.name]} weight={700}>
              {c.gap} = {c.gapClocks} clk
            </Label>
          </g>
        ))}
        <rect x={xc(tl.dataClock)} y={TL.data - 11} width={xc(tl.dataEnd) - xc(tl.dataClock)} height={22} rx={3} fill={ui.accent} />
        <Label x={xc(tl.dataEnd)} y={TL.data + 26} anchor="end" size={11.5} color={ui.accent} weight={800}>burst of 8, 2.5 ns</Label>
        {/* total */}
        <path d={`M${xc(0)},${TL.data + 36} H${xc(tl.dataClock)}`} stroke={ui.ink} strokeWidth="1.8" markerEnd="url(#ddr4-arrow)" />
        <defs>
          <marker id="ddr4-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink} />
          </marker>
        </defs>
        <Label x={xc(0) + 4} y={TL.data + 54} size={12.5} color={ui.ink} weight={800}>{fmtNs(tl.latencyNs)} to first data ({CASE_TEXT[last.kind]})</Label>
        {/* axis in clocks and ns */}
        <line x1={TL.l} x2={TL.r} y1={TL.axis} y2={TL.axis} stroke={ui.ink} strokeWidth="1.4" />
        {[0, 22, 44, 66].map((c) => (
          <g key={c}>
            <line x1={xc(c)} x2={xc(c)} y1={TL.axis} y2={TL.axis + 5} stroke={ui.ink} />
            <Label x={xc(c)} y={TL.axis + 18} anchor="middle" size={11.5} color={ui.ink2}>{c} clk</Label>
            <Label x={xc(c)} y={TL.axis + 32} anchor="middle" size={11.5} color={ui.ink2}>{fmtNs(clocksToNs(c))}</Label>
          </g>
        ))}
      </SchematicSvg>
      </div>
      <p aria-live="polite" style={{ margin: '4px 12px 0', fontSize: '0.92rem', color: ui.ink }}>{story}</p>
    </FigureFrame>
  );
}
