import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { CodeLine, CodePanel, Lamp, VarBox } from './codeParts.jsx';
import { INT_MAX, INT_MIN, VAR_CODE, varSteps } from './programModel.js';

// A step-through of a sketch with two variables. The orange line has just run; the dashed line runs
// next and can be clicked. The boxes on the right hold the variables' values.

const PASSES = 4;
const STARTS = [0, 32766];
const fmt = (n) => n.toLocaleString('en-US').replace('-', '−');

export default function VariableBoxes() {
  const [start, setStart] = useState(0);
  const steps = useMemo(() => varSteps(start, PASSES), [start]);
  const stepper = useStepper(steps.length, { intervalMs: 1300 });
  const s = steps[stepper.step];
  const nextLine = steps[stepper.step + 1]?.line;

  const flipStart = () => {
    setStart((v) => STARTS[(STARTS.indexOf(v) + 1) % STARTS.length]);
    stepper.reset();
  };

  return (
    <FigureFrame
      title="Variables are named boxes"
      kind="animation"
      hint="Click the dashed line (or Next) to run it and watch the boxes. Then click the 0 in line 1 to start count near the top of its range."
      caption="int count = 0 makes a box for whole numbers and puts 0 in it. count = count + 1 reads the box, adds 1 and puts the result back. An int on an Uno cannot go past 32,767."
      description={`Step ${stepper.step + 1} of ${steps.length}. Line ${s.line + 1} ran: ${VAR_CODE[s.line].trim()}. count = ${fmt(s.count)}, ledOn = ${s.ledOn === null ? 'not made yet' : s.ledOn}. LED ${s.led ? 'on' : 'off'}. ${s.caption}`}
      controls={<StepControls stepper={stepper} count={steps.length} caption={s.caption} />}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 270px', minWidth: 0 }}>
          <CodePanel label="The sketch; the line that just ran is orange, the next line is dashed and can be clicked">
            {VAR_CODE.map((ln, i) => {
              const active = i === s.line;
              const isNext = i === nextLine;
              if (i === 0) {
                return (
                  <CodeLine key={i} n={1} mark={active ? '▶' : ''} active={active}>
                    {'int count = '}
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={`Starting value ${start}; click to change it`}
                      onClick={(e) => {
                        e.stopPropagation();
                        flipStart();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          flipStart();
                        }
                      }}
                      style={{ border: `1.5px dashed ${ui.accentSoft}`, borderRadius: 4, padding: '0 3px', cursor: 'pointer', color: active ? '#fff' : '#ffd27a' }}
                    >
                      {start}
                    </span>
                    ;
                  </CodeLine>
                );
              }
              return (
                <CodeLine
                  key={i}
                  n={i + 1}
                  mark={active ? '▶' : ''}
                  active={active}
                  outlined={isNext}
                  onClick={isNext ? stepper.next : undefined}
                  label={isNext ? `Run line ${i + 1}: ${ln.trim()}` : undefined}
                >
                  {ln}
                </CodeLine>
              );
            })}
          </CodePanel>
        </div>
        <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <VarBox name="count" type="int" value={fmt(s.count)} flash={s.changed === 'count'} note={`fits ${fmt(INT_MIN)} to ${fmt(INT_MAX)}`} />
            <VarBox name="ledOn" type="bool" value={s.ledOn === null ? '' : String(s.ledOn)} flash={s.changed === 'ledOn'} note="fits true or false" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Lamp on={s.led} label="LED" />
            <div style={{ fontSize: 14, color: ui.ink2 }}>
              <div>
                clock: <strong className="fk-num" style={{ color: ui.ink }}>{s.t / 1000} s</strong>
              </div>
              <div>
                loop() pass: <strong className="fk-num" style={{ color: ui.ink }}>{s.pass ?? '–'}</strong>
              </div>
            </div>
          </div>
          {s.overflow && (
            <div className="fk-panel fk-panel--bad" style={{ margin: 0 }}>
              <p><strong>Overflow.</strong> {fmt(INT_MAX)} + 1 does not fit in an int. The Arduino reference calls the result unpredictable; it typically rolls round to {fmt(INT_MIN)}.</p>
            </div>
          )}
        </div>
      </div>
    </FigureFrame>
  );
}
