import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { ARRAY_DATA, joinAddress, splitAddress, toBinary } from './memoryModel.js';
import { Clickable, MemStyle } from './memParts.jsx';
import { levelColor } from './memFormat.js';

// A 16-word × 1-bit memory as a 4 × 4 grid. The 4-bit address splits into a row part (A3 A2, to the
// row decoder, which raises one word line) and a column part (A1 A0, to the column multiplexer, which
// passes one bit line to the output). Click an address bit to flip it, or click a cell to jump to it.

const W = 460;
const H = 440;
const ROW_C = ui.accent;
const COL_C = ui.ok;
const GX = 130; // grid left
const GY = 120; // grid top
const CW = 64;
const CH = 52;
const cx = (c) => GX + 32 + c * CW;
const cy = (r) => GY + 26 + r * CH;
const BIT_X = [176, 214, 252, 290]; // address boxes A3..A0
const MUX_Y = 352;

export default function MemoryArray() {
  const svgRef = useRef(null);
  const [addr, setAddr] = useState(0b1011);
  const { row, col } = splitAddress(addr, 2);
  const out = ARRAY_DATA[row][col];
  const bin = toBinary(addr, 4);

  const flip = (bitIndex) => setAddr((a) => a ^ (1 << (3 - bitIndex)));

  return (
    <FigureFrame
      title="An address picks a row and a column"
      kind="interactive"
      hint="Click the address bits at the top to flip them, or click any cell to jump to it."
      caption="The high address bits go to the row decoder, which turns on one word line; the low bits steer the column multiplexer, which passes one bit line to the output. Every cell in a row shares a word line, and every cell in a column shares a bit line."
      description={`A 4 by 4 grid of one-bit cells: 16 words of 1 bit. Address ${bin} (${addr}). Row bits A3 A2 = ${bin.slice(0, 2)} select row ${row}, so word line WL${row} is on. Column bits A1 A0 = ${bin.slice(2)} select column ${col}. The cell at row ${row}, column ${col} holds ${out}, which appears at the data output.`}
      controls={
        <>
          <Readout label="Address" value={`${bin} = ${addr}`} />
          <Readout label="Row (A3 A2)" value={`${bin.slice(0, 2)} = ${row}`} />
          <Readout label="Column (A1 A0)" value={`${bin.slice(2)} = ${col}`} />
          <Readout label="Data out" value={String(out)} tone="good" />
        </>
      }
    >
      <div style={{ maxWidth: 540, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Memory array with row decoder and column multiplexer">
        <MemStyle />
        {/* address bits */}
        {BIT_X.map((x, i) => {
          const v = Number(bin[i]);
          return (
            <Clickable key={i} label={`Address bit A${3 - i} is ${v}. Click to flip it`} onClick={() => flip(i)} ring={{ x: x - 19, y: 22, w: 38, h: 40 }}>
              <rect x={x - 16} y={25} width={32} height={34} rx={6} fill={v ? '#fde3cf' : '#dbe5f6'} stroke={levelColor(v)} strokeWidth="2" />
              <text x={x} y={49} textAnchor="middle" fontSize="19" fontWeight="800" fill={levelColor(v)}>{v}</text>
              <Label x={x} y={17} anchor="middle" size={12.5} color={ui.ink}>A{3 - i}</Label>
            </Clickable>
          );
        })}
        <Label x={132} y={48} anchor="end" size={13} color={ui.ink} weight={700}>address</Label>
        {/* brackets */}
        <path d={`M${BIT_X[0] - 14},66 v6 H${BIT_X[1] + 14} v-6`} fill="none" stroke={ROW_C} strokeWidth="2.5" />
        <path d={`M${BIT_X[2] - 14},66 v6 H${BIT_X[3] + 14} v-6`} fill="none" stroke={COL_C} strokeWidth="2.5" />
        <Label x={(BIT_X[0] + BIT_X[1]) / 2} y={90} anchor="middle" size={13} color={ROW_C} weight={800}>row</Label>
        <Label x={(BIT_X[2] + BIT_X[3]) / 2} y={90} anchor="middle" size={13} color={COL_C} weight={800}>column</Label>

        {/* row bits to the decoder, column bits to the multiplexer */}
        <path d={`M${BIT_X[0] - 14},72 H56 V110`} fill="none" stroke={ROW_C} strokeWidth="2.5" />
        <path d={`M${BIT_X[3] + 14},72 H428 V${MUX_Y + 17} H${GX + 4 * CW - 11}`} fill="none" stroke={COL_C} strokeWidth="2.5" />

        {/* row decoder */}
        <rect x={20} y={110} width={72} height={226} rx={8} fill="#fffaf0" stroke={ROW_C} strokeWidth="2" />
        <Label x={56} y={210} anchor="middle" size={13} color={ui.ink} weight={700}>row</Label>
        <Label x={56} y={227} anchor="middle" size={13} color={ui.ink} weight={700}>decoder</Label>

        {/* word lines */}
        {[0, 1, 2, 3].map((r) => {
          const y = cy(r) - 21;
          const on = r === row;
          return (
            <g key={`wl${r}`}>
              <line x1={92} x2={GX + 4 * CW - 4} y1={y} y2={y} stroke={on ? ROW_C : ui.ink2} strokeWidth={on ? 4 : 1.6} />
              <Label x={110} y={y - 5} anchor="middle" size={11} color={on ? ROW_C : ui.ink2} weight={on ? 800 : 400}>WL{r}</Label>
            </g>
          );
        })}

        {/* bit lines down to the multiplexer */}
        {[0, 1, 2, 3].map((c) => {
          const x = cx(c) + 24;
          const on = c === col;
          return <line key={`bl${c}`} x1={x} x2={x} y1={GY - 6} y2={MUX_Y} stroke={on ? COL_C : ui.ink2} strokeWidth={on ? 4 : 1.6} />;
        })}
        {[0, 1, 2, 3].map((c) => (
          <Label key={`ch${c}`} x={cx(c) + 2} y={GY - 6} anchor="middle" size={11} color={c === col ? COL_C : ui.ink2} weight={c === col ? 800 : 400}>col {c}</Label>
        ))}

        {/* cells */}
        {ARRAY_DATA.map((rowBits, r) =>
          rowBits.map((v, c) => {
            const x = cx(c);
            const y = cy(r);
            const sel = r === row && c === col;
            const inRow = r === row;
            return (
              <Clickable key={`c${r}${c}`} label={`Cell row ${r}, column ${c}, holds ${v}. Click to select it`} onClick={() => setAddr(joinAddress(r, c, 2))} ring={{ x: x - 23, y: y - 19, w: 46, h: 38, r: 7 }}>
                <line x1={x} x2={x} y1={y - 21} y2={y - 14} stroke={ui.ink2} strokeWidth="1.4" />
                <line x1={x + 18} x2={x + 24} y1={y} y2={y} stroke={ui.ink2} strokeWidth="1.4" />
                <rect x={x - 18} y={y - 14} width={36} height={28} rx={5} fill={sel ? '#fff' : inRow ? '#fbe2cd' : '#fffaf0'} stroke={sel ? ui.accent : ui.ink2} strokeWidth={sel ? 3.5 : 1.2} />
                <text x={x} y={y + 6} textAnchor="middle" fontSize="16" fontWeight="800" fill={levelColor(v)}>{v}</text>
              </Clickable>
            );
          }),
        )}

        {/* column multiplexer */}
        <path d={`M${GX},${MUX_Y} H${GX + 4 * CW} L${GX + 4 * CW - 22},${MUX_Y + 34} H${GX + 22} Z`} fill="#fffaf0" stroke={COL_C} strokeWidth="2" />
        <Label x={GX + 2 * CW} y={MUX_Y + 22} anchor="middle" size={12.5} color={ui.ink} weight={700}>column multiplexer, 4 → 1</Label>
        <line x1={GX + 2 * CW} x2={GX + 2 * CW} y1={MUX_Y + 34} y2={MUX_Y + 58} stroke={COL_C} strokeWidth="3" />
        <rect x={GX + 2 * CW - 16} y={MUX_Y + 58} width={32} height={26} rx={5} fill={out ? '#fde3cf' : '#dbe5f6'} stroke={levelColor(out)} strokeWidth="2" />
        <text x={GX + 2 * CW} y={MUX_Y + 77} textAnchor="middle" fontSize="16" fontWeight="800" fill={levelColor(out)}>{out}</text>
        <Label x={GX + 2 * CW + 24} y={MUX_Y + 76} size={13} color={ui.ink} weight={700}>data out</Label>
        <Label x={20} y={MUX_Y + 76} size={12} color={ui.ink2}>16 words × 1 bit</Label>
      </SchematicSvg>
      </div>
    </FigureFrame>
  );
}
