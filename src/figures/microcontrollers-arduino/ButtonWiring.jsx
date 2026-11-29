import { useRef, useState } from 'react';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal, materials } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Resistor, Dot } from '../electronics/schematic.jsx';
import { SOCKETS, buttonReading } from './mcuModel.js';

// Finish the wiring of a push button to an Uno: drag the loose end of each wire into a socket, press
// the button, and switch the internal pull-up on and off by clicking the pinMode line. The read-out
// shows what digitalRead(2) returns, and warns about a floating pin or a short circuit.

const WIDE = { W: 660, H: 330, inside: [0, 0], code: [0, 0] };
const NARROW = { W: 420, H: 545, inside: [-328, 236], code: [-264, 228] };
const SOCK = { '5V': { x: 98, y: 96 }, GND: { x: 98, y: 166 }, D2: { x: 98, y: 236 } };
const LEG = { a: { x: 282, y: 132 }, b: { x: 282, y: 192 } };
const LOOSE = { a: { x: 200, y: 110 }, b: { x: 200, y: 214 } };
const SNAP = 30;
const OPTIONS = [null, ...SOCKETS];

const snap = (p) => {
  for (const s of SOCKETS) if (Math.hypot(p.x - SOCK[s].x, p.y - SOCK[s].y) <= SNAP) return s;
  return null;
};
const READ_COLOR = { HIGH: signal.high, LOW: signal.low, random: signal.unknown, short: ui.bad };
const READ_TEXT = { HIGH: 'HIGH', LOW: 'LOW', random: 'random', short: 'short!' };

function WireEnd({ svgRef, leg, end, socket, color, onMove, onDrop, name }) {
  const pos = socket ? SOCK[socket] : end;
  const d = `M${LEG[leg].x},${LEG[leg].y} C${LEG[leg].x - 70},${LEG[leg].y} ${pos.x + 80},${pos.y} ${pos.x},${pos.y}`;
  const step = (dir) => {
    const i = OPTIONS.indexOf(socket ?? null);
    onDrop(OPTIONS[(i + dir + OPTIONS.length) % OPTIONS.length], true);
  };
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <DragHandle
        svgRef={svgRef}
        x={pos.x}
        y={pos.y}
        label={`${name} wire end`}
        valueText={socket ? `in socket ${socket}` : 'not plugged in'}
        onDrag={(p) => onMove(p)}
        onDragEnd={() => onDrop(undefined)}
        onStep={(dir) => step(dir)}
      >
        <circle r="13" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
        <rect x="-7" y="-7" width="14" height="14" rx="3" fill={color} stroke="#fff" strokeWidth="2" />
      </DragHandle>
    </g>
  );
}

export default function ButtonWiring() {
  const svgRef = useRef(null);
  const lay = useContainerWidth(svgRef) < 560 ? NARROW : WIDE;
  const { W, H } = lay;
  const [ends, setEnds] = useState({ a: { socket: 'D2', p: SOCK.D2 }, b: { socket: null, p: LOOSE.b } });
  const [pullup, setPullup] = useState(false);
  const [pressed, setPressed] = useState(false);
  const res = buttonReading({ a: ends.a.socket, b: ends.b.socket, pullup, pressed });

  const move = (leg) => (p) => setEnds((e) => ({ ...e, [leg]: { socket: null, p } }));
  const drop = (leg) => (target, fromKeys) =>
    setEnds((e) => {
      const s = fromKeys ? target : snap(e[leg].p);
      return { ...e, [leg]: { socket: s, p: s ? SOCK[s] : fromKeys ? LOOSE[leg] : e[leg].p } };
    });
  const togglePress = () => setPressed((v) => !v);
  const tone = res.tone === 'ok' ? 'fk-panel--ok' : res.tone === 'bad' ? 'fk-panel--bad' : '';
  const code = pullup ? 'pinMode(2, INPUT_PULLUP);' : 'pinMode(2, INPUT);';

  return (
    <FigureFrame
      title="Wire a button so the pin always has a level"
      kind="interactive"
      hint="Drag the loose wire end into the GND socket, click the button to press it, then click the pinMode line to turn the pull-up on."
      caption="A pin that is connected to nothing floats and reads at random. With the internal pull-up on and the button to ground, the pin reads HIGH when released and LOW when pressed."
      illustrative="the header shows only the three sockets used here."
      description={`Wire one goes to ${ends.a.socket ?? 'nothing'}, wire two to ${ends.b.socket ?? 'nothing'}. The button is ${pressed ? 'pressed' : 'released'} and the sketch uses ${code} digitalRead(2) gives ${READ_TEXT[res.read]}. ${res.text}`}
      controls={
        <>
          <Button onClick={togglePress} aria-pressed={pressed}>{pressed ? 'Release button' : 'Press button'}</Button>
          <Button onClick={() => setPullup((v) => !v)} aria-pressed={pullup}>{pullup ? 'Pull-up on' : 'Pull-up off'}</Button>
          <Button onClick={() => { setEnds({ a: { socket: 'D2', p: SOCK.D2 }, b: { socket: null, p: LOOSE.b } }); setPullup(false); setPressed(false); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="An Arduino header, a push button and two wires to connect">
        {/* header */}
        <rect x="34" y="50" width="96" height="222" rx="8" fill="#1f6f8b" />
        <Label x={82} y={40} anchor="middle" size={12} weight={700} color={ui.ink}>Arduino Uno</Label>
        {SOCKETS.map((s) => (
          <g key={s}>
            <rect x={SOCK[s].x - 9} y={SOCK[s].y - 9} width="18" height="18" fill="#111" />
            <text x={SOCK[s].x - 18} y={SOCK[s].y + 5} textAnchor="end" fontSize="13" fontWeight="700" fill="#fff">{s}</text>
          </g>
        ))}

        {/* button */}
        <g
          role="button"
          tabIndex={0}
          aria-label={pressed ? 'Release the button' : 'Press the button'}
          aria-pressed={pressed}
          onClick={togglePress}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              togglePress();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x="290" y="118" width="88" height="88" rx="6" fill="#3a3a3e" />
          {[132, 192].map((y) => <rect key={y} x="280" y={y - 3} width="12" height="6" fill={materials.solder.color} />)}
          <circle cx="334" cy="162" r={pressed ? 24 : 28} fill={pressed ? ui.accent : '#2b2b2e'} stroke="#888" strokeWidth="3" />
          <Label x={334} y={226} anchor="middle" size={12} weight={700} color={ui.ink}>{pressed ? 'pressed' : 'click to press'}</Label>
        </g>
        <WireEnd svgRef={svgRef} leg="a" name="First" end={ends.a.p} socket={ends.a.socket} color={ui.blue} onMove={move('a')} onDrop={drop('a')} />
        <WireEnd svgRef={svgRef} leg="b" name="Second" end={ends.b.p} socket={ends.b.socket} color="#2a6b43" onMove={move('b')} onDrop={drop('b')} />

        {/* inside the chip: the optional pull-up */}
        <g transform={`translate(${lay.inside.join(' ')})`}>
        <rect x="430" y="40" width="216" height="200" rx="8" fill="#fffaf0" stroke={ui.ink2} strokeDasharray="5 4" />
        <Label x={538} y={58} anchor="middle" size={12} weight={700} color={ui.ink}>inside pin 2</Label>
        <Label x={470} y={80} anchor="middle" size={12} weight={700} color={signal.high}>5 V</Label>
        <Wire pts={[[470, 86], [470, 92]]} />
        <g stroke={ui.ink} strokeWidth="2.2" strokeLinecap="round" fill={ui.paper}>
          <path d={pullup ? 'M470,92 L470,116' : 'M470,92 L488,112'} />
          <circle cx="470" cy="92" r="3.5" />
          <circle cx="470" cy="116" r="3.5" />
        </g>
        <Label x={494} y={102} size={10.5} color={ui.ink2}>{pullup ? 'on' : 'off'}</Label>
        <Resistor x1={470} y1={116} x2={470} y2={176} body={44} color={pullup ? ui.ink : '#c9b48e'} />
        <Label x={484} y={142} size={11} color={pullup ? ui.ink : ui.ink2}>20–50 kΩ</Label>
        <Wire pts={[[470, 176], [470, 206], [530, 206]]} color={pullup ? ui.ink : '#c9b48e'} />
        <Wire pts={[[436, 206], [470, 206]]} />
        <Dot x={470} y={206} />
        <Label x={440} y={224} size={11}>pin</Label>
        <path d="M530,190 L562,206 L530,222Z" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
        <Label x={604} y={196} anchor="middle" size={11}>digitalRead(2)</Label>
        <rect x="568" y="202" width="72" height="28" rx="6" fill={READ_COLOR[res.read]} />
        <text x="604" y="221" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">{READ_TEXT[res.read]}</text>

        </g>
        {/* the code line that turns it on */}
        <g transform={`translate(${lay.code.join(' ')})`}>
        <g
          role="button"
          tabIndex={0}
          aria-label={`Sketch line ${code} Click to switch the pull-up ${pullup ? 'off' : 'on'}`}
          aria-pressed={pullup}
          onClick={() => setPullup((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setPullup((v) => !v);
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x="300" y="262" width="346" height="40" rx="8" fill="#2e1f14" stroke={ui.accent} strokeWidth="2" />
          <text x="314" y="288" fontSize="15" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }} fill="#fbeed6">{code}</text>
          <text x="634" y="288" textAnchor="end" fontSize="11" fill={ui.accentSoft}>click</text>
        </g>
        </g>
      </SchematicSvg>
      <div className={`fk-panel ${tone}`} aria-live="polite">
        <p>{res.text}</p>
      </div>
    </FigureFrame>
  );
}
