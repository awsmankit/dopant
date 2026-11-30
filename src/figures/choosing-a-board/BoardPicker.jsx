import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { NEEDS, PICK_BOARDS, PICK_NAMES, fitFor } from './boardModel.js';

// Click the needs of a project; each board card lights up, dims to "maybe" or greys out, and lists the
// reason for every need it does not fully meet.

const TONE = {
  yes: { border: ui.ok, bg: '#eef6ee', label: 'Fits' },
  maybe: { border: '#b38600', bg: '#fbf3dc', label: 'Fits, with a catch' },
  no: { border: '#b9a98f', bg: '#efe6d6', label: 'Does not fit' },
};
const MARK = { yes: '✓', maybe: '~', no: '✗' };

export default function BoardPicker() {
  const [needs, setNeeds] = useState(['radio', 'battery']);
  const toggle = (id) => setNeeds((n) => (n.includes(id) ? n.filter((x) => x !== id) : [...n, id]));
  const fits = PICK_BOARDS.map((b) => ({ b, ...fitFor(b, needs) }));
  const winners = fits.filter((f) => f.verdict === 'yes').map((f) => PICK_NAMES[f.b]);

  return (
    <FigureFrame
      title="Pick the needs, the boards answer"
      kind="interactive"
      hint="Click the needs of your project; click again to drop one."
      caption="Start from the job, not the board. A microcontroller wins on battery life, timing and simplicity; a Raspberry Pi wins when you need Linux, a camera or a screen. Many projects use both: the Pi thinks, a microcontroller drives the pins."
      illustrative="The verdicts are a summary of the datasheet facts in the reasons; Pico covers Pico, Pico W, Pico 2 and Pico 2 W."
      description={`Needs: ${needs.length ? needs.map((n) => NEEDS.find((x) => x.id === n).label).join(', ') : 'none'}. ${fits.map((f) => `${PICK_NAMES[f.b]}: ${TONE[f.verdict].label}`).join('; ')}.`}
    >
      <div style={{ padding: '12px 14px 4px' }}>
        <p style={{ margin: '0 0 8px', fontWeight: 700, color: ui.ink2, fontSize: '0.9rem' }}>The project needs:</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {NEEDS.map((n) => {
            const on = needs.includes(n.id);
            return (
              <button
                key={n.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(n.id)}
                style={{
                  minHeight: 36,
                  padding: '6px 12px',
                  borderRadius: 18,
                  border: `2px solid ${on ? ui.accent : '#dfc59a'}`,
                  background: on ? ui.accent : '#fffaf0',
                  color: on ? '#fff' : ui.ink,
                  fontWeight: on ? 800 : 600,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                }}
              >
                {on ? '✓ ' : '+ '}
                {n.label}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, padding: '12px 14px' }} aria-live="polite">
        {fits.map((f) => {
          const t = TONE[f.verdict];
          return (
            <div
              key={f.b}
              style={{
                border: `3px solid ${t.border}`,
                background: t.bg,
                borderRadius: 10,
                padding: '10px 12px',
                opacity: f.verdict === 'no' ? 0.72 : 1,
                minWidth: 0,
              }}
            >
              <p style={{ margin: 0, fontWeight: 800, fontSize: '1.02rem', color: ui.ink }}>{PICK_NAMES[f.b]}</p>
              <p style={{ margin: '2px 0 6px', fontWeight: 700, fontSize: '0.88rem', color: f.verdict === 'no' ? ui.ink2 : t.border }}>{t.label}</p>
              <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', fontSize: '0.86rem', lineHeight: 1.4, color: ui.ink }}>
                {f.reasons.map((r) => (
                  <li key={r.need} style={{ marginTop: 4 }}>
                    <b style={{ color: r.v === 'yes' ? ui.ok : r.v === 'maybe' ? '#8a6700' : ui.bad }} aria-label={r.v}>{MARK[r.v]}</b> {r.why}
                  </li>
                ))}
                {f.reasons.length === 0 && <li>Pick a need to see how it fits.</li>}
              </ul>
            </div>
          );
        })}
      </div>
      <div className={`fk-panel${winners.length ? ' fk-panel--ok' : ''}`} aria-live="polite">
        <p>
          {needs.length === 0
            ? 'With no needs picked, any board will do: start with the one that has the tutorials you want.'
            : winners.length
              ? `Clean fit: ${winners.join(' and ')}.`
              : 'No single board meets every need cleanly. Accept a catch, or split the job: a Pi for the heavy work and a microcontroller for the pins.'}
        </p>
      </div>
    </FigureFrame>
  );
}
