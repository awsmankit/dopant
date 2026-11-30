import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { materials, ui } from '../kit/theme.js';
import { CYCLE_WEEKS, FAB_STEPS, LOOP_STEPS, STATIONS, masksUsed, nextStation, visited } from './lithoModel.js';

// Left: the loop of five stations; the learner clicks the station that does the next step. Right: the
// cross-section of the wafer after each step.

const C = {
  silicon: materials.silicon.color,
  doped: '#4f8f6a',
  film: '#9b7b5a',
  resist: '#b5477a',
  exposed: '#e7a9c6',
  insulator: '#e3eef7',
  insulatorEdge: '#8fb0cf',
  chrome: '#3a3530',
  glass: '#d9e6ee',
  light: '#7b5cc4',
};

const RC = 150;
const RR = 98;
const stationPos = (i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / STATIONS.length;
  return { x: RC + RR * Math.cos(a), y: RC + RR * Math.sin(a) };
};

function Ring({ step, onPick, wrong }) {
  const next = nextStation(step);
  const done = visited(step);
  const current = LOOP_STEPS[step].station;
  return (
    <svg className="fk-svg" viewBox="0 0 300 300" style={{ flex: '1 1 240px', maxWidth: 320 }} role="group" aria-label="The fab loop: five stations">
      <circle cx={RC} cy={RC} r={RR} fill="none" stroke={ui.grid} strokeWidth="10" />
      {STATIONS.map((_, i) => {
        // arrowheads on the ring, half-way between stations, pointing clockwise
        const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / STATIONS.length;
        const x = RC + RR * Math.cos(a);
        const y = RC + RR * Math.sin(a);
        const deg = (a * 180) / Math.PI + 90;
        return <path key={i} d="M-6,-6 L6,0 L-6,6 Z" fill={ui.ink2} transform={`translate(${x} ${y}) rotate(${deg - 90})`} />;
      })}
      <text x={RC} y={RC - 14} textAnchor="middle" fontSize="13" fill={ui.ink2}>step</text>
      <text x={RC} y={RC + 8} textAnchor="middle" fontSize="22" fontWeight="700" fill={ui.ink}>{step} / {LOOP_STEPS.length - 1}</text>
      <text x={RC} y={RC + 28} textAnchor="middle" fontSize="12" fill={ui.ink2}>masks used: {masksUsed(step)}</text>
      {STATIONS.map((s, i) => {
        const p = stationPos(i);
        const isNext = s.id === next;
        const isCur = s.id === current;
        const isWrong = s.id === wrong;
        const pick = () => onPick(s.id);
        return (
          <g key={s.id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0}
            aria-label={`${s.label} station${isNext ? ', does the next step' : ''}`}
            style={{ cursor: 'pointer' }} onClick={pick}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
            {isNext && <circle r="42" fill={ui.accent} opacity="0.18" />}
            <circle r="34" fill={isCur ? '#fde6cf' : done.has(s.id) ? '#f6e7cc' : ui.paper}
              stroke={isWrong ? ui.bad : isNext ? ui.accent : ui.ink2} strokeWidth={isNext || isWrong ? 3.5 : 1.5} />
            <text y="-2" textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>{s.label}</text>
            <text y="14" textAnchor="middle" fontSize="10.5" fill={ui.ink2}>{s.short}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Cross-section geometry (user units)
const W = 420;
const SI = 176; // top of the silicon
const FILM = 20;
const RES = 16;
const L0 = 175; // the line's left and right edges
const L1 = 245;
const X0 = 20;
const X1 = 400;

function Section({ state: s }) {
  const filmTop = SI - FILM;
  const resTop = filmTop - RES;
  const labels = [];
  const lab = (y, text, color = ui.ink) => labels.push({ y, text, color });
  lab(SI + 34, 'silicon wafer', '#fff');
  if (s.film !== 'none') lab(filmTop + 14, s.film === 'line' ? 'film, now a line' : 'film');
  if (s.resist !== 'none') lab(resTop + 12, s.resist === 'exposed' ? 'resist (exposed: pale)' : 'photoresist');
  return (
    <svg className="fk-svg" viewBox={`0 0 ${W} 240`} style={{ flex: '1 1 320px', maxWidth: 560 }} role="img" aria-label="Cross-section of the wafer">
      <rect x={X0} y={SI} width={X1 - X0} height={60} fill={C.silicon} />
      {s.doped && (
        <>
          <rect x={60} y={SI} width={L0 - 60} height={22} rx="6" fill={C.doped} />
          <rect x={L1} y={SI} width={360 - L1} height={22} rx="6" fill={C.doped} />
          <text x={117} y={SI + 15} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">doped</text>
          <text x={302} y={SI + 15} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">doped</text>
        </>
      )}
      {s.insulator === 'bumpy' && (
        <path d={`M${X0},${SI} L${X0},${filmTop - 4} L${L0 - 22},${filmTop - 4} L${L0 - 6},${filmTop - 26} L${L1 + 6},${filmTop - 26} L${L1 + 22},${filmTop - 4} L${X1},${filmTop - 4} L${X1},${SI} Z`}
          fill={C.insulator} stroke={C.insulatorEdge} />
      )}
      {s.insulator === 'flat' && <rect x={X0} y={filmTop - 10} width={X1 - X0} height={SI - filmTop + 10} fill={C.insulator} stroke={C.insulatorEdge} />}
      {s.film === 'blanket' && <rect x={X0} y={filmTop} width={X1 - X0} height={FILM} fill={C.film} />}
      {s.film === 'line' && <rect x={L0} y={filmTop} width={L1 - L0} height={FILM} fill={C.film} />}
      {s.resist === 'blanket' && <rect x={X0} y={resTop} width={X1 - X0} height={RES} fill={C.resist} />}
      {s.resist === 'exposed' && (
        <>
          <rect x={X0} y={resTop} width={X1 - X0} height={RES} fill={C.exposed} />
          <rect x={L0} y={resTop} width={L1 - L0} height={RES} fill={C.resist} />
        </>
      )}
      {s.resist === 'line' && <rect x={L0} y={resTop} width={L1 - L0} height={RES} fill={C.resist} />}
      {s.mask && (
        <>
          <rect x={X0} y={26} width={X1 - X0} height={12} fill={C.glass} stroke={ui.ink2} />
          <rect x={L0} y={26} width={L1 - L0} height={12} fill={C.chrome} />
          <text x={X0 + 4} y={20} fontSize="12" fill={ui.ink} fontWeight="700">mask: clear glass, dark where the line goes</text>
        </>
      )}
      {s.light && [50, 85, 120, 150, 270, 300, 335, 370].map((x) => (
        <g key={x} stroke={C.light} strokeWidth="2.5">
          <line x1={x} x2={x} y1={44} y2={resTop - 8} />
          <path d={`M${x - 5},${resTop - 14} L${x},${resTop - 6} L${x + 5},${resTop - 14}`} fill="none" />
        </g>
      ))}
      {s.light && <text x={210} y={72} textAnchor="middle" fontSize="12" fill={C.light} fontWeight="700">light</text>}
      {s.ions && [45, 80, 115, 150, 270, 305, 340, 375, 195, 225].map((x) => (
        <g key={x} fill={ui.accent}>
          <circle cx={x} cy={70 + (x % 3) * 18} r="3.5" />
          <line x1={x} x2={x} y1={70 + (x % 3) * 18 - 16} y2={70 + (x % 3) * 18 - 4} stroke={ui.accent} strokeWidth="1.5" />
        </g>
      ))}
      {s.ions && <text x={210} y={50} textAnchor="middle" fontSize="12" fill={ui.accent} fontWeight="700">dopant ions (the line blocks them)</text>}
      {labels.map((l) => (
        <text key={l.text} x={X1 - 6} y={l.y} textAnchor="end" fontSize="12" fill={l.color} fontWeight="600">{l.text}</text>
      ))}
      {s.insulator !== 'none' && <text x={X0 + 6} y={filmTop - 12} fontSize="12" fill={ui.blue} fontWeight="600">{s.insulator === 'flat' ? 'insulator, polished flat' : 'insulator, bumpy'}</text>}
    </svg>
  );
}

export default function FabProcessLoop() {
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState(null);
  const [note, setNote] = useState('');
  const last = LOOP_STEPS.length - 1;
  const cur = LOOP_STEPS[step];
  const next = nextStation(step);
  const nextLabel = STATIONS.find((s) => s.id === next)?.label;

  const pick = (id) => {
    if (step === last) {
      setNote('Layer done. Reset to build it again.');
      return;
    }
    if (id === next) {
      setStep(step + 1);
      setWrong(null);
      setNote('');
    } else {
      setWrong(id);
      setNote(`Not yet: the next step is done at ${nextLabel}.`);
    }
  };
  const go = (s) => {
    setStep(Math.max(0, Math.min(last, s)));
    setWrong(null);
    setNote('');
  };

  return (
    <FigureFrame
      title="Build one layer: the fab loop"
      kind="interactive"
      hint="Click the glowing station to do the next step, and watch the wafer change on the right."
      caption={`One layer takes one trip round the loop and one mask. A whole chip repeats it layer after layer: ${FAB_STEPS.min} to ${FAB_STEPS.max.toLocaleString('en-US')} steps and about ${CYCLE_WEEKS.typical} weeks in the fab, or ${CYCLE_WEEKS.advancedMin} to ${CYCLE_WEEKS.advancedMax} weeks on advanced processes (SIA and BCG, 2021).`}
      illustrative="a generic layer (a patterned line with doped silicon beside it), not a real process; thicknesses are not to scale, and cleaning, inspection and anneal steps are left out of the clicks."
      description={`A loop of five stations: deposit, pattern (lithography), etch, implant and polish. Step ${step} of ${last}: ${cur.title}. ${cur.text} Masks used so far: ${masksUsed(step)}. The full sequence is: deposit a film, coat with photoresist, expose through the mask, develop, etch the film, strip the resist, implant dopants beside the line, deposit an insulator, and polish it flat.`}
      controls={
        <>
          <Readout label="Step" value={`${step} / ${last}`} />
          <Readout label="Masks used" value={`${masksUsed(step)}`} />
          <Readout label="Whole chip" value={`${FAB_STEPS.min}–${FAB_STEPS.max.toLocaleString('en-US')} steps, ≈${CYCLE_WEEKS.typical} weeks`} />
          <Button onClick={() => go(step - 1)} disabled={step === 0}>Back</Button>
          <Button onClick={() => (next ? pick(next) : null)} disabled={step === last} primary>Next step</Button>
          <Button onClick={() => go(0)}>Reset</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', padding: '8px 10px', alignItems: 'center', justifyContent: 'center' }}>
        <Ring step={step} onPick={pick} wrong={wrong} />
        <div style={{ flex: '1 1 320px', maxWidth: 560 }}>
          <Section state={cur.state} />
          <div className="fk-panel" aria-live="polite" style={{ marginTop: 4 }}>
            <div className="fk-panel__title">{step}. {cur.title}{cur.station ? ` (${STATIONS.find((s) => s.id === cur.station).label})` : ''}</div>
            <div>{cur.text}</div>
            {note && <div style={{ color: ui.bad, marginTop: 4 }}>{note}</div>}
            {!note && next && <div style={{ color: ui.ink2, marginTop: 4 }}>Next: {LOOP_STEPS[step + 1].title.toLowerCase()} at {nextLabel}.</div>}
          </div>
        </div>
      </div>
    </FigureFrame>
  );
}
