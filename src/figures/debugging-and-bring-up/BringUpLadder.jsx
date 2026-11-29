import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui, materials } from '../kit/theme.js';
import { PARTS, STEPS, SCENARIOS, runStep } from './debugModel.js';

// A drawn ATmega328P board and the bring-up ladder beside it. Each step lights the parts it checks and
// shows the reading. Each new board may hide one fault; a failing step stops the ladder until the
// learner clicks the part at fault on the board.

const HEALTHY = SCENARIOS[0];
const BW = 470;
const BH = 330;
const MASK = materials.solderMask.color;
const SILK = '#f4f1e6';
const PAD = materials.solder.color;

// U1 as a DIP-28 seen from above, notch on the left: pins 1 to 14 along the bottom from the left,
// 15 to 28 along the top from the right.
const U1 = { x: 160, y: 122, w: 236, h: 70 };
const pinX = (p) => {
  const step = U1.w / 14;
  return p <= 14 ? U1.x + step * (p - 0.5) : U1.x + U1.w - step * (p - 14 - 0.5);
};
const pinY = (p) => (p <= 14 ? U1.y + U1.h + 6 : U1.y - 6);
const STEP_PINS = { 3: [7, 8, 20, 22], 4: [1, 9, 10], 5: [1, 17, 18, 19], 1: [7, 8, 20, 22] };

const BOXES = {
  J1: { x: 20, y: 40, w: 46, h: 72 },
  C1: { x: 104, y: 222, w: 40, h: 22 },
  U1: { x: U1.x - 6, y: U1.y - 14, w: U1.w + 12, h: U1.h + 28 },
  Y1: { x: 258, y: 226, w: 56, h: 26 },
  C2: { x: 236, y: 276, w: 34, h: 20 },
  C3: { x: 300, y: 276, w: 34, h: 20 },
  R1: { x: 92, y: 140, w: 44, h: 20 },
  SW1: { x: 84, y: 262, w: 56, h: 50 },
  J2: { x: 300, y: 22, w: 76, h: 54 },
  D1: { x: 420, y: 118, w: 36, h: 36 },
  R2: { x: 420, y: 196, w: 36, h: 60 },
};

const box = (id) => {
  const b = BOXES[id];
  return { x: b.x, y: b.y, width: b.w, height: b.h };
};

function Board({ lit, pins, findMode, onPick, scenario, fixed, glow }) {
  const ledBackwards = scenario.id === 'led' && !fixed;
  const part = (id, children) => {
    const b = BOXES[id];
    const on = lit.includes(id);
    return (
      <g
        key={id}
        role={findMode ? 'button' : undefined}
        tabIndex={findMode ? 0 : undefined}
        aria-label={findMode ? `Suspect ${PARTS[id].name}` : undefined}
        onClick={findMode ? () => onPick(id) : undefined}
        onKeyDown={
          findMode
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPick(id);
                }
              }
            : undefined
        }
        style={{ cursor: findMode ? 'pointer' : 'default' }}
        className={findMode ? 'fk-drag' : undefined}
      >
        <rect x={b.x - 5} y={b.y - 5} width={b.w + 10} height={b.h + 10} rx="7" fill={on ? ui.accent : 'transparent'} opacity={on ? 0.35 : 1} />
        {on && <rect x={b.x - 5} y={b.y - 5} width={b.w + 10} height={b.h + 10} rx="7" fill="none" stroke={ui.accentSoft} strokeWidth="2.5" />}
        {children}
        {findMode && <rect x={b.x - 7} y={b.y - 7} width={b.w + 14} height={b.h + 14} rx="8" fill="none" stroke="#fff" strokeWidth="2.5" className="fk-drag__focus" />}
      </g>
    );
  };
  const ref = (x, y, t, anchor = 'middle') => (
    <text x={x} y={y} textAnchor={anchor} fontSize="14" fontWeight="700" fill={SILK}>{t}</text>
  );
  return (
    <svg className="fk-svg" viewBox={`0 0 ${BW} ${BH}`} role="group" aria-label="The board under test" style={{ flex: '1 1 330px', minWidth: 0 }}>
      <rect x="4" y="4" width={BW - 8} height={BH - 8} rx="12" fill={MASK} />
      {/* a few traces */}
      <g stroke="#2f7a50" strokeWidth="3" fill="none" opacity="0.9">
        <path d={`M66 60 H150 V212 H${pinX(7)} V${pinY(7)}`} />
        <path d={`M66 92 H78 V256 H${pinX(8)} V${pinY(8)}`} />
        <path d={`M${pinX(9)} ${pinY(9)} V239 H258`} />
        <path d={`M${pinX(10)} ${pinY(10)} V230 H314`} />
        <path d={`M${pinX(1)} ${pinY(1)} V206 H114 V160`} />
        <path d={`M${pinX(17)} ${pinY(17)} V76`} />
        <path d={`M${pinX(19)} ${pinY(19)} V96 H438 V118`} />
      </g>
      {part('J1', (
        <g>
          <rect {...box('J1')} rx="3" fill="#1d1d1f" />
          <rect x="32" y="50" width="22" height="18" rx="2" fill={PAD} />
          <rect x="32" y="84" width="22" height="18" rx="2" fill={PAD} />
          {ref(43, 128, 'J1')}
          <text x="76" y="64" fontSize="11" fill={SILK}>5V</text>
          <text x="76" y="96" fontSize="11" fill={SILK}>GND</text>
        </g>
      ))}
      {part('C1', (
        <g>
          <rect {...box('C1')} rx="3" fill="#c8a77a" />
          <rect x={BOXES.C1.x} y={BOXES.C1.y} width="8" height="22" fill={PAD} />
          <rect x={BOXES.C1.x + 32} y={BOXES.C1.y} width="8" height="22" fill={PAD} />
          {ref(150, 238, 'C1', 'start')}
        </g>
      ))}
      {part('U1', (
        <g>
          {Array.from({ length: 28 }, (_, i) => i + 1).map((p) => {
            const hot = pins.includes(p);
            return <rect key={p} x={pinX(p) - 4} y={p <= 14 ? U1.y + U1.h : U1.y - 9} width="8" height="9" fill={hot ? ui.accentSoft : PAD} stroke={hot ? '#fff' : 'none'} strokeWidth="1.2" />;
          })}
          <rect x={U1.x} y={U1.y} width={U1.w} height={U1.h} rx="4" fill="#232326" />
          <path d={`M${U1.x} ${U1.y + U1.h / 2 - 9} a9 9 0 0 1 0 18`} fill={MASK} />
          <circle cx={U1.x + 12} cy={U1.y + U1.h - 12} r="3.5" fill="#55555a" />
          <text x={U1.x + U1.w / 2} y={U1.y + U1.h / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#d9d9de">ATMEGA328P</text>
          {ref(U1.x + U1.w + 2, U1.y + U1.h + 24, 'U1', 'end')}
          {pins.map((p) => (
            <text key={p} x={pinX(p)} y={p <= 14 ? U1.y + U1.h + 22 : U1.y - 13} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">{p}</text>
          ))}
        </g>
      ))}
      {part('Y1', (
        <g>
          <rect {...box('Y1')} rx="13" fill={materials.aluminium.color} stroke="#8d939b" />
          <text x={286} y={243} textAnchor="middle" fontSize="10" fontWeight="700" fill="#4a4f56">16.000</text>
          {ref(326, 244, 'Y1', 'start')}
        </g>
      ))}
      {['C2', 'C3'].map((id) =>
        part(id, (
          <g>
            <rect {...box(id)} rx="3" fill="#c8a77a" />
            <rect x={BOXES[id].x} y={BOXES[id].y} width="7" height="20" fill={PAD} />
            <rect x={BOXES[id].x + 27} y={BOXES[id].y} width="7" height="20" fill={PAD} />
            {ref(BOXES[id].x + 17, BOXES[id].y + 34, id)}
          </g>
        )),
      )}
      {part('R1', (
        <g>
          <rect {...box('R1')} rx="3" fill="#2a2a2c" />
          <rect x={BOXES.R1.x} y={BOXES.R1.y} width="8" height="20" fill={PAD} />
          <rect x={BOXES.R1.x + 36} y={BOXES.R1.y} width="8" height="20" fill={PAD} />
          {ref(114, 134, 'R1')}
        </g>
      ))}
      {part('SW1', (
        <g>
          <rect {...box('SW1')} rx="4" fill="#1d1d1f" />
          <circle cx={112} cy={287} r="14" fill="#6b6b70" />
          {ref(154, 292, 'SW1', 'start')}
        </g>
      ))}
      {part('J2', (
        <g>
          <rect {...box('J2')} rx="3" fill="#1d1d1f" />
          {[0, 1, 2].map((c) =>
            [0, 1].map((r) => <rect key={`${c}${r}`} x={310 + c * 22} y={30 + r * 24} width="14" height="14" rx={c === 0 && r === 1 ? 0 : 7} fill={PAD} />),
          )}
          {ref(338, 16, 'J2  ISP')}
        </g>
      ))}
      {part('D1', (
        <g>
          {/* silkscreen outline: the flat (cathode) side is at the bottom */}
          <circle cx={438} cy={136} r="17" fill="none" stroke={SILK} strokeWidth="1.5" />
          <line x1={424} x2={452} y1={150} y2={150} stroke={SILK} strokeWidth="3" />
          {/* the part itself, with its own flat */}
          <circle cx={438} cy={136} r="13" fill="#e0322b" opacity={0.9} />
          <rect x={426} y={ledBackwards ? 122 : 146} width="24" height="4" fill="#7a1212" />
          {ref(438, 112, 'D1')}
        </g>
      ))}
      {part('R2', (
        <g>
          <rect {...box('R2')} rx="3" fill="#2a2a2c" />
          <rect x={BOXES.R2.x} y={BOXES.R2.y} width="36" height="8" fill={PAD} />
          <rect x={BOXES.R2.x} y={BOXES.R2.y + 52} width="36" height="8" fill={PAD} />
          {ref(438, 274, 'R2')}
        </g>
      ))}
      {glow && <circle cx={438} cy={136} r="22" fill="#ff5a3c" opacity="0.45" />}
    </svg>
  );
}

const pickScenario = (notId) => {
  const pool = SCENARIOS.filter((s) => s.id !== notId);
  return pool[Math.floor(Math.random() * pool.length)];
};

export default function BringUpLadder() {
  const [scenario, setScenario] = useState(SCENARIOS[2]);
  const [fixed, setFixed] = useState(false);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState(null);
  const [boardNo, setBoardNo] = useState(1);
  const [viewing, setViewing] = useState(null);

  const effective = fixed ? HEALTHY : scenario;
  const lastResult = results[results.length - 1];
  const failed = lastResult && !lastResult.ok;
  const done = results.length === STEPS.length && !failed;
  const next = results.length;
  const shown = viewing ?? (failed ? results.length - 1 : results.length ? results.length - 1 : null);
  const lit = shown === null ? [] : STEPS[shown].parts;
  const pins = shown === null ? [] : STEP_PINS[shown] ?? [];

  const run = () => {
    if (failed || done) return;
    setResults((r) => [...r, runStep(effective, next)]);
    setNote(null);
    setViewing(null);
  };
  const pick = (id) => {
    if (id === scenario.culprit) {
      setFixed(true);
      setViewing(results.length - 1);
      setResults((r) => r.slice(0, -1));
      setNote({ ok: true, text: `Found: ${scenario.found} Now run the step again.` });
    } else setNote({ ok: false, text: `Not ${PARTS[id].name}. Look at what this step measured, and which highlighted part could cause it.` });
  };
  const newBoard = () => {
    setScenario((s) => pickScenario(s.id));
    setFixed(false);
    setResults([]);
    setNote(null);
    setViewing(null);
    setBoardNo((n) => n + 1);
  };

  const panelStep = shown === null ? null : STEPS[shown];
  const panelResult = shown === null ? null : results[shown];

  return (
    <FigureFrame
      title="Bring up a board, one rung at a time"
      kind="interactive"
      hint="Run the steps in order. When one fails, click the part on the board you think is at fault."
      caption="Each rung is cheap and safe compared with the one after it, and each must pass before you climb. A board that fails a rung tells you which layer is broken, because everything below it already passed."
      illustrative="An ATmega328P board with its fuses already set for the 16 MHz crystal. The readings are the chapter's; the hidden faults are typical examples."
      description={`Board ${boardNo}. Steps: ${STEPS.map((s, i) => `${i + 1} ${s.long}`).join('; ')}. ${results.length} steps run. ${failed ? `Step ${results.length} failed: ${lastResult.reading}` : done ? 'All steps passed.' : ''}`}
      controls={
        <>
          <Button primary={!failed && !done} onClick={run} disabled={failed || done}>
            {done ? 'All steps passed' : `Run step ${next + 1}: ${STEPS[next]?.name ?? ''}`}
          </Button>
          <Button primary={done} onClick={newBoard}>New board</Button>
          {failed && <Button onClick={() => pick(scenario.culprit)}>Show me the fault</Button>}
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 12, alignItems: 'flex-start' }}>
        <Board lit={lit} pins={pins} findMode={failed} onPick={pick} scenario={scenario} fixed={fixed} glow={done} />
        <ol aria-label="Bring-up steps" style={{ listStyle: 'none', margin: 0, padding: 0, flex: '1 1 200px', display: 'grid', gap: 0 }}>
          {STEPS.map((st, i) => {
            const r = results[i];
            const state = r ? (r.ok ? 'ok' : 'bad') : i === next && !failed && !done ? 'next' : 'locked';
            const color = state === 'ok' ? ui.ok : state === 'bad' ? ui.bad : state === 'next' ? ui.accent : '#b9a585';
            return (
              <li key={st.name}>
                {i > 0 && (
                  <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 6, height: 16, paddingLeft: 13 }}>
                    <span style={{ width: 2, height: 16, background: results[i - 1]?.ok ? ui.ok : '#d8c39e' }} />
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: ui.ink2 }}>{results[i - 1]?.ok ? 'OK, go on' : results[i - 1] ? 'Not OK: stop' : ''}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => (state === 'next' ? run() : r ? setViewing(i) : null)}
                  disabled={state === 'locked'}
                  aria-current={shown === i ? 'step' : undefined}
                  aria-label={`Step ${i + 1}, ${st.long}: ${state === 'ok' ? 'passed' : state === 'bad' ? 'failed' : state === 'next' ? 'run it next' : 'locked'}`}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '4px 8px 4px 2px', textAlign: 'left',
                    background: shown === i ? '#fff3df' : 'transparent', border: 0, borderRadius: 8, cursor: state === 'locked' ? 'not-allowed' : 'pointer',
                    font: 'inherit', color: state === 'locked' ? '#9b8868' : ui.ink, minHeight: 32,
                  }}
                >
                  <span aria-hidden="true" style={{
                    flex: 'none', width: 28, height: 28, borderRadius: 999, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.85rem',
                    color: state === 'locked' ? color : '#fff', background: state === 'locked' ? 'transparent' : color, border: `2px solid ${color}`,
                  }}>
                    {state === 'ok' ? '✓' : state === 'bad' ? '✕' : i + 1}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{st.name}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={`fk-panel${failed ? ' fk-panel--bad' : done ? ' fk-panel--ok' : ''}`} aria-live="polite">
        {panelStep ? (
          <>
            <p className="fk-panel__title">{`Step ${shown + 1}: ${panelStep.long}`}</p>
            <p>{panelResult ? panelResult.reading : 'Not run yet.'}</p>
          </>
        ) : (
          <p className="fk-panel__title">{`Board ${boardNo} has arrived. Start at step 1.`}</p>
        )}
        {failed && !note && <p><strong>Click the part on the board you suspect.</strong></p>}
        {note && <p style={{ color: note.ok ? ui.ok : ui.bad, fontWeight: 700 }}>{note.text}</p>}
        {done && <p><strong>{scenario.culprit ? `Board ${boardNo} is up. Its fault was caught at step ${scenario.failsAt + 1}.` : `Board ${boardNo} had no fault. Try another.`}</strong></p>}
      </div>
    </FigureFrame>
  );
}
