import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Diode, Mosfet, Ground, Dot, ValueKnob } from '../electronics/schematic.jsx';
import { Clickable, ClickStyles, Motor } from './motorParts.jsx';
import { PIN, motorCurrent, overPin, drainAfterTurnOff } from './motorsModel.js';

// Aha: the motor's current dwarfs the pin's limit (the pin only drives the MOSFET's gate), and at
// switch-off the coil's current needs the diode's path or the switch sees a spike.

const W = 640;
const H = 470;
const SUPPLY = 6;
const DIODE_DROP = 0.8; // drawing only: the chapter says "one diode drop", no number
const MX = 210; // motor and switch column
const DX = 290; // diode column
const TOP = 46;
const NODE = 196; // the MOSFET's drain

// current bar
const BX = 420;
const BY0 = 262;
const BY1 = 56;
const IMAX = 1.6;
const by = (i) => BY0 - (i / IMAX) * (BY0 - BY1);

// drain-voltage strip
const PX0 = 90;
const PX1 = 620;
const PY0 = 448;
const PY1 = 366;
const VMAX = 12;
const py = (v) => PY0 - (v / VMAX) * (PY0 - PY1);

const ma = (i) => (i < 1 ? `${Math.round(i * 1000)} mA` : `${i.toFixed(2)} A`);

export default function PinAndKick() {
  const svgRef = useRef(null);
  const [load, setLoad] = useState(0);
  const [pinHigh, setPinHigh] = useState(true);
  const [diode, setDiode] = useState(true);
  const [kick, setKick] = useState(false); // the moment just after switch-off

  useEffect(() => {
    if (!kick) return undefined;
    const t = setTimeout(() => setKick(false), 2500);
    return () => clearTimeout(t);
  }, [kick]);

  const i = motorCurrent(SUPPLY, load);
  const over = overPin(i);
  const flowing = pinHigh ? i : 0;
  const offV = drainAfterTurnOff(SUPPLY, diode, DIODE_DROP);
  const togglePin = () => {
    if (pinHigh) setKick(true);
    else setKick(false);
    setPinHigh(!pinHigh);
  };
  const loadText = load === 0 ? 'free' : load === 1 ? 'stalled' : `${Math.round(load * 100)} % of stall`;

  // the voltage trace: on (0 V) for the first part, then what happens at switch-off
  const tOff = PX0 + 160;
  const trace = [];
  trace.push([PX0, py(0.15)], [tOff, py(0.15)]);
  let spike = false;
  if (!pinHigh) {
    if (offV !== null) {
      trace.push([tOff, py(offV)], [tOff + 60, py(offV)]);
      for (let k = 0; k <= 10; k++) {
        const x = tOff + 60 + k * 16;
        trace.push([x, py(SUPPLY + (offV - SUPPLY) * Math.exp(-k / 2.5))]);
      }
      trace.push([PX1, py(SUPPLY)]);
    } else {
      spike = true;
      trace.push([tOff, PY1 - 22]);
    }
  } else {
    trace.push([PX1, py(0.15)]);
  }
  const traceD = trace.map(([x, y], k) => `${k ? 'L' : 'M'}${x},${y}`).join('');

  return (
    <FigureFrame
      title="A pin, a motor and the kick at switch-off"
      hint="Drag the load knob up to stall the motor, then click Pin 9 to switch it off, with and without the diode."
      caption="The pin only drives the MOSFET's gate; the motor current, many times the pin's limit, flows through the MOSFET. At switch-off the coil keeps its current going: the diode gives it a path, otherwise the switch sees a spike."
      illustrative="motor current is a straight line between Adafruit's measured no-load (0.16 A) and stall (1.5 A) currents at 6 V. The voltage trace is a sketch of the shape, not to time scale."
      description={`Motor on 6 V, load ${loadText}, current ${ma(i)}: ${over.recommended.toFixed(0)} times the pin's 20 mA recommended limit and ${over.absMax.toFixed(1)} times its 40 mA absolute maximum. Pin 9 is ${pinHigh ? 'HIGH, MOSFET on' : 'LOW, MOSFET off'}. Flyback diode ${diode ? 'fitted' : 'removed'}. ${!pinHigh ? (diode ? 'At switch-off the drain sits one diode drop above 6 V while the current dies away through the diode.' : 'At switch-off the drain voltage spikes far above 6 V.') : ''}`}
      controls={
        <>
          <Readout label="Motor current" value={ma(i)} />
          <Readout label="Times the pin's 20 mA" value={`${over.recommended.toFixed(0)} ×`} tone="bad" />
          <Readout
            label="Switch voltage at turn-off"
            value={offV === null ? 'spike, no limit' : '6 V + one diode drop'}
            tone={offV === null ? 'bad' : 'good'}
          />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Low-side MOSFET switching a motor, with a flyback diode">
        <ClickStyles />
        {/* supply rail */}
        <Label x={MX} y={TOP - 14} anchor="middle" size={14} color={ui.ink} weight={800}>+6 V</Label>
        <Wire pts={[[MX, TOP], [DX, TOP]]} amps={kick && diode ? -0.5 : 0} />
        <Wire pts={[[MX, TOP], [MX, 92]]} amps={flowing ? flowing : kick && diode ? 0.5 : 0} />
        <Motor x={MX} y={118} speed={pinHigh ? (1 - load) * 1.2 : 0} />
        <Wire pts={[[MX, 144], [MX, NODE]]} amps={flowing ? flowing : kick && diode ? 0.5 : 0} />
        <Dot x={MX} y={NODE} />

        {/* flyback diode, clickable */}
        <Clickable onClick={() => setDiode(!diode)} label={diode ? 'Remove the flyback diode' : 'Fit the flyback diode'} pressed={diode}>
          <rect x={DX - 30} y={TOP + 4} width={60} height={NODE - TOP - 8} rx="10" fill="transparent" stroke={ui.accent} strokeDasharray="4 4" strokeWidth="1.4" opacity={0.55} className="md-focus" />
          {diode ? (
            <>
              <Wire pts={[[MX, NODE], [DX, NODE], [DX, 150]]} amps={kick ? 0.5 : 0} />
              <Diode x1={DX} y1={150} x2={DX} y2={90} />
              <Wire pts={[[DX, 90], [DX, TOP]]} amps={kick ? 0.5 : 0} />
              <Label x={DX + 18} y={122} size={12.5} color={ui.ink} weight={700}>diode</Label>
            </>
          ) : (
            <>
              <Wire pts={[[MX, NODE], [DX - 30, NODE]]} color={ui.grid} />
              <Label x={DX} y={118} anchor="middle" size={12} color={ui.ink2}>no diode</Label>
            </>
          )}
          <Label x={DX + 18} y={140} size={11} color={ui.accent}>click</Label>
        </Clickable>

        {/* MOSFET and ground */}
        <Mosfet x={MX - 20} y={NODE + 36} on={pinHigh ? 1 : 0} />
        <Wire pts={[[MX, NODE], [MX, NODE + 2]]} amps={flowing} />
        <Wire pts={[[MX, NODE + 70], [MX, NODE + 80]]} amps={flowing} />
        <Ground x={MX} y={NODE + 80} />
        <Label x={MX + 14} y={NODE + 40} size={12} color={ui.ink2}>MOSFET</Label>
        {spike && (
          <g>
            <circle cx={MX} cy={NODE} r="16" fill={ui.bad} opacity="0.2" />
            <Label x={MX - 18} y={NODE - 8} anchor="end" size={13} color={ui.bad} weight={800}>spike!</Label>
          </g>
        )}

        {/* the pin drives only the gate */}
        <Wire pts={[[86, NODE + 36], [MX - 50, NODE + 36]]} color={pinHigh ? ui.accent : ui.ink} />
        <Clickable onClick={togglePin} label={pinHigh ? 'Switch pin 9 LOW (motor off)' : 'Switch pin 9 HIGH (motor on)'} pressed={pinHigh}>
          <rect x={18} y={NODE + 14} width={72} height={44} rx="8" fill={pinHigh ? '#fde4cf' : '#fffaf0'} stroke={pinHigh ? ui.accent : ui.ink2} strokeWidth="2" />
          <rect x={14} y={NODE + 10} width={80} height={52} rx="10" fill="none" stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
          <Label x={54} y={NODE + 32} anchor="middle" size={12.5} color={ui.ink} weight={700}>Pin 9</Label>
          <Label x={54} y={NODE + 50} anchor="middle" size={12.5} color={pinHigh ? ui.accent : ui.ink2} weight={800}>{pinHigh ? 'HIGH' : 'LOW'}</Label>
        </Clickable>
        <Label x={54} y={NODE + 80} anchor="middle" size={11} color={ui.accent}>click</Label>
        <Label x={124} y={NODE + 28} anchor="middle" size={11} color={ui.ink2}>gate only</Label>

        {/* load knob */}
        <Label x={70} y={52} anchor="middle" size={12} color={ui.ink} weight={700}>load</Label>
        <Label x={96} y={76} size={11} color={ui.ink2}>stalled</Label>
        <Label x={96} y={160} size={11} color={ui.ink2}>free</Label>
        <ValueKnob svgRef={svgRef} x={70} y={118} length={84} value={load} min={0} max={1} scale="linear" step={0.05} onChange={setLoad} label="Load on the motor shaft" valueText={loadText} />
        <path d={`M86,118 L${MX - 30},118`} stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="3 4" />

        {/* current bar */}
        <Label x={BX + 25} y={30} anchor="middle" size={13} color={ui.ink} weight={800}>Current</Label>
        <rect x={BX} y={BY1} width={50} height={BY0 - BY1} fill="#fffaf0" stroke={ui.grid} />
        <rect x={BX} y={by(i)} width={50} height={BY0 - by(i)} fill={ui.accent} opacity={pinHigh ? 0.85 : 0.3} />
        {[0, 0.5, 1, 1.5].map((t) => (
          <g key={t}>
            <line x1={BX - 5} x2={BX} y1={by(t)} y2={by(t)} stroke={ui.ink2} />
            <Label x={BX - 8} y={by(t) + 4} anchor="end" size={11}>{t} A</Label>
          </g>
        ))}
        <Label x={BX + 58} y={by(i) + 5} size={12.5} color={ui.accent} weight={800}>motor {ma(i)}</Label>
        <rect x={BX} y={by(PIN.absMax)} width={50} height={BY0 - by(PIN.absMax)} fill={ui.bad} />
        <path d={`M${BX + 52},${by(PIN.absMax) + 1} L${BX + 66},${BY0 + 20}`} stroke={ui.bad} strokeWidth="1.4" />
        <Label x={BX + 68} y={BY0 + 22} size={11.5} color={ui.bad} weight={700}>a pin: 20 mA,</Label>
        <Label x={BX + 68} y={BY0 + 37} size={11.5} color={ui.bad} weight={700}>40 mA at most</Label>

        {/* drain voltage strip */}
        <Label x={PX0} y={PY1 - 30} size={12.5} color={ui.ink} weight={700}>Voltage at the MOSFET</Label>
        <line x1={PX0} x2={PX1} y1={PY0} y2={PY0} stroke={ui.ink2} />
        <line x1={PX0} x2={PX0} y1={PY0} y2={PY1 - 10} stroke={ui.ink2} />
        <line x1={PX0} x2={PX1} y1={py(SUPPLY)} y2={py(SUPPLY)} stroke={ui.grid} strokeDasharray="4 4" />
        <Label x={PX0 - 6} y={py(SUPPLY) + 4} anchor="end" size={11}>6 V</Label>
        <Label x={PX0 - 6} y={PY0 + 4} anchor="end" size={11}>0 V</Label>
        <Label x={PX0 + 6} y={PY0 - 8} size={11}>{pinHigh ? 'on: near 0 V' : 'on'}</Label>
        {!pinHigh && <line x1={tOff} x2={tOff} y1={PY0} y2={PY0 + 6} stroke={ui.ink2} />}
        {!pinHigh && <Label x={tOff} y={PY0 + 20} anchor="middle" size={11}>switch-off</Label>}
        <path d={traceD} fill="none" stroke={spike ? ui.bad : ui.blue} strokeWidth="2.6" strokeLinejoin="round" />
        {spike && (
          <>
            <path d={`M${tOff},${PY1 - 22} l-6,10 l12,0 Z`} fill={ui.bad} />
            <Label x={tOff + 12} y={PY1 - 8} size={12} color={ui.bad} weight={800}>far above 6 V: off the scale</Label>
          </>
        )}
        {!pinHigh && !spike && (
          <Label x={tOff + 8} y={py(offV) - 8} size={11.5} color={ui.ok} weight={700}>6 V + one diode drop, then dies away</Label>
        )}
      </SchematicSvg>
    </FigureFrame>
  );
}
