import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { FILTER, INPUT, pesUsing, rowStationary } from './systolicLessonsModel.js';

// Row stationary on a 3 x 3 set of PEs: a 3 x 3 filter over a 5 x 5 input gives a 3 x 3 output. PE(r, c)
// keeps filter row r and slides it along input row r + c; each PE column adds up into one output row.
// Clicking a PE shows its one-row job; clicking a row of the filter, input or output shows which PEs
// share it (across a PE row, along a diagonal, down a PE column).

const COL = { filter: ui.ok, input: ui.blue, output: '#8e1f6b' };
const RS = rowStationary();
const fmt = (v) => (v < 0 ? `−${-v}` : `${v}`);
const list = (a) => `[${a.map(fmt).join(', ')}]`;

function explain(sel) {
  if (sel.kind === 'pe') {
    const p = RS.pes[sel.r][sel.c];
    const colSums = RS.pes.map((row) => list(row[sel.c].psum)).join(' + ');
    return `PE(${sel.r + 1}, ${sel.c + 1}) keeps filter row ${p.filterRow + 1} ${list(FILTER[p.filterRow])} in its own registers and slides it along input row ${p.inputRow + 1} ${list(INPUT[p.inputRow])}, three multiply-adds per position, giving the partial sums ${list(p.psum)}. Its column adds ${colSums} = output row ${sel.c + 1} ${list(RS.output[sel.c])}.`;
  }
  const pes = pesUsing(sel.kind, sel.idx).map(([r, c]) => `PE(${r + 1}, ${c + 1})`);
  if (sel.kind === 'filter') return `Filter row ${sel.idx + 1} ${list(FILTER[sel.idx])} is loaded once and kept by the ${pes.length} PEs across PE row ${sel.idx + 1}: ${pes.join(', ')}. Each slides it along a different input row.`;
  if (sel.kind === 'input') return `Input row ${sel.idx + 1} ${list(INPUT[sel.idx])} is read once and used by ${pes.length === 1 ? 'one PE' : `${pes.length} PEs`} along a diagonal: ${pes.join(', ')}. Each multiplies it by a different filter row.`;
  const sums = RS.pes.map((row) => list(row[sel.idx].psum)).join(' + ');
  return `Output row ${sel.idx + 1} is the sum down PE column ${sel.idx + 1}: ${sums} = ${list(RS.output[sel.idx])}. The partial sums move one PE down and are added there, never going back to the buffer.`;
}

function Grid({ data, x, y, cell, kind, title, sel, onSel }) {
  const color = COL[kind];
  const rowOn = (i) =>
    (sel.kind === kind && sel.idx === i) ||
    (sel.kind === 'pe' && ((kind === 'filter' && sel.r === i) || (kind === 'input' && sel.r + sel.c === i) || (kind === 'output' && sel.c === i)));
  return (
    <g>
      <text x={x} y={y - 8} fontSize="12" fontWeight="800" fill={color}>
        {title}
      </text>
      {data.map((row, i) => {
        const on = rowOn(i);
        const pick = () => onSel({ kind, idx: i });
        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-pressed={sel.kind === kind && sel.idx === i}
            aria-label={`${title}, row ${i + 1}: ${row.map(fmt).join(', ')}`}
            onClick={pick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pick();
              }
            }}
            className="fk-drag"
            style={{ cursor: 'pointer' }}
          >
            {row.map((v, j) => (
              <g key={j}>
                <rect x={x + j * cell} y={y + i * cell} width={cell} height={cell} fill={on ? color : '#fff7e8'} fillOpacity={on ? 0.85 : 1} stroke={color} strokeOpacity="0.6" />
                <text x={x + j * cell + cell / 2} y={y + i * cell + cell / 2 + 4} textAnchor="middle" fontSize={cell > 22 ? 12 : 11} fontWeight="700" fill={on ? '#fff' : ui.ink}>
                  {fmt(v)}
                </text>
              </g>
            ))}
            <rect x={x - 2} y={y + i * cell} width={row.length * cell + 4} height={cell} fill="transparent" stroke={sel.kind === kind && sel.idx === i ? ui.accent : 'none'} strokeWidth="3" rx="3" />
          </g>
        );
      })}
    </g>
  );
}

export default function RowStationary() {
  const narrow = useNarrow();
  const [sel, setSel] = useState({ kind: 'pe', r: 1, c: 0 });
  const W = narrow ? 360 : 700;
  const g = narrow
    ? { f: [14, 44, 20], i: [100, 44, 20], o: [264, 44, 22], pe: [40, 196, 96], H: 512 }
    : { f: [16, 66, 26], i: [16, 186, 26], o: [604, 66, 28], pe: [240, 66, 92], H: 372 };
  const [px, py, pc] = g.pe;
  const lit = sel.kind === 'pe' ? [[sel.r, sel.c]] : pesUsing(sel.kind, sel.idx);
  const isLit = (r, c) => lit.some(([a, b]) => a === r && b === c);

  // Reuse arrows for a selected row: across (filter), diagonal (input), down (output).
  let reuse = null;
  if (sel.kind === 'filter') {
    const y = py + sel.idx * pc + pc - 10;
    reuse = <line x1={px + 12} x2={px + 3 * pc - 12} y1={y} y2={y} stroke={COL.filter} strokeWidth="3" markerEnd="url(#rs-f)" />;
  } else if (sel.kind === 'output') {
    const x = px + sel.idx * pc + pc - 10;
    reuse = <line x1={x} x2={x} y1={py + 12} y2={py + 3 * pc - 12} stroke={COL.output} strokeWidth="3" markerEnd="url(#rs-o)" />;
  } else if (sel.kind === 'input' && lit.length > 1) {
    const [r0, c0] = lit[0];
    const [r1, c1] = lit[lit.length - 1];
    reuse = <line x1={px + c0 * pc + pc - 14} y1={py + r0 * pc + 14} x2={px + c1 * pc + 14} y2={py + r1 * pc + pc - 14} stroke={COL.input} strokeWidth="3" strokeDasharray="6 4" />;
  }

  return (
    <FigureFrame
      title="Row stationary: one filter row per PE"
      kind="interactive"
      hint="Click a PE to see its one-row job, or click a row of the filter, the input or the output to see which PEs share it."
      caption="Each PE keeps one filter row and slides it along one input row. Filter rows are reused across a PE row, input rows along a diagonal, and partial sums add up down each column into an output row, so all three kinds of data are reused inside the array."
      illustrative="one 3 × 3 filter on a 5 × 5 input with made-up values and one channel. Eyeriss maps many filters and channels at once onto a 14 × 12 PE array (Sze et al., 2017)."
      description={`A 3 by 3 filter slides over a 5 by 5 input to make a 3 by 3 output, computed by a 3 by 3 set of PEs. PE in row r and column c keeps filter row r and works on input row r + c − 1; column c adds into output row c. ${explain(sel)}`}
      controls={
        <p style={{ margin: 0, fontSize: '0.95rem' }} aria-live="polite">
          {explain(sel)}
        </p>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: W }} viewBox={`0 0 ${W} ${g.H}`} role="group" aria-label="Row-stationary mapping of a small convolution onto a 3 by 3 PE array">
        <defs>
          <marker id="rs-f" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={COL.filter} />
          </marker>
          <marker id="rs-o" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={COL.output} />
          </marker>
        </defs>
        <Grid data={FILTER} x={g.f[0]} y={g.f[1]} cell={g.f[2]} kind="filter" title="filter" sel={sel} onSel={setSel} />
        <Grid data={INPUT} x={g.i[0]} y={g.i[1]} cell={g.i[2]} kind="input" title="input" sel={sel} onSel={setSel} />
        <Grid data={RS.output} x={g.o[0]} y={g.o[1]} cell={g.o[2]} kind="output" title="output" sel={sel} onSel={setSel} />

        <text x={px + (3 * pc) / 2} y={py - 10} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.ink}>
          3 × 3 PEs
        </text>
        {[0, 1, 2].map((c) => (
          <text key={`oc${c}`} x={px + c * pc + pc / 2} y={py + 3 * pc + 16} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={COL.output}>
            ↓ out row {c + 1}
          </text>
        ))}
        {[0, 1, 2].map((r) => (
          <text key={`fr${r}`} x={px - 8} y={py + r * pc + pc / 2 + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={COL.filter}>
            F{r + 1}
          </text>
        ))}
        <g style={{ pointerEvents: 'none' }}>{reuse}</g>
        {RS.pes.map((row, r) =>
          row.map((p, c) => {
            const on = isLit(r, c);
            const chosen = sel.kind === 'pe' && sel.r === r && sel.c === c;
            const pick = () => setSel({ kind: 'pe', r, c });
            return (
              <g
                key={`${r}${c}`}
                role="button"
                tabIndex={0}
                aria-pressed={chosen}
                aria-label={`PE row ${r + 1}, column ${c + 1}: filter row ${r + 1} on input row ${p.inputRow + 1}`}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick();
                  }
                }}
                className="fk-drag"
                style={{ cursor: 'pointer' }}
              >
                <rect x={px + c * pc + 4} y={py + r * pc + 4} width={pc - 8} height={pc - 8} rx="9" fill={on ? '#fde2cf' : '#fff7e8'} fillOpacity={reuse ? 0.72 : 1} stroke={chosen ? ui.accent : on ? ui.accentSoft : ui.ink2} strokeWidth={chosen ? 3.5 : on ? 2.5 : 1.2} />
                <text x={px + c * pc + pc / 2} y={py + r * pc + pc / 2 - 8} textAnchor="middle" fontSize="13" fontWeight="800">
                  <tspan fill={COL.filter}>F{r + 1}</tspan>
                  <tspan fill={ui.ink2}> on </tspan>
                  <tspan fill={COL.input}>I{p.inputRow + 1}</tspan>
                </text>
                <text x={px + c * pc + pc / 2} y={py + r * pc + pc / 2 + 14} textAnchor="middle" fontSize="12" fontWeight="700" fill={COL.output}>
                  {p.psum.map(fmt).join('  ')}
                </text>
              </g>
            );
          }),
        )}
      </svg>
    </FigureFrame>
  );
}
