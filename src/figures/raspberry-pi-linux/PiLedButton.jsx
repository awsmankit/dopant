import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Wire, Resistor, Diode, Label } from '../electronics/schematic.jsx';
import { pinAt, pinPos, ledWiring, codeLines, LED_PIN, BUTTON_PIN, LED_GND_PIN, BUTTON_GND_PIN, LED_R, fmtMa } from './piModel.js';

// Pins 1 to 16 of the header with an LED (through 330 Ω) and a push button wired as in the chapter.
// Press the button on the drawing: the LED lights and the Python line that ran lights up. Drag the
// LED's wire end to another pin: the number in LED(…) follows that pin's GPIO number.

const X = [92, 122];
const TOP = 56;
const PITCH = 30;
const ROWS = 8;
const MONO = 'ui-monospace, Menlo, monospace';
const KIND_FILL = { '3v3': '#f08a3c', '5v': '#b50f27', gnd: '#2b2b2e', gpio: '#e0b400', id: '#ffffff' };
const KIND_TEXT = { '3v3': '#2e1f14', '5v': '#fff', gnd: '#fff', gpio: '#2e1f14', id: '#2e1f14' };
const SHORT = (p) => (p.kind === 'gpio' ? `GPIO ${p.gpio}` : p.kind === 'gnd' ? 'GND' : p.kind === '3v3' ? '3V3' : '5V');

const pinXY = (pin) => {
  const { row, col } = pinPos(pin);
  return { x: X[col], y: TOP + row * PITCH };
};
const curve = (a, b) => `M${a.x},${a.y} C${a.x + 70},${a.y} ${b.x - 60},${b.y} ${b.x},${b.y}`;

export default function PiLedButton() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [ledPin, setLedPin] = useState(LED_PIN);
  const [drag, setDrag] = useState(null);
  const [pressed, setPressed] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  const res = ledWiring(ledPin, pressed);
  const lines = codeLines(res.code);
  const press = (v) => {
    setPressed(v);
    setLastEvent(v ? 'press' : 'release');
  };
  const hot = lastEvent === 'press' ? 6 : lastEvent === 'release' ? 7 : 3;

  const W = narrow ? 420 : 720;
  const code = narrow ? { x: 12, y: 350, w: 396 } : { x: 428, y: 26, w: 284 };
  const LH = 21;
  const H = narrow ? code.y + lines.length * LH + 22 : 340;

  const snap = (p) => {
    let best = null;
    let bd = 22;
    for (let pin = 1; pin <= ROWS * 2; pin++) {
      const q = pinXY(pin);
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < bd) {
        bd = d;
        best = pin;
      }
    }
    return best;
  };
  const end = drag ?? pinXY(ledPin);
  const onDragEnd = () => {
    if (drag) {
      const pin = snap(drag);
      if (pin) setLedPin(pin);
    }
    setDrag(null);
  };
  const onStep = (dir) => setLedPin((p) => Math.min(ROWS * 2, Math.max(1, p + dir)));

  // circuit geometry
  const rY = 110;
  const bY = 262;
  const lit = res.lit;
  const ledV = pinAt(ledPin).kind === 'gpio' && ledPin !== BUTTON_PIN ? (pressed ? 3.3 : 0) : null;
  const btnV = pressed ? 0 : 3.3;

  return (
    <FigureFrame
      title="An LED, a button and a few lines of Python"
      kind="interactive"
      hint="Press and hold the button on the drawing. Then drag the LED's orange wire end to another pin and watch LED(…) change."
      caption="The number in LED(…) and Button(…) is the GPIO number of the pin the wire is in, not its position. Only GPIO pins can be switched from code."
      illustrative="only pins 1 to 16 of the header are drawn; the red LED is taken to drop 2.0 V."
      description={`LED wire in physical pin ${ledPin} (${pinAt(ledPin).name}), button on GPIO 27 (pin 13) to ground (pin 14). The button is ${pressed ? 'pressed' : 'released'}. ${res.text} LED current ${fmtMa(res.amps)}. The code reads led = LED(${res.code ?? '?'}).`}
      controls={
        <>
          <Button onClick={() => press(!pressed)} aria-pressed={pressed}>{pressed ? 'Release button' : 'Press button'}</Button>
          <Button onClick={() => { setLedPin(LED_PIN); press(false); setLastEvent(null); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Header pins 1 to 16 wired to an LED and a button, beside the Python program" style={{ userSelect: 'none', WebkitUserSelect: 'none' }}>
        {/* header */}
        <text x={(X[0] + X[1]) / 2} y={24} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.ink}>header, pins 1–16</text>
        {/* a strip of the Pi's board (the Fritzing Pi 4 colours) and the header's black plastic, one block per pin pair */}
        <rect x={X[0] - 20} y={TOP - 26} width={X[1] - X[0] + 54} height={ROWS * PITCH + 22} rx="4" fill="#007300" />
        <line x1={X[1] + 34} x2={X[1] + 34} y1={TOP - 26} y2={TOP + ROWS * PITCH - 4} stroke="#005a00" strokeWidth="2" />
        <rect x={X[0] - 18} y={TOP - 18} width={X[1] - X[0] + 36} height={ROWS * PITCH + 6} rx="2" fill="#1a1a1a" />
        {Array.from({ length: ROWS }, (_, r) => (
          <rect key={r} x={X[0] - 15} y={TOP - 15 + r * PITCH} width={X[1] - X[0] + 30} height={PITCH - 6} rx="2" fill="#262626" />
        ))}
        {Array.from({ length: ROWS * 2 }, (_, i) => {
          const pin = i + 1;
          const p = pinAt(pin);
          const { x, y } = pinXY(pin);
          const col = pinPos(pin).col;
          const used = pin === ledPin || pin === BUTTON_PIN || pin === LED_GND_PIN || pin === BUTTON_GND_PIN;
          return (
            <g key={pin}>
              <circle cx={x} cy={y} r="11" fill={KIND_FILL[p.kind]} stroke={used ? ui.accent : '#000'} strokeWidth={used ? 2.5 : 1} />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={KIND_TEXT[p.kind]}>{pin}</text>
              {col === 0 && <text x={X[0] - 24} y={y + 4.5} textAnchor="end" fontSize="12" fill={used ? ui.ink : ui.ink2} fontWeight={used ? 700 : 400}>{SHORT(p)}</text>}
            </g>
          );
        })}

        {/* button loop: pin 13 -> switch -> pin 14 */}
        <path d={curve(pinXY(BUTTON_PIN), { x: 214, y: bY })} fill="none" stroke={ui.blue} strokeWidth="4.5" strokeLinecap="round" />
        <Wire pts={[[214, bY], [244, bY]]} />
        <Wire pts={[[294, bY], [340, bY], [340, 304], [214, 304]]} />
        <path d={`M214,304 C170,304 ${X[1] + 60},${pinXY(BUTTON_GND_PIN).y} ${X[1]},${pinXY(BUTTON_GND_PIN).y}`} fill="none" stroke="#2b2b2e" strokeWidth="4.5" strokeLinecap="round" />
        <g
          role="button"
          tabIndex={0}
          aria-label="Push button: hold to press"
          aria-pressed={pressed}
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); press(true); }}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(!pressed); } }}
          style={{ cursor: 'pointer', touchAction: 'none' }}
          className="pi-btn"
        >
          <circle cx={269} cy={bY} r="38" fill={ui.accent} opacity="0.14" className="pi-btn__halo" />
          <rect x={244} y={bY - 24} width={50} height={48} rx="6" fill={pressed ? '#5a5a5e' : '#3a3a3e'} />
          <circle cx={269} cy={bY} r={pressed ? 12 : 15} fill={pressed ? ui.accent : '#2b2b2e'} stroke="#888" strokeWidth="2.5" />
          {pressed && <line x1={244} x2={294} y1={bY + 18} y2={bY + 18} stroke={ui.accent} strokeWidth="3" />}
        </g>
        <Label x={269} y={bY + 44} anchor="middle" size={12} weight={700} color={ui.ink}>{pressed ? 'pressed: contacts closed' : 'button: hold to press'}</Label>

        {/* LED loop: led pin -> 330 Ω -> LED -> pin 9 */}
        <path d={`M${X[0] - 0},${pinXY(LED_GND_PIN).y} C${X[0] + 40},${pinXY(LED_GND_PIN).y} 170,160 214,160`} fill="none" stroke="#2b2b2e" strokeWidth="4.5" strokeLinecap="round" />
        <Wire pts={[[214, 160], [400, 160], [400, rY], [384, rY]]} />
        <Wire pts={[[214, rY], [222, rY]]} />
        <Resistor x1={222} y1={rY} x2={302} y2={rY} body={44} />
        <Label x={262} y={rY - 16} anchor="middle" size={12.5} weight={700} color={ui.ink}>{`${LED_R} Ω`}</Label>
        <Diode x1={312} y1={rY} x2={384} y2={rY} led glow={lit ? 1 : 0} />
        <Wire pts={[[302, rY], [312, rY]]} />
        <Label x={348} y={rY + 34} anchor="middle" size={12} color={ui.ink2}>red LED</Label>
        {lit && <Label x={348} y={rY + 50} anchor="middle" size={12} weight={700} color={ui.bad}>{fmtMa(res.amps)}</Label>}
        <Label x={300} y={186} anchor="middle" size={11.5} color={ui.ink2}>to ground</Label>

        {/* the LED wire, with a draggable end on the header */}
        <path d={curve(end, { x: 214, y: rY })} fill="none" stroke={ui.accent} strokeWidth="4.5" strokeLinecap="round" />
        <DragHandle
          svgRef={svgRef}
          x={end.x}
          y={end.y}
          label="LED wire end"
          valueText={`in pin ${ledPin}, ${pinAt(ledPin).name}`}
          onDrag={(p) => setDrag(p)}
          onDragEnd={onDragEnd}
          onStep={onStep}
        >
          <circle r="14" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <rect x="-7" y="-7" width="14" height="14" rx="3" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>

        {/* pin levels */}
        {ledV !== null && <Label x={206} y={rY + 24} anchor="middle" size={11.5} weight={700} color={ledV ? signal.high : signal.low}>{`${ledV} V`}</Label>}
        <Label x={206} y={bY - 14} anchor="middle" size={11.5} weight={700} color={btnV ? signal.high : signal.low}>{`${btnV} V`}</Label>

        {/* code */}
        <rect x={code.x} y={code.y} width={code.w} height={lines.length * LH + 16} rx="8" fill="#2e1f14" />
        {lines.map((ln, i) => {
          const y = code.y + 8 + i * LH;
          const on = i === hot;
          const changed = i === 3;
          return (
            <g key={i}>
              {on && <rect x={code.x + 4} y={y} width={code.w - 8} height={LH} rx="4" fill={ui.accent} />}
              <text x={code.x + 10} y={y + LH - 6} fontSize="12.5" style={{ fontFamily: MONO, whiteSpace: 'pre' }} fill={on ? '#fff' : changed && res.code === null ? '#ff9b8a' : '#fbeed6'} fontWeight={on ? 700 : 400}>
                {ln.replace(/ /g, ' ')}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', margin: '6px 12px 0' }}>
        <Readout label={`LED wire: pin ${ledPin}`} value={pinAt(ledPin).name} />
        <Readout label="LED current" value={fmtMa(res.amps)} tone={res.amps > 0.016 ? 'bad' : undefined} />
        <Readout label="GPIO 27 (button)" value={`${btnV} V, ${pressed ? 'pressed' : 'released'}`} />
      </div>
      <div className={`fk-panel${res.tone === 'ok' ? ' fk-panel--ok' : res.tone === 'bad' ? ' fk-panel--bad' : ''}`} aria-live="polite">
        <p>{res.text}</p>
      </div>
    </FigureFrame>
  );
}
