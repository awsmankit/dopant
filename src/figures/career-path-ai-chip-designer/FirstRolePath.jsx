import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PATHS, pathCounts, chapterLabel } from './careerModel.js';

// Aha: the three first doors begin with a third of the path already walked, and the rest is chapters
// you have read. Physical design, for contrast, starts almost from zero.

const W = 400;
const DOOR_W = 94;
const STONE0 = 138;
const STEP = 40;
const MAX = Math.max(...PATHS.map((p) => p.steps.length));
const H = STONE0 + MAX * STEP + 46;
const X = 30;

function press(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function FirstRolePath() {
  const [pathId, setPathId] = useState('perf');
  const [stone, setStone] = useState(null);
  const path = PATHS.find((p) => p.id === pathId);
  const counts = pathCounts(path);
  const step = stone === null ? null : path.steps[stone];
  const lastHave = counts.have - 1;
  const yOf = (i) => STONE0 + i * STEP;
  const yEnd = yOf(path.steps.length) + 4;

  const pickPath = (id) => {
    setPathId(id);
    setStone(null);
  };

  return (
    <FigureFrame
      title="From AI engineer to a first role"
      kind="interactive"
      hint="Pick a door at the top, then click any stepping stone on the path."
      caption="Green stones are skills an AI engineer usually brings; orange ones are what to add, mostly chapters you have read. The three first doors start a third of the way along. Physical design starts near zero."
      illustrative="which skills count as already known is the course's judgement for a typical AI engineer; yours may differ."
      description={`Four paths from AI engineer. Selected: ${path.name}, ${counts.have} of ${counts.total} steps already known. Steps: ${path.steps.map((s) => `${s.skill}${s.have ? ' (already have)' : s.chapter ? ` (chapter: ${chapterLabel(s.chapter)})` : ' (outside tool)'}`).join('; ')}.`}
      controls={
        <>
          <Readout label="Already have" value={`${counts.have} of ${counts.total} steps`} tone={path.first ? 'good' : 'bad'} />
          <Readout label="To add" value={`${counts.add} steps`} />
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 540, margin: "0 auto" }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Doors to four roles, and the path to the selected one">
        {PATHS.map((p, i) => {
          const on = p.id === pathId;
          const x = 4 + i * (DOOR_W + 4);
          return (
            <g key={p.id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${p.name}${p.first ? ', a first door' : ', a later door'}`} onClick={() => pickPath(p.id)} onKeyDown={press(() => pickPath(p.id))} style={{ cursor: 'pointer' }}>
              <rect x={x} y="6" width={DOOR_W} height="54" rx="8" fill={on ? ui.ink : ui.paper} stroke={p.first ? ui.ink2 : '#a8916f'} strokeWidth={on ? 2.5 : 1.4} strokeDasharray={p.first ? undefined : '5 3'} />
              {p.door.map((t, k) => (
                <text key={t} x={x + DOOR_W / 2} y={28 + k * 16} textAnchor="middle" fontSize="13" fontWeight="700" fill={on ? '#fff' : ui.ink}>{t}</text>
              ))}
              <text x={x + DOOR_W / 2} y="74" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={p.first ? ui.ok : ui.ink2}>{p.first ? 'first door' : 'later door'}</text>
            </g>
          );
        })}

        {/* Start */}
        <rect x="6" y="88" width="168" height="26" rx="13" fill={ui.ok} />
        <text x="90" y="106" textAnchor="middle" fontSize="13.5" fontWeight="800" fill="#fff">You: AI engineer</text>

        {/* The path: solid green through what you have, dashed orange after. */}
        <line x1={X} x2={X} y1="114" y2={yOf(lastHave)} stroke={ui.ok} strokeWidth="4" />
        <line x1={X} x2={X} y1={yOf(Math.max(lastHave, 0))} y2={yEnd} stroke={ui.accent} strokeWidth="3" strokeDasharray="6 5" />

        {path.steps.map((s, i) => {
          const y = yOf(i);
          const on = stone === i;
          const sub = s.have ? 'you have this' : s.chapter ? chapterLabel(s.chapter) : 'outside tool: see the tools lesson';
          return (
            <g key={s.skill} role="button" tabIndex={0} aria-pressed={on} aria-label={`${s.skill}: ${sub}`} onClick={() => setStone(i)} onKeyDown={press(() => setStone(i))} style={{ cursor: 'pointer' }}>
              <rect x="4" y={y - 18} width={W - 8} height="36" rx="6" fill={on ? '#fff3df' : 'transparent'} />
              <circle cx={X} cy={y} r="11" fill={s.have ? ui.ok : ui.paper} stroke={s.have ? ui.ok : ui.accent} strokeWidth="2.5" />
              <text x={X} y={y + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={s.have ? '#fff' : ui.accent}>{s.have ? '✓' : i - lastHave}</text>
              {on && <circle cx={X} cy={y} r="15" fill="none" stroke={ui.accent} strokeWidth="2" />}
              <text x={X + 22} y={y - 2} fontSize="13.5" fontWeight="700" fill={ui.ink}>{s.skill}</text>
              <text x={X + 22} y={y + 13} fontSize="11.5" fill={s.have ? ui.ok : s.chapter ? ui.link : ui.ink2}>{sub}</text>
            </g>
          );
        })}

        {/* Destination */}
        <rect x="6" y={yEnd} width={W - 12} height="30" rx="8" fill={path.first ? ui.accent : '#a8916f'} />
        <text x={W / 2} y={yEnd + 20} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">First role: {path.name}</text>
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': step ? (step.have ? ui.ok : ui.accent) : path.first ? ui.ok : '#a8916f' }}>
        {step ? (
          <>
            <p className="fk-panel__title">{step.skill}</p>
            <p>
              {step.have && 'An AI engineer usually brings this already. Show it in a project rather than claiming it.'}
              {step.chapter && <>Taught in <a href={`#/chapter/${step.chapter}`}>{chapterLabel(step.chapter)}</a>. Reread it with this role in mind, then use it in a project.</>}
              {step.tool && 'Not a chapter: learn it by using it on a project. The open tools lesson below lists where to find it.'}
            </p>
          </>
        ) : (
          <>
            <p className="fk-panel__title">{path.name}: why {path.first ? 'it is a first door' : 'it comes later'}</p>
            <p>{path.why}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
