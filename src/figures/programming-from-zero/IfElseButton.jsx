import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, signal } from '../kit/theme.js';
import { Diode, Dot, Ground, Label, Resistor, SchematicSvg, Switch, Wire } from '../electronics/schematic.jsx';
import { CodeLine, CodePanel, VarBox } from './codeParts.jsx';
import { BUTTON_CODE, buttonPass } from './programModel.js';

// The loop() of the official Button example beside its circuit. Hold the drawn button down: pin 2
// reads HIGH, the condition becomes true and the if branch lights the LED. Click == to see the
// single-= bug.

const IF_LINE = 4;
const IF_BODY = 5;
const ELSE_BODY = 7;

export default function IfElseButton() {
  const [pressed, setPressed] = useState(false);
  const [bug, setBug] = useState(false);
  const svgRef = useRef(null);
  const r = buttonPass(pressed, bug);

  const press = {
    role: 'button',
    tabIndex: 0,
    'aria-pressed': pressed,
    'aria-label': 'Push button on pin 2. Hold Space or the pointer to press it.',
    style: { cursor: 'pointer', touchAction: 'none' },
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressed(true);
    },
    onPointerUp: () => setPressed(false),
    onPointerCancel: () => setPressed(false),
    onKeyDown: (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setPressed(true);
      }
    },
    onKeyUp: (e) => {
      if (e.key === ' ' || e.key === 'Enter') setPressed(false);
    },
    onBlur: () => setPressed(false),
  };

  const pinHigh = r.read === 'HIGH';
  const ifLine = (
    <>
      {'  if (buttonState '}
      <button
        type="button"
        onClick={() => setBug((b) => !b)}
        aria-label={bug ? 'Single equals sign (a bug). Click to change back to ==' : 'Double equals sign, a comparison. Click to change it to a single ='}
        style={{
          font: 'inherit', fontWeight: 800, color: bug ? '#ff8a7a' : '#ffd27a', background: 'transparent', cursor: 'pointer',
          border: `1.5px dashed ${ui.accentSoft}`, borderRadius: 4, padding: '0 2px', minWidth: '2.6ch',
        }}
      >
        {bug ? '=' : '=='}
      </button>
      {' HIGH) {'}
    </>
  );

  return (
    <FigureFrame
      title="If the button is pressed, light the LED"
      kind="interactive"
      hint="Press and hold the button in the circuit (or focus it and hold Space). Then click the == in the code."
      caption="if runs its braces only when the condition is true; else runs when it is false. == asks whether two things are equal. A single = puts HIGH into the box instead, so the test is always true and the LED never goes out."
      description={`Button ${pressed ? 'pressed' : 'released'}; pin 2 reads ${r.read}. The condition is written ${bug ? 'buttonState = HIGH (a bug)' : 'buttonState == HIGH'} and is ${r.condition}. The ${r.branch} branch runs and the LED is ${r.led ? 'on' : 'off'}.`}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '10px 12px 0', alignItems: 'center' }}>
        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
          <CodePanel label="The loop of the Button example">
            {BUTTON_CODE.map((ln, i) => {
              const ran = (i === IF_BODY && r.branch === 'if') || (i === ELSE_BODY && r.branch === 'else');
              const skipped = (i === IF_BODY && r.branch !== 'if') || (i === ELSE_BODY && r.branch !== 'else');
              return (
                <CodeLine key={i} n={i + 1} mark={ran ? '▶' : ''} active={ran} dim={skipped}>
                  {i === IF_LINE ? ifLine : ln}
                  {i === IF_LINE && (
                    <span style={{ marginLeft: 6, padding: '0 6px', borderRadius: 10, fontFamily: 'var(--sans)', fontSize: 12, fontWeight: 800, background: r.condition ? ui.ok : '#6a4a33', color: '#fff' }}>
                      {String(r.condition)}
                    </span>
                  )}
                </CodeLine>
              );
            })}
          </CodePanel>
        </div>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <SchematicSvg svgRef={svgRef} width={340} height={230} label="Button on pin 2 with a 10 kΩ resistor to ground; LED on pin 13">
            {/* 5 V, button, pin 2 node */}
            <Label x={14} y={64} size={14} weight={700} color={signal.high}>5 V</Label>
            <Wire pts={[[42, 60], [60, 60]]} />
            <Switch x1={60} y={60} x2={110} closed={pressed} />
            <Wire pts={[[110, 60], [140, 60], [140, 110]]} />
            <Dot x={140} y={110} />
            <Resistor x1={140} y1={110} x2={140} y2={190} />
            <Label x={150} y={154} size={13}>10 kΩ</Label>
            <Ground x={140} y={190} />
            <Wire pts={[[140, 110], [196, 110]]} color={pinHigh ? signal.high : signal.low} width={3} />
            <Label x={146} y={104} size={12} color={pinHigh ? signal.high : signal.low} weight={700}>{pinHigh ? 'HIGH' : 'LOW'}</Label>
            {/* the push button cap the learner presses */}
            <g {...press}>
              <rect x={56} y={pressed ? 26 : 18} width={58} height={22} rx={6} fill={pressed ? ui.accent : ui.accentSoft} stroke={ui.ink} strokeWidth="1.8" />
              <line x1={85} y1={pressed ? 48 : 40} x2={85} y2={56} stroke={ui.ink} strokeWidth="2" />
              <text x={85} y={pressed ? 41 : 33} fontSize="12" textAnchor="middle" fill="#fff" fontWeight="800">press</text>
              <rect x={46} y={8} width={78} height={60} fill="transparent" />
            </g>
            {/* the board */}
            <rect x={196} y={80} width={62} height={120} rx={8} fill="#1f6f8b" stroke={ui.ink} strokeWidth="1.8" />
            <text x={227} y={146} fontSize="13" textAnchor="middle" fill="#fff" fontWeight="800">Uno</text>
            <text x={202} y={106} fontSize="11" fill="#fff">2</text>
            <text x={252} y={106} fontSize="11" fill="#fff" textAnchor="end">13</text>
            {/* pin 13, resistor, LED */}
            <Wire pts={[[258, 110], [300, 110]]} color={r.led ? signal.high : signal.low} width={3} />
            <Resistor x1={300} y1={110} x2={300} y2={150} body={30} />
            <Label x={306} y={134} size={12}>220 Ω</Label>
            <Diode x1={300} y1={150} x2={300} y2={196} led glow={r.led ? 1 : 0} />
            <Ground x={300} y={196} />
          </SchematicSvg>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '8px 12px 0', alignItems: 'flex-end' }}>
        <VarBox name="buttonState" type="int" value={r.stateAfter} flash={bug} note={bug ? 'the single = just put HIGH here' : 'digitalRead(2) put this here'} />
        <div className={`fk-panel ${bug ? 'fk-panel--bad' : ''}`} aria-live="polite" style={{ margin: 0, flex: '2 1 240px' }}>
          <p>
            {bug
              ? 'Bug: buttonState = HIGH puts HIGH into the box, so the test is always true. The LED stays on whether you press or not.'
              : r.condition
                ? 'Pressed: pin 2 is joined to 5 V and reads HIGH. The condition is true, so the if branch runs and the LED lights.'
                : 'Released: the 10 kΩ resistor holds pin 2 at 0 V, so it reads LOW. The condition is false, so the else branch runs and the LED is off.'}
          </p>
        </div>
      </div>
    </FigureFrame>
  );
}
