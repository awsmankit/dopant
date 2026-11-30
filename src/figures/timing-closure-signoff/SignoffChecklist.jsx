import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { CHECKS, DEFECTS, runChecks } from './signoffModel.js';

// Aha: each signoff check looks at a different kind of truth (timing, voltage, wear, shapes,
// connections, electrical rules, logic, protection), so each catches its own mistakes and passing one
// says nothing about the others.

const tile = (fails, on) => ({
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: 9,
  border: `2px solid ${on ? ui.accent : fails ? ui.bad : ui.ok}`,
  background: fails ? '#fbe7e2' : '#eef5ee',
  cursor: 'pointer',
  font: 'inherit',
  color: ui.ink,
  minHeight: 44,
});

export default function SignoffChecklist() {
  const [defect, setDefect] = useState('open');
  const [check, setCheck] = useState('lvs');
  const results = runChecks(defect);
  const failing = results.filter((r) => r.fails);
  const shown = CHECKS.find((c) => c.id === check);
  const d = DEFECTS.find((x) => x.id === defect);

  return (
    <FigureFrame
      title="The signoff checklist"
      kind="interactive"
      hint="Plant one mistake in the finished design, then see which check turns red. Click a check to read what it asks."
      caption="Each check answers a different question, so each catches different mistakes. A layout with legal shapes (DRC clean) can still be wired wrong (LVS fails), and a correctly wired layout can still compute the wrong logic after a late edit (LEC fails). Tape-out needs every check clean, or a written waiver."
      illustrative="one planted mistake at a time; real designs fail several checks at once and each check has thousands of rules."
      description={`Planted mistake: ${d.label}. Checks that fail: ${failing.map((r) => r.label).join(', ') || 'none'}. All other checks pass. Selected check ${shown.label} (${shown.name}) asks: ${shown.asks}`}
    >
      <div style={{ padding: '10px 12px 4px' }}>
        <p style={{ margin: '0 0 6px', fontWeight: 800, fontSize: '0.92rem' }}>1. Plant a mistake</p>
        <div role="radiogroup" aria-label="Mistake to plant" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {DEFECTS.map((x) => {
            const on = x.id === defect;
            return (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => { setDefect(x.id); setCheck(x.caughtBy[0]); }}
                style={{ padding: '6px 10px', borderRadius: 999, border: `2px solid ${on ? ui.accent : ui.grid}`, background: on ? '#fde3cc' : '#fffaf0', cursor: 'pointer', font: 'inherit', fontSize: '0.85rem', color: ui.ink, minHeight: 36, textAlign: 'left' }}
              >
                {x.label}
              </button>
            );
          })}
        </div>
        <p style={{ margin: '12px 0 6px', fontWeight: 800, fontSize: '0.92rem' }}>2. Run every check</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
          {results.map((r) => (
            <button key={r.id} type="button" aria-pressed={r.id === check} onClick={() => setCheck(r.id)} style={tile(r.fails, r.id === check)}>
              <span style={{ display: 'block', fontWeight: 800 }}>
                <span style={{ color: r.fails ? ui.bad : ui.ok }}>{r.fails ? '✗' : '✓'}</span> {r.label}
              </span>
              <span style={{ display: 'block', fontSize: '0.78rem', color: ui.ink2 }}>{r.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={`fk-panel${results.find((r) => r.id === check)?.fails ? ' fk-panel--bad' : ' fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">{shown.label}: {shown.name}</p>
        <p>{shown.asks}</p>
        <p className="fk-panel__meta">
          {results.find((r) => r.id === check)?.fails ? `Fails: it catches “${d.label.toLowerCase()}”.` : `Passes: it cannot see “${d.label.toLowerCase()}”.`}
        </p>
      </div>
    </FigureFrame>
  );
}
