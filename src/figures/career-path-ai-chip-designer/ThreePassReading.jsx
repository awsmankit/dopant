import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PASSES, QUESTIONS, CLAIM, claimStatus, wrapText } from './careerModel.js';

// Aha: a headline number from a paper is a claim, not a fact. Read in three passes, and ask six
// questions before you repeat it.

const W = 400;
const PASS_W = 128;
const CARD_Y = 86;
const Q_Y = 196;
const Q_W = 194;
const Q_H = 50;
const H = Q_Y + 3 * (Q_H + 8) + 2;

function press(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function ThreePassReading() {
  const [asked, setAsked] = useState(() => new Set());
  const [focus, setFocus] = useState({ kind: 'pass', id: 1 });
  const status = claimStatus(asked);
  const done = status.n === status.total;

  const ask = (id) => {
    setAsked((old) => new Set(old).add(id));
    setFocus({ kind: 'q', id });
  };
  const pass = focus.kind === 'pass' ? PASSES.find((p) => p.id === focus.id) : null;
  const q = focus.kind === 'q' ? QUESTIONS.find((x) => x.id === focus.id) : null;

  return (
    <FigureFrame
      title="Read a chip paper like a reviewer"
      kind="interactive"
      hint="Click a pass to see what it involves, then click each question to put it to the paper's headline claim."
      caption="Pass 1 tells you whether to read on. Before you repeat a paper's headline number, ask all six questions: the answers say what the number is true for."
      illustrative="the paper and its claim are made up; the three passes and their times are from Keshav, How to read a paper (2007)."
      description={`Three passes: ${PASSES.map((p) => `${p.name}, ${p.time}: ${p.does}`).join(' ')} Claim: ${CLAIM}. Questions asked: ${status.n} of ${status.total}. ${status.verdict}`}
      controls={
        <>
          <Readout label="Questions asked" value={`${status.n} of ${status.total}`} tone={done ? 'good' : status.n ? undefined : 'bad'} />
          <Button onClick={() => { setAsked(new Set()); setFocus({ kind: 'pass', id: 1 }); }}>Reset</Button>
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 540, margin: "0 auto" }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three reading passes, a paper's claim, and six questions">
        {PASSES.map((p, i) => {
          const x = 4 + i * (PASS_W + 4);
          const on = pass && pass.id === p.id;
          return (
            <g key={p.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${p.name}, ${p.time}`} onClick={() => setFocus({ kind: 'pass', id: p.id })} onKeyDown={press(() => setFocus({ kind: 'pass', id: p.id }))} style={{ cursor: 'pointer' }}>
              <path d={`M${x} 8 h${PASS_W - 12} l12 24 l-12 24 h-${PASS_W - 12} ${i ? 'l12 -24 z' : 'z'}`} fill={on ? ui.ink : ui.paper} stroke={ui.ink2} strokeWidth="1.4" />
              <text x={x + PASS_W / 2 + (i ? 4 : -2)} y="29" textAnchor="middle" fontSize="14" fontWeight="800" fill={on ? '#fff' : ui.ink}>{p.name}</text>
              <text x={x + PASS_W / 2 + (i ? 4 : -2)} y="46" textAnchor="middle" fontSize="12" fill={on ? '#fff' : ui.ink2}>{p.time}</text>
            </g>
          );
        })}

        {/* The paper's headline claim, stamped with how far it has been checked. */}
        <rect x="4" y={CARD_Y} width={W - 8} height="90" rx="6" fill="#fffdf8" stroke={ui.ink2} strokeWidth="1.3" />
        <text x="18" y={CARD_Y + 22} fontSize="11.5" fontWeight="700" fill={ui.ink2}>A PAPER SAYS:</text>
        <text x="18" y={CARD_Y + 52} fontSize="22" fontWeight="800" fill={ui.ink}>
          <tspan fill={done ? ui.ok : ui.accent}>10×</tspan> faster than a GPU
        </text>
        <text x="18" y={CARD_Y + 76} fontSize="12" fill={done ? ui.ok : ui.bad} fontWeight="700">{status.short}</text>
        <g transform={`translate(${W - 58} ${CARD_Y + 44}) rotate(-12)`}>
          <rect x="-44" y="-16" width="88" height="32" rx="5" fill="none" stroke={done ? ui.ok : ui.bad} strokeWidth="2.5" />
          <text textAnchor="middle" y="6" fontSize="14" fontWeight="800" fill={done ? ui.ok : ui.bad}>{done ? 'CHECKED' : `${status.total - status.n} OPEN`}</text>
        </g>

        {QUESTIONS.map((x, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const qx = 4 + col * (Q_W + 4);
          const qy = Q_Y + row * (Q_H + 8);
          const isAsked = asked.has(x.id);
          const on = q && q.id === x.id;
          const lines = wrapText(x.ask, 19);
          return (
            <g key={x.id} role="button" tabIndex={0} aria-pressed={isAsked} aria-label={`Ask: ${x.ask}`} onClick={() => ask(x.id)} onKeyDown={press(() => ask(x.id))} style={{ cursor: 'pointer' }}>
              <rect x={qx} y={qy} width={Q_W} height={Q_H} rx="8" fill={isAsked ? '#e7f0e9' : ui.paper} stroke={on ? ui.accent : isAsked ? ui.ok : ui.ink2} strokeWidth={on ? 2.5 : 1.3} />
              <circle cx={qx + 18} cy={qy + Q_H / 2} r="9" fill={isAsked ? ui.ok : 'none'} stroke={isAsked ? ui.ok : ui.accent} strokeWidth="2" />
              <text x={qx + 18} y={qy + Q_H / 2 + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={isAsked ? '#fff' : ui.accent}>{isAsked ? '✓' : '?'}</text>
              {lines.map((l, k) => (
                <text key={l} x={qx + 34} y={qy + Q_H / 2 + 5 - (lines.length - 1) * 8 + k * 16} fontSize="13" fontWeight="700" fill={ui.ink}>{l}</text>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': q ? ui.ok : ui.ink2 }}>
        {pass && (
          <>
            <p className="fk-panel__title">{pass.name}: {pass.time}</p>
            <p>{pass.does}</p>
          </>
        )}
        {q && (
          <>
            <p className="fk-panel__title">{q.ask}</p>
            <p>{q.why}</p>
            <p className="fk-panel__meta">{status.verdict}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
