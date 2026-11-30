import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { COST_ITEMS } from './tapeoutModel.js';

// Sort a chip project's bills into two bins: paid once per design (NRE) or paid for every chip made.
// Click a bill, then click the bin it belongs in. Each placed bill turns green or red and says why.

const BINS = [
  { id: 'nre', title: 'Once per design', sub: 'NRE: the same for 1 chip or 1 million', color: ui.accent },
  { id: 'unit', title: 'Every chip', sub: 'unit cost: grows with volume', color: ui.blue },
];

const card = (on, placed, ok) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  minHeight: 36,
  padding: '6px 12px',
  margin: 4,
  borderRadius: 10,
  font: 'inherit',
  fontSize: '0.95rem',
  fontWeight: 700,
  cursor: 'pointer',
  color: ui.ink,
  background: placed ? (ok ? '#e3f0e6' : '#fbe7e2') : '#fffaf0',
  border: `2px ${placed ? 'solid' : 'dashed'} ${on ? ui.accent : placed ? (ok ? ui.ok : ui.bad) : '#c9a877'}`,
  boxShadow: on ? `0 0 0 3px ${ui.accentSoft}55` : 'none',
});

export default function CostSort() {
  const [where, setWhere] = useState({});
  const [sel, setSel] = useState(COST_ITEMS[0].id);
  const [last, setLast] = useState(null);

  const place = (bin) => {
    if (!sel) return;
    setWhere((w) => ({ ...w, [sel]: bin }));
    setLast(sel);
    const next = COST_ITEMS.find((c) => c.id !== sel && !where[c.id]);
    setSel(next ? next.id : null);
  };
  const pool = COST_ITEMS.filter((c) => !where[c.id]);
  const right = COST_ITEMS.filter((c) => where[c.id] === c.kind).length;
  const placed = Object.keys(where).length;
  const lastItem = COST_ITEMS.find((c) => c.id === last);

  const renderCard = (c) => {
    const isPlaced = Boolean(where[c.id]);
    const ok = where[c.id] === c.kind;
    return (
      <button
        key={c.id}
        type="button"
        style={card(sel === c.id, isPlaced, ok)}
        aria-pressed={sel === c.id}
        aria-label={`${c.name}${isPlaced ? (ok ? ', placed correctly' : ', placed in the wrong bin') : ''}`}
        onClick={() => setSel(c.id)}
      >
        {isPlaced && <span aria-hidden="true" style={{ color: ok ? ui.ok : ui.bad }}>{ok ? '✓' : '✗'}</span>}
        {c.name}
      </button>
    );
  };

  return (
    <FigureFrame
      title="Paid once, or paid per chip?"
      kind="interactive"
      hint="Click a bill, then click the bin it belongs in. Click a placed bill to move it."
      caption="Non-recurring engineering (NRE) is paid once per design: people, tools, licences and masks. Unit cost is paid again for every chip. At low volume NRE dominates; at high volume unit cost does."
      description={`Nine bills to sort. Once per design: ${COST_ITEMS.filter((c) => c.kind === 'nre').map((c) => c.name).join(', ')}. Every chip: ${COST_ITEMS.filter((c) => c.kind === 'unit').map((c) => c.name).join(', ')}. ${placed} placed, ${right} correct.`}
      controls={
        <Button onClick={() => { setWhere({}); setSel(COST_ITEMS[0].id); setLast(null); }}>Start again</Button>
      }
    >
      <div style={{ padding: '8px 10px' }}>
        <div style={{ minHeight: 48, textAlign: 'center' }} aria-label="Bills not yet sorted">
          {pool.length ? pool.map(renderCard) : <p style={{ margin: 8, fontWeight: 800, color: right === COST_ITEMS.length ? ui.ok : ui.ink }}>{right} of {COST_ITEMS.length} correct{right === COST_ITEMS.length ? '. Well sorted.' : '. Click a red bill to move it.'}</p>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
          {BINS.map((b) => (
            <div key={b.id} style={{ flex: '1 1 240px', border: `2.5px solid ${b.color}`, borderRadius: 14, background: '#fffaf0', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => place(b.id)}
                disabled={!sel}
                aria-label={`Put the selected bill in: ${b.title}`}
                style={{ display: 'block', width: '100%', padding: '8px 12px', border: 0, background: b.color, color: '#fff', font: 'inherit', textAlign: 'left', cursor: sel ? 'pointer' : 'default' }}
              >
                <span style={{ display: 'block', fontWeight: 800, fontSize: '1.02rem' }}>{b.title} {sel ? '⤵' : ''}</span>
                <span style={{ display: 'block', fontSize: '0.85rem' }}>{b.sub}</span>
              </button>
              <div style={{ minHeight: 70, padding: 6 }}>{COST_ITEMS.filter((c) => where[c.id] === b.id).map(renderCard)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className={`fk-panel${lastItem ? (where[lastItem.id] === lastItem.kind ? ' fk-panel--ok' : ' fk-panel--bad') : ''}`} aria-live="polite">
        {lastItem ? (
          <>
            <p className="fk-panel__title">
              {lastItem.name}: {lastItem.kind === 'nre' ? 'once per design' : 'every chip'}
              {where[lastItem.id] === lastItem.kind ? '' : ' (not where you put it)'}
            </p>
            <p>{lastItem.why}</p>
          </>
        ) : (
          <p>Selected: {COST_ITEMS.find((c) => c.id === sel)?.name}. Now click a bin.</p>
        )}
      </div>
    </FigureFrame>
  );
}
