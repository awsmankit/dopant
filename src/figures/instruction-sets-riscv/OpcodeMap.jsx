import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { OPCODE_MAP, opcodeCell, opcodeOf, bin, bits, hex32, assemble, CELL_EXAMPLE, encodeCustomR } from './riscvModel.js';
import { buttonProps, useWidth, minus, MONO } from './figUtil.js';
import { Legend } from './parts.jsx';

// The major-opcode map from the RISC-V manual. Click a cell, or click the opcode's bits, to see which
// 7-bit opcode lands where, what uses it, and the four custom cells left free for accelerators.

const STYLE = {
  base: { fill: '#f9d9c0', stroke: '#d9621f', label: 'RV32I base' },
  ext: { fill: '#d6e0f3', stroke: '#2457b5', label: 'Standard extensions (and RV64)' },
  custom: { fill: '#cfe6d6', stroke: '#2a6b43', label: 'Custom: yours to use' },
  reserved: { fill: '#e9e0d2', stroke: '#9b8a73', label: 'Reserved' },
};
const styleOf = (c) => (c.base ? 'base' : c.custom ? 'custom' : c.name.startsWith('reserved') ? 'reserved' : 'ext');

export default function OpcodeMap() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [op, setOp] = useState(0b0001011); // custom-0
  const cell = opcodeCell(op);
  const st = STYLE[styleOf(cell)];

  const W = narrow ? 420 : 760;
  const nCols = narrow ? 4 : 8;
  const nRows = narrow ? 8 : 4;
  const hx0 = narrow ? 56 : 62;
  const gy0 = 128;
  const cw = (W - hx0 - 6) / nCols;
  const ch = narrow ? 36 : 46;
  const H = gy0 + nRows * ch + 8;
  // bit row
  const bitW = narrow ? 40 : 46;
  const bitX = (W - 7 * bitW) / 2;
  const bitY = 26;

  const flip = (b) => setOp((o) => o ^ (1 << b));
  const example = cell.custom
    ? { asm: 'an R-format layout with rd = x5, rs1 = x6, rs2 = x7 (your own meaning)', word: encodeCustomR({ opcode: op, rd: 5, rs1: 6, rs2: 7 }) }
    : CELL_EXAMPLE[cell.name] ? { asm: CELL_EXAMPLE[cell.name], word: assemble(CELL_EXAMPLE[cell.name]) } : null;

  return (
    <FigureFrame
      title="The opcode map, and the room left for you"
      kind="interactive"
      hint="Click any cell, or click the opcode bits at the top, to see which 7-bit opcode lands where."
      caption="The low 7 bits of every 32-bit instruction pick one of 32 cells. RV32I uses 11 of them; standard extensions use others. Four cells, custom-0 to custom-3, are promised never to be used by a standard extension, so a chip can add its own instructions there."
      description={`The opcode map: rows inst[6:5], columns inst[4:2], inst[1:0] = 11. Selected opcode ${bin(op, 7)}: row ${bin(cell.row, 2)}, column ${bin(cell.col, 3)}, cell ${cell.name}. ${cell.text}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The opcode bits and the opcode map">
        {Array.from({ length: 7 }, (_, j) => {
          const b = 6 - j;
          const fixed = b <= 1;
          const one = bits(op, b, b) === 1;
          const kind = b >= 5 ? 'row' : b >= 2 ? 'col' : 'fixed';
          const color = kind === 'row' ? ui.blue : kind === 'col' ? ui.accent : ui.ink2;
          const box = (
            <>
              <rect x={bitX + j * bitW + 2} y={bitY} width={bitW - 4} height={38} rx="5" fill={fixed ? '#e9e0d2' : one ? color : '#fffaf0'} stroke={color} strokeWidth="1.8" />
              <text x={bitX + j * bitW + bitW / 2} y={bitY + 25} textAnchor="middle" fontSize="18" fontWeight="800" fontFamily={MONO} fill={one && !fixed ? '#fff' : ui.ink}>{one ? 1 : 0}</text>
              <text x={bitX + j * bitW + bitW / 2} y={bitY - 6} textAnchor="middle" fontSize="11" fill={ui.ink2} fontFamily={MONO}>{b}</text>
            </>
          );
          return fixed ? <g key={b}>{box}</g> : <g key={b} {...buttonProps(() => flip(b), `Opcode bit ${b} is ${one ? 1 : 0}; click to flip`, one)}>{box}</g>;
        })}
        <text x={bitX + bitW} y={bitY + 58} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.blue}>{narrow ? 'column' : 'row'}: inst[6:5]</text>
        <text x={bitX + 3.5 * bitW} y={bitY + 58} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.accent}>{narrow ? 'row' : 'column'}: inst[4:2]</text>
        <text x={bitX + 6 * bitW} y={bitY + 58} textAnchor="middle" fontSize="12" fill={ui.ink2}>always 11</text>

        {/* headers */}
        {Array.from({ length: nCols }, (_, c) => (
          <text key={`c${c}`} x={hx0 + c * cw + cw / 2} y={gy0 - 8} textAnchor="middle" fontSize="12" fontFamily={MONO} fontWeight="700" fill={narrow ? ui.blue : ui.accent}>{bin(c, narrow ? 2 : 3)}</text>
        ))}
        {Array.from({ length: nRows }, (_, r) => (
          <text key={`r${r}`} x={hx0 - 8} y={gy0 + r * ch + ch / 2 + 4} textAnchor="end" fontSize="12" fontFamily={MONO} fontWeight="700" fill={narrow ? ui.accent : ui.blue}>{bin(r, narrow ? 3 : 2)}</text>
        ))}
        {OPCODE_MAP.map((rowCells, row) => rowCells.map((name, col) => {
          const code = opcodeOf(row, col);
          const c = opcodeCell(code);
          const s = STYLE[styleOf(c)];
          const gx = narrow ? row : col;
          const gyI = narrow ? col : row;
          const x = hx0 + gx * cw;
          const y = gy0 + gyI * ch;
          const on = code === op;
          const short = name.startsWith('reserved (') ? 'reserved' : name;
          return (
            <g key={name + row + col} {...buttonProps(() => setOp(code), `${name}, opcode ${bin(code, 7)}`, on)}>
              <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx="5" fill={on ? s.stroke : s.fill} stroke={on ? ui.ink : s.stroke} strokeWidth={on ? 2.5 : 1.2} />
              <text x={x + cw / 2} y={y + ch / 2 + (name.startsWith('reserved (') && !narrow ? 0 : 4)} textAnchor="middle" fontSize={narrow ? 11.5 : 12} fontWeight="700" fill={on ? '#fff' : ui.ink}>{short}</text>
              {name.startsWith('reserved (') && !narrow && <text x={x + cw / 2} y={y + ch / 2 + 14} textAnchor="middle" fontSize="10" fill={on ? '#fff' : ui.ink2}>&gt;32-bit</text>}
            </g>
          );
        }))}
      </svg>
      <Legend items={Object.values(STYLE).map((s) => ({ label: s.label, fill: s.fill, stroke: s.stroke }))} />
      <div className="fk-panel" aria-live="polite" style={{ '--c': st.stroke }}>
        <p className="fk-panel__title">
          opcode <span className="fk-num">{bin(cell.row, 2)} {bin(cell.col, 3)} 11</span> = {cell.name}
        </p>
        <p>{cell.text}</p>
        {example && (
          <p className="fk-panel__meta">
            Example: <span className="fk-num">{minus(example.asm)}</span> = <span className="fk-num">{hex32(example.word)}</span>
          </p>
        )}
      </div>
    </FigureFrame>
  );
}
