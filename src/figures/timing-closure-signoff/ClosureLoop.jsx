import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FIXES, applyFixes } from './signoffModel.js';
import { SlackBar } from './parts.jsx';
import { signedPs, useWidth } from './format.js';

// Aha: setup and hold need different fixes. Speeding up the long path or slowing the clock fixes setup
// but leaves hold failing; a delay cell on the short path fixes hold; moving FF2's clock trades one for
// the other. Every fix is another trip round the loop.

const STEPS = ['Extract wire delays', 'STA, every corner', 'Fix (ECO)'];
const STEPS_NARROW = ['Extract wires', 'STA', 'Fix (ECO)'];

export default function ClosureLoop() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [on, setOn] = useState([]);
  const [runs, setRuns] = useState(1);
  const res = applyFixes(on);
  const toggle = (id) => {
    setOn((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
    setRuns((n) => n + 1);
  };

  const W = narrow ? 380 : 720;
  const fs = narrow ? 10.5 : 11.5;
  const bw = (W - 40) / 3 - 14;
  const H = 150;

  return (
    <FigureFrame
      title="Closing timing: one fix for setup, another for hold"
      kind="interactive"
      hint="Click fixes to apply or undo them, and watch both slack bars. Try to make both green with the least cost."
      caption="The path fails setup at the slow corner (−16 ps) and its short twin fails hold at the fast corner (−6.5 ps). Speeding up the long path or slowing the clock only helps setup. A delay cell on the short path helps hold. Delaying FF2's clock helps setup and makes hold worse. Every fix means extracting and running STA again."
      illustrative="the chapter's constructed example. The useful-skew buffer is assumed to add 20 ps at both corners; the pipeline register is assumed to see the same clock latencies as FF1 and FF2."
      description={`Applied fixes: ${on.length ? on.map((id) => FIXES.find((f) => f.id === id).label).join(', ') : 'none'}. Setup slack at the slow corner ${signedPs(res.setup)}, hold slack at the fast corner ${signedPs(res.hold)}. ${res.signoff ? 'Both pass.' : 'Not ready for signoff.'}`}
      controls={<Button onClick={() => { setOn([]); setRuns(1); }}>Start again</Button>}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The closure loop, run ${runs} times. Setup slack ${signedPs(res.setup)}, hold slack ${signedPs(res.hold)}.`}>
          <defs>
            <marker id="tcs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
            </marker>
          </defs>
          {(narrow ? STEPS_NARROW : STEPS).map((s, i) => {
            const x = 20 + i * (bw + 14);
            return (
              <g key={s}>
                <rect x={x} y={10} width={bw} height={34} rx="8" fill={i === 1 ? '#fde3cc' : '#fffaf0'} stroke={i === 1 ? ui.accent : ui.ink2} strokeWidth="1.6" />
                <text x={x + bw / 2} y={31} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>{s}</text>
                {i < 2 && <line x1={x + bw + 1} x2={x + bw + 13} y1={27} y2={27} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#tcs-arrow)" />}
              </g>
            );
          })}
          <path d={`M${20 + 2 * (bw + 14) + bw / 2},44 V54 H${20 + bw / 2} V46`} fill="none" stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#tcs-arrow)" />
          <text x={W / 2} y={66} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">loop run {runs} {runs === 1 ? 'time' : 'times'}</text>
          <SlackBar x={20} y={92} w={W - 40} h={14} slack={res.setup} range={60} label="Setup, slow corner" fs={fs} />
          <SlackBar x={20} y={128} w={W - 40} h={14} slack={res.hold} range={60} label="Hold, fast corner" fs={fs} />
        </svg>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8, padding: '6px 12px 4px' }}>
        {FIXES.map((f) => {
          const pressed = on.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(f.id)}
              style={{
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 9,
                border: `2px solid ${pressed ? ui.accent : ui.grid}`,
                background: pressed ? '#fde3cc' : '#fffaf0',
                cursor: 'pointer',
                font: 'inherit',
                color: ui.ink,
                minHeight: 44,
              }}
            >
              <span style={{ display: 'block', fontWeight: 800, fontSize: '0.92rem' }}>{pressed ? '✓ ' : ''}{f.label}</span>
              <span style={{ display: 'block', fontSize: '0.8rem', color: ui.ink2 }}>
                {f.kind === 'setup' ? 'for setup' : f.kind === 'hold' ? 'for hold' : 'moves both'} · cost: {f.cost}
              </span>
            </button>
          );
        })}
      </div>
      <div className={`fk-panel${res.signoff ? ' fk-panel--ok' : ' fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{res.signoff ? 'Both checks pass: ready for signoff' : 'Not ready: a check still fails'}</p>
        <p>
          {on.includes('slowclock') && res.hold < 0
            ? 'A slower clock fixed setup, but hold is still failing: the period is not in the hold check.'
            : on.includes('skew') && res.hold < 0
              ? 'Delaying FF2’s clock bought setup slack by taking it from hold.'
              : res.setup >= 0 && res.hold < 0
                ? 'Setup is fixed. Hold needs delay on the short path, not a faster long path.'
                : res.hold >= 0 && res.setup < 0
                  ? 'Hold is fixed. Setup needs a faster long path, more time, or fewer cells per cycle.'
                  : res.signoff
                    ? `Setup ${signedPs(res.setup)}, hold ${signedPs(res.hold)}. Re-extract and re-run every corner once more to confirm.`
                    : 'Pick a fix for each failing check.'}
        </p>
      </div>
    </FigureFrame>
  );
}
