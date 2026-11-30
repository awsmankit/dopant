import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { series, ui } from '../kit/theme.js';
import { CONTROL_COLUMNS, CONTROL_ROWS, bin, cellDiff, controlCells, hex32 } from './datapathModel.js';

// Aha: the control unit is a lookup table. Pick two rows and only a few columns differ: lw and sw,
// for example, share the whole address calculation and differ only in what happens to the result.

const COLOR = {
  1: ui.accent,
  0: '#f6e7cc',
  rs1: series[2],
  rs2: series[3],
  PC: series[4],
  zero: series[5],
  imm: '#8a5a2b',
  I: series[2],
  S: series[3],
  B: series[4],
  U: series[5],
  J: '#8a5a2b',
  ADD: series[3],
  SUB: series[4],
  ALU: series[2],
  memory: series[3],
  'PC + 4': series[4],
};
const SHORT = { 'funct3 (+ bit 30 for shifts)': 'funct3 (+bit 30 if shift)', '{bit 30, funct3}': '{bit 30, funct3}' };
const HATCH = 'repeating-linear-gradient(45deg, #efe2c8 0 4px, #fbeed6 4px 8px)';

function cellStyle(v, diff) {
  const c = COLOR[v];
  const filled = c && v !== '0' && v !== 0;
  return {
    background: v === '—' ? HATCH : c ?? '#fffaf0',
    color: filled ? '#fff' : ui.ink,
    fontWeight: 700,
    padding: '5px 6px',
    textAlign: 'center',
    whiteSpace: 'nowrap',
    border: `1px solid ${ui.paper}`,
    outline: diff ? `3px solid ${ui.ink}` : 'none',
    outlineOffset: -3,
    fontSize: '0.82rem',
  };
}

/** The word in binary, with the fields the control unit reads (opcode, funct3, bit 30) marked. */
function WordBits({ word }) {
  const b = bin(word, 32);
  const mark = (i) => {
    const bit = 31 - i;
    if (bit <= 6) return 'opcode';
    if (bit >= 12 && bit <= 14) return 'funct3';
    if (bit === 30) return 'bit30';
    return null;
  };
  const col = { opcode: ui.accent, funct3: ui.blue, bit30: series[4] };
  return (
    <span className="fk-num" style={{ letterSpacing: '0.02em', wordBreak: 'break-all' }}>
      {b.split('').map((ch, i) => {
        const m = mark(i);
        return (
          <span key={i} style={{ color: m ? col[m] : ui.ink2, fontWeight: m ? 800 : 400, marginLeft: [1, 7, 12, 17, 20, 25].includes(i) ? 4 : 0 }}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}

export default function ControlTable() {
  const [sel, setSel] = useState(2); // lw
  const [cmp, setCmp] = useState(3); // sw
  const pick = (i) => {
    if (i === sel) return;
    setCmp(sel);
    setSel(i);
  };
  const A = CONTROL_ROWS[sel];
  const B = CONTROL_ROWS[cmp];
  const diff = cellDiff(A, B);
  const isDiff = (i, k) => (i === sel || i === cmp) && diff.includes(k);

  return (
    <FigureFrame
      title="The control unit is a lookup table"
      kind="interactive"
      hint="Click an instruction row, then another. The cells where the two rows differ get a black outline."
      caption="One row per kind of instruction, one column per control signal. Most rows differ in only a few columns: the same hardware does every instruction, and the control unit only flips a few switches."
      description={`Selected ${A.cls} (${A.example}), compared with ${B.cls} (${B.example}). They differ in ${diff.length} of ${CONTROL_COLUMNS.length} signals: ${diff.join(', ') || 'none'}. ${A.cls} row: ${CONTROL_COLUMNS.map((k) => `${k} ${controlCells(A)[k]}`).join(', ')}. A dash means not used.`}
      controls={
        <>
          <Readout label="Selected" value={A.cls} />
          <Readout label="Compared with" value={B.cls} />
          <Readout label="Signals that differ" value={`${diff.length} of ${CONTROL_COLUMNS.length}`} />
        </>
      }
    >
      <div style={{ overflowX: 'auto', padding: '10px 12px 4px' }}>
        <table style={{ borderCollapse: 'collapse', margin: '0 auto', fontSize: '0.85rem' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px 6px', fontSize: '0.78rem' }}>instruction</th>
              {CONTROL_COLUMNS.map((k) => (
                <th key={k} style={{ padding: '4px 4px', fontSize: '0.72rem', color: diff.includes(k) ? ui.ink : ui.ink2, whiteSpace: 'nowrap', fontWeight: 800 }}>
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CONTROL_ROWS.map((r, i) => {
              const cells = controlCells(r);
              const role = i === sel ? 'selected' : i === cmp ? 'compared' : null;
              return (
                <tr key={r.cls} style={{ background: role ? '#fff' : undefined }}>
                  <td style={{ padding: 2 }}>
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      aria-pressed={i === sel}
                      style={{
                        width: '100%', textAlign: 'left', cursor: 'pointer', padding: '4px 8px', borderRadius: 6, whiteSpace: 'nowrap',
                        border: `2px solid ${i === sel ? ui.accent : i === cmp ? ui.ink : '#dfc59a'}`, background: i === sel ? '#fde3c4' : '#fffaf0',
                        font: 'inherit', fontWeight: 800, color: ui.ink,
                      }}
                    >
                      {r.cls}
                      {role && <span style={{ fontWeight: 600, color: ui.ink2, fontSize: '0.72rem' }}> {role}</span>}
                    </button>
                  </td>
                  {CONTROL_COLUMNS.map((k) => (
                    <td key={k} style={cellStyle(cells[k], isDiff(i, k))}>
                      {SHORT[cells[k]] ?? cells[k]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="fk-panel" style={{ '--c': ui.accent }}>
        <p className="fk-panel__title">
          {A.example} = {hex32(A.word)}
        </p>
        <p>
          <WordBits word={A.word} />
        </p>
        <p className="fk-panel__meta">
          The control unit reads the <b style={{ color: ui.accent }}>opcode</b> (bits 6 to 0), <b style={{ color: ui.blue }}>funct3</b> (bits 14 to 12) and <b style={{ color: series[4] }}>bit 30</b>. {A.cls} and {B.cls} differ in {diff.length === 0 ? 'nothing' : diff.join(', ')}. A hatched dash means the signal is not used.
        </p>
      </div>
    </FigureFrame>
  );
}
