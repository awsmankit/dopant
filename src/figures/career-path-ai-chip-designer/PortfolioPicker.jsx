import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { PROJECTS, TARGETS, rankFor, wrapText, chapterLabel } from './careerModel.js';

// Aha: no single project proves every role. Pick your target role and the projects that prove it rise
// to the top; open one to see what a reviewer would check.

const W = 400;
const NAME_W = 160;
const COL = (W - NAME_W) / TARGETS.length;
const HEAD = 50;
const ROW = 40;
const H = HEAD + PROJECTS.length * ROW + 6;
const STRENGTH = ['no', 'some', 'strong'];

function press(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function PortfolioPicker() {
  const [target, setTarget] = useState('perf');
  const [projectId, setProjectId] = useState(null);
  const reduced = useReducedMotion();
  const ranked = rankFor(target);
  const t = TARGETS.find((x) => x.id === target);
  const project = PROJECTS.find((p) => p.id === (projectId ?? ranked[0].id));
  const colX = (i) => NAME_W + i * COL + COL / 2;

  const pickTarget = (id) => {
    setTarget(id);
    setProjectId(null);
  };

  return (
    <FigureFrame
      title="Pick the project that proves the role"
      kind="interactive"
      hint="Click a role at the top to sort the projects for it, then click a project to see what to build and what to show."
      caption="A full dot means the project shows the role's core skill; a ring means it shows some of it. Pick one or two projects with full dots in your column, and finish them."
      illustrative="how strongly each project proves each role is the course's judgement, not a survey of hiring teams."
      description={`Projects ranked for ${t.name}: ${ranked.map((p) => `${p.name} (${STRENGTH[p.proves[target]]})`).join('; ')}. Selected: ${project.name}. Build: ${project.build} Evidence: ${project.evidence}`}
    >
      <svg className="fk-svg" style={{ maxWidth: 540, margin: "0 auto" }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Projects against roles">
        <text x="4" y="22" fontSize="12.5" fontWeight="800" fill={ui.ink2}>PROJECT</text>
        <text x="4" y="38" fontSize="11" fill={ui.ink2}>sorted for your role →</text>
        {/* The chosen column, highlighted behind the header and the rows. */}
        <rect x={NAME_W + TARGETS.findIndex((x) => x.id === target) * COL + 1} y="2" width={COL - 2} height={H - 4} rx="6" fill="#fde2c4" stroke={ui.accent} strokeWidth="1.5" pointerEvents="none" style={{ transition: reduced ? 'none' : 'x 300ms' }} />
        {TARGETS.map((tg, i) => {
          const on = tg.id === target;
          return (
            <g key={tg.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`Sort for ${tg.name}`} onClick={() => pickTarget(tg.id)} onKeyDown={press(() => pickTarget(tg.id))} style={{ cursor: 'pointer' }}>
              <rect x={NAME_W + i * COL + 2} y="4" width={COL - 4} height={HEAD - 10} rx="5" fill={on ? ui.accent : ui.paper} stroke={on ? ui.accent : ui.ink2} strokeWidth="1.2" />
              {tg.label.map((l, k) => (
                <text key={l} x={colX(i)} y={20 + k * 14} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>{l}</text>
              ))}
            </g>
          );
        })}

        {ranked.map((p, row) => {
          const on = p.id === project.id;
          const lines = wrapText(p.name, 21);
          return (
            <g
              key={p.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${p.name}: ${STRENGTH[p.proves[target]]} evidence for ${t.name}`}
              onClick={() => setProjectId(p.id)}
              onKeyDown={press(() => setProjectId(p.id))}
              style={{ cursor: 'pointer', transform: `translateY(${HEAD + row * ROW}px)`, transition: reduced ? 'none' : 'transform 450ms cubic-bezier(.5,0,.3,1)' }}
            >
              <rect x="2" y="2" width={W - 4} height={ROW - 4} rx="6" fill={on ? ui.ink : row % 2 ? '#d9b984' : 'transparent'} fillOpacity={on ? 0.92 : 0.25} />
              {lines.map((l, k) => (
                <text key={l} x="10" y={ROW / 2 + 5 - (lines.length - 1) * 7 + k * 14} fontSize="12.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>{l}</text>
              ))}
              {TARGETS.map((tg, i) => {
                const s = p.proves[tg.id];
                const c = tg.id === target ? ui.accent : on ? '#fff' : ui.ink;
                return s === 2 ? (
                  <circle key={tg.id} cx={colX(i)} cy={ROW / 2} r="8.5" fill={c} />
                ) : s === 1 ? (
                  <circle key={tg.id} cx={colX(i)} cy={ROW / 2} r="7" fill="none" stroke={c} strokeWidth="2.2" />
                ) : (
                  <circle key={tg.id} cx={colX(i)} cy={ROW / 2} r="2" fill={on ? '#fff' : '#c9b28c'} />
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': project.proves[target] === 2 ? ui.ok : ui.accent }}>
        <p className="fk-panel__title">{project.name}</p>
        <p><strong>Build:</strong> {project.build}</p>
        <p><strong>Show a reviewer:</strong> {project.evidence}</p>
        <p className="fk-panel__meta">
          {STRENGTH[project.proves[target]].replace(/^./, (c) => c.toUpperCase())} evidence for {t.name}.
          {project.chapters.length > 0 && (
            <>
              {' '}Start from:{' '}
              {project.chapters.map((id, i) => (
                <span key={id}>{i > 0 && ' · '}<a href={`#/chapter/${id}`}>{chapterLabel(id)}</a></span>
              ))}
            </>
          )}
        </p>
      </div>
    </FigureFrame>
  );
}
