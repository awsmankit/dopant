import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { DATAFLOWS } from './systolicModel.js';
import { useNarrow } from './useNarrow.js';

// The same C = A x B on three 3 x 3 arrays that pin a different matrix. Clicking a PE explains what it
// keeps, what flows past it, and where the results leave.

const P = 3;
const COL = { A: ui.blue, B: ui.ok, C: '#8e1f6b' };
const sub = (i, j) => `${i}${j}`;

function explainPE(df, i, j) {
  if (df.id === 'ws')
    return `Weight stationary, PE(${i},${j}) keeps B[${i}][${j}] for the whole tile. A[m][${i}] for every input row m flows past it from the left, and the partial sum of C[m][${j}] comes from above, gains A[m][${i}] × B[${i}][${j}], and moves down.`;
  if (df.id === 'os')
    return `Output stationary, PE(${i},${j}) keeps the running sum of C[${i}][${j}] until it is finished. A[${i}][k] streams in from the left and B[k][${j}] from above, one k per cycle; the sum is read out once at the end.`;
  return `Input stationary, PE(${i},${j}) keeps A[${i}][${j}]. B[${j}][n] for every output column n streams down past it, and the partial sum of C[${i}][n] flows right, gaining A[${i}][${j}] × B[${j}][n].`;
}

const SUMMARY = {
  ws: { once: 'B: each weight read from the buffer once per tile, then reused for every input row.', stream: 'A streams in from the left and C partial sums stream out of the bottom. Each A value read from the buffer feeds 3 MACs as it passes along a row.' },
  os: { once: 'C: each output is accumulated in place and written once; partial sums are never read back.', stream: 'A streams in from the left and B from the top. Each value read from the buffer feeds 3 MACs as it passes along a row or column.' },
  is: { once: 'A: each input value read from the buffer once per tile, then reused for every weight column.', stream: 'B streams in from the top and C partial sums stream out of the right edge, each B value feeding 3 MACs down a column.' },
};

function Panel({ df, x0, y0, cell, sel, onSel, reduced }) {
  const g = P * cell;
  const stillCol = COL[df.still];
  const arrows = [];
  // inputs from the left (A rows) or top (B columns); outputs out of bottom or right
  const edgeArrow = (edge, color, label, key, out = false) => {
    for (let n = 0; n < P; n++) {
      const off = n * cell + cell / 2;
      let x1, y1, x2, y2;
      if (edge === 'left') [x1, y1, x2, y2] = [x0 - 34, y0 + off, x0 - 4, y0 + off];
      if (edge === 'top') [x1, y1, x2, y2] = [x0 + off, y0 - 34, x0 + off, y0 - 4];
      if (edge === 'bottom') [x1, y1, x2, y2] = [x0 + off, y0 + g + 4, x0 + off, y0 + g + 34];
      if (edge === 'right') [x1, y1, x2, y2] = [x0 + g + 4, y0 + off, x0 + g + 34, y0 + off];
      const through = edge === 'left' || edge === 'right' ? `M${x0 - 34},${y0 + off} L${x0 + g + 34},${y0 + off}` : `M${x0 + off},${y0 - 34} L${x0 + off},${y0 + g + 34}`;
      arrows.push(
        <g key={`${key}${n}`}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2.5" markerEnd={`url(#df-${key})`} />
          {!reduced && !out && (
            <circle r="3.5" fill={color}>
              <animateMotion dur="2.4s" repeatCount="indefinite" begin={`${n * 0.35}s`} path={through} />
            </circle>
          )}
        </g>,
      );
    }
    const lx = edge === 'left' ? x0 - 40 : edge === 'right' ? x0 + g + 40 : x0 + g / 2;
    const ly = edge === 'top' ? y0 - 40 : edge === 'bottom' ? y0 + g + 50 : y0 - 8;
    arrows.push(
      <text key={`${key}lbl`} x={lx} y={ly} textAnchor={edge === 'left' ? 'start' : edge === 'right' ? 'end' : 'middle'} fontSize="12" fontWeight="800" fill={color}>
        {label}
      </text>,
    );
  };
  if (df.id === 'ws') {
    edgeArrow('left', COL.A, 'A in', 'A');
    edgeArrow('bottom', COL.C, 'C out', 'C', true);
  } else if (df.id === 'os') {
    edgeArrow('left', COL.A, 'A in', 'A');
    edgeArrow('top', COL.B, 'B in', 'B');
  } else {
    edgeArrow('top', COL.B, 'B in', 'B');
    edgeArrow('right', COL.C, 'C out', 'C', true);
  }
  return (
    <g>
      <text x={x0 + g / 2} y={y0 - 58} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>
        {df.name.toLowerCase()}
      </text>
      <text x={x0 + g / 2} y={y0 + g + (df.id === 'ws' ? 70 : 30)} textAnchor="middle" fontSize="12" fontWeight="700" fill={stillCol}>
        keeps {df.stillName} still
      </text>
      {Array.from({ length: P }, (_, i) =>
        Array.from({ length: P }, (_, j) => {
          const on = sel && sel.df === df.id && sel.i === i && sel.j === j;
          return (
            <g
              key={sub(i, j)}
              tabIndex={0}
              role="button"
              aria-label={`${df.name} PE(${i},${j})`}
              aria-pressed={on}
              style={{ cursor: 'pointer' }}
              onClick={() => onSel({ df: df.id, i, j })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSel({ df: df.id, i, j });
                }
              }}
              className="fk-drag"
            >
              <rect x={x0 + j * cell + 2} y={y0 + i * cell + 2} width={cell - 4} height={cell - 4} rx="6" fill={stillCol} opacity={on ? 1 : 0.82} stroke={on ? ui.accent : '#fff'} strokeWidth={on ? 4 : 1.5} />
              <text x={x0 + j * cell + cell / 2} y={y0 + i * cell + cell / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>
                {df.still}
                <tspan fontSize="9.5" dy="3">
                  {sub(i, j)}
                </tspan>
              </text>
            </g>
          );
        }),
      )}
      {arrows}
    </g>
  );
}

export default function DataflowComparison() {
  const [sel, setSel] = useState({ df: 'ws', i: 1, j: 2 });
  const narrow = useNarrow(760);
  const reduced = useReducedMotion();
  const cell = 44;
  const g = P * cell;
  const pw = g + 110;
  const W = narrow ? pw + 20 : 3 * pw + 20;
  const H = narrow ? 3 * 290 : 300;
  const pos = (k) => (narrow ? [10 + 55, 80 + k * 290] : [10 + 55 + k * pw, 80]);
  const df = DATAFLOWS.find((d) => d.id === sel.df);

  return (
    <FigureFrame
      title="Three dataflows for the same matrix multiply"
      kind="diagram"
      hint="Click any PE to see what it keeps, what flows past it and where its results go."
      caption="A square grid of MACs can pin any one of the three matrices. Whatever stays still is read from the buffer once per tile; the other two stream through the edges, each value reused by every PE it passes. That choice sets which buffer is read how often."
      description={`Three 3 by 3 arrays computing C = A × B. Weight stationary keeps B in the PEs, streams A in from the left, and sends C partial sums out of the bottom. Output stationary keeps C in the PEs while A streams from the left and B from the top. Input stationary keeps A in the PEs, streams B from the top, and sends C partial sums out of the right. Selected: ${explainPE(df, sel.i, sel.j)}`}
      controls={
        <div style={{ display: 'grid', gap: 8, width: '100%' }}>
          <p style={{ margin: 0, fontSize: '0.95rem' }} aria-live="polite">
            {explainPE(df, sel.i, sel.j)}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
            {DATAFLOWS.map((d) => (
              <div key={d.id} className="fk-readout" style={{ borderColor: d.id === sel.df ? ui.accent : undefined }}>
                <span className="fk-readout__label">{d.name}</span>
                <span style={{ fontSize: '0.85rem' }}>
                  <strong>Read once per tile:</strong> {SUMMARY[d.id].once}
                </span>
                <span style={{ fontSize: '0.85rem' }}>
                  <strong>Streamed:</strong> {SUMMARY[d.id].stream}
                </span>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: narrow ? 420 : 900, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Weight-, output- and input-stationary arrays side by side">
        <defs>
          {Object.entries(COL).map(([k, c]) => (
            <marker key={k} id={`df-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {DATAFLOWS.map((d, k) => {
          const [x0, y0] = pos(k);
          return <Panel key={d.id} df={d} x0={x0} y0={y0} cell={cell} sel={sel} onSel={setSel} reduced={reduced} />;
        })}
      </svg>
    </FigureFrame>
  );
}
