import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { ROLES, ROLE_BY_ID, FLOWS, inputsOf, outputsOf, arrowPoints, chapterLabel } from './careerModel.js';

// Aha: a chip team is a chain of hand-offs. Click a role and the arrows show what it takes in and what
// it hands on; three of the eight (starred) start from work an AI engineer already does.

const W = 400;
const H = 394;
const IN = ui.blue;
const OUT = ui.accent;

function press(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function ChipTeamMap() {
  const [sel, setSel] = useState('arch');
  const role = ROLE_BY_ID[sel];
  const flows = FLOWS.filter((f) => f.from === sel || f.to === sel);
  const linked = new Set(flows.flatMap((f) => [f.from, f.to]));
  const pairOffset = (f) => (FLOWS.some((g) => g.from === f.to && g.to === f.from) ? 7 : 0);
  const pts = (f) => arrowPoints(ROLE_BY_ID[f.from].box, ROLE_BY_ID[f.to].box, pairOffset(f), f.via).map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <FigureFrame
      title="Eight jobs, one chip"
      kind="interactive"
      hint="Click any role. Blue arrows are what it takes in, orange arrows what it hands on."
      caption="Every role works from someone else's output. The starred roles start from work an AI engineer already does: models, measurements and tests."
      illustrative="a simplified team. Real companies split, merge and name these jobs differently, and add analog, packaging and tool-flow teams."
      description={`A map of eight roles. Hardware, top to bottom: architecture and performance modelling; RTL design beside design verification; physical design beside DFT; a tape-out line; silicon validation. Software, alongside for the whole project: ML compiler and kernels, firmware and drivers. Selected: ${role.name}. Takes in: ${inputsOf(sel).join('; ')}. Hands on: ${outputsOf(sel).join('; ')}.`}
    >
      <svg className="fk-svg" style={{ maxWidth: 540, margin: "0 auto" }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The roles on a chip team; each one is a button">
        <defs>
          {[['in', IN], ['out', OUT], ['dim', '#cdb48c']].map(([k, c]) => (
            <marker key={k} id={`ctm-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={c} />
            </marker>
          ))}
        </defs>
        <text x="8" y="26" fontSize="13" fontWeight="800" fill={ui.ink2}>HARDWARE (time runs down)</text>
        <text x="300" y="26" fontSize="13" fontWeight="800" fill={ui.ink2}>SOFTWARE</text>
        <line x1="4" x2="276" y1="290" y2="290" stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
        <text x="4" y="285" fontSize="12.5" fontWeight="700" fill={ui.bad}>tape-out</text>

        {/* The main hardware chain, always visible but faint. */}
        {FLOWS.filter((f) => f.main && !(f.from === sel || f.to === sel)).map((f) => (
          <polyline key={`${f.from}-${f.to}`} points={pts(f)} fill="none" stroke="#cdb48c" strokeWidth="1.5" markerEnd="url(#ctm-dim)" />
        ))}

        {ROLES.map((r) => {
          const on = r.id === sel;
          const near = linked.has(r.id) && !on;
          const { x, y, w, h } = r.box;
          const cy = y + h / 2 - (r.lines.length - 1) * 8;
          return (
            <g key={r.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${r.name}${r.entry ? ', a first door for AI engineers' : ''}`} onClick={() => setSel(r.id)} onKeyDown={press(() => setSel(r.id))} style={{ cursor: 'pointer' }}>
              <rect x={x} y={y} width={w} height={h} rx="8" fill={on ? ui.ink : near ? '#fff6e6' : ui.paper} stroke={on ? ui.ink : near ? ui.accentSoft : ui.ink2} strokeWidth={on ? 2.5 : 1.4} style={{ transition: 'fill 200ms' }} />
              {r.lines.map((t, i) => (
                <text key={t} x={x + w / 2} y={cy + i * 16 + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={on ? '#fff' : ui.ink}>{t}</text>
              ))}
              {r.entry && (
                <text x={x + w - 6} y={y + 17} textAnchor="end" fontSize="16" fill={on ? '#ffd27a' : ui.accent} aria-hidden="true">★</text>
              )}
            </g>
          );
        })}

        {/* Arrows for the selected role, drawn on top. */}
        {flows.map((f) => {
          const into = f.to === sel;
          return <polyline key={`s-${f.from}-${f.to}`} points={pts(f)} fill="none" stroke={into ? IN : OUT} strokeWidth="2.5" strokeLinejoin="round" markerEnd={`url(#ctm-${into ? 'in' : 'out'})`} />;
        })}

        <text x="4" y="388" fontSize="12.5" fill={ui.ink2}><tspan fill={ui.accent} fontSize="15">★</tspan> a first door for AI engineers (next lesson)</text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{role.name}{role.entry ? ' ★' : ''}</p>
        <p><strong>Day to day:</strong> {role.day}</p>
        <p><strong style={{ color: IN }}>Takes in:</strong> {inputsOf(sel).join('; ')}.</p>
        <p><strong style={{ color: OUT }}>Hands on:</strong> {outputsOf(sel).join('; ')}.</p>
        <p className="fk-panel__meta">
          Chapters that prepare you:{' '}
          {role.chapters.map((id, i) => (
            <span key={id}>{i > 0 && ' · '}<a href={`#/chapter/${id}`}>{chapterLabel(id)}</a></span>
          ))}
        </p>
      </div>
    </FigureFrame>
  );
}
