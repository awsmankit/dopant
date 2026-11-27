import { ui } from '../kit/theme.js';

// A x B = C as three small grids, for figures that show a matrix product alongside a drawing.
// C cells: { value, done } — unfinished partial sums are shown faint.
const cell = (bg, color, strong) => ({
  minWidth: 30,
  height: 28,
  display: 'grid',
  placeItems: 'center',
  borderRadius: 6,
  fontFamily: 'var(--mono)',
  fontWeight: strong ? 800 : 600,
  fontSize: '0.95rem',
  background: bg,
  color,
  transition: 'background 200ms, color 200ms',
});

function Grid({ name, rows, render }) {
  return (
    <div style={{ display: 'grid', gap: 3, justifyItems: 'center' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${rows[0].length}, auto)`, gap: 3, padding: 4, border: `1.5px solid ${ui.ink2}`, borderRadius: 8 }}>
        {rows.flatMap((r, i) => r.map((v, j) => <div key={`${i}${j}`}>{render(v, i, j)}</div>))}
      </div>
      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: ui.ink2 }}>{name}</span>
    </div>
  );
}

export default function MatrixTriplet({ A, B, C, highlightA, highlightB, colA = ui.blue, colB = ui.ok }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }} aria-label="Matrices A times B equals C">
      <Grid name="A" rows={A} render={(v, i, k) => <div style={cell(highlightA?.(i, k) ? colA : '#e6eefc', highlightA?.(i, k) ? '#fff' : colA, true)}>{v}</div>} />
      <span style={{ fontWeight: 800 }}>×</span>
      <Grid name="B" rows={B} render={(v, k, j) => <div style={cell(highlightB?.(k, j) ? colB : '#e3f2e8', highlightB?.(k, j) ? '#fff' : colB, true)}>{v}</div>} />
      <span style={{ fontWeight: 800 }}>=</span>
      <Grid name="C (fills in)" rows={C} render={(c) => <div style={cell(c.done ? '#dff1e5' : '#f6ecd9', c.done ? ui.ok : '#a08a6e', c.done)}>{c.value}</div>} />
    </div>
  );
}
