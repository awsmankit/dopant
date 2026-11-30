import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { SchematicSvg, Label, Wire } from '../electronics/schematic.jsx';
import { Clickable, ClickStyles } from './motorParts.jsx';
import { MICROSTEP_PINS, stepperCoils, stepperAngle, stepsPerRev } from './motorsModel.js';

// Aha: one pulse on STEP = one (micro)step. The driver sets the two coil currents; the rotor points
// along their combined field. Shaft angle = steps × 1.8° ÷ microsteps.

const W = 640;
const H = 380;
const RES = [1, 2, 4, 8, 16];
const MX = 455;
const MY = 170;
const RS = 112; // stator radius
const STEP_DEG = 1.8;

const fmtDeg = (v) => `${Number(v.toFixed(4))}°`;

function Pole({ angle, level }) {
  // angle: maths degrees (0 = right, 90 = up). level: -100..100, positive = this pole faces "north"
  const rad = (angle * Math.PI) / 180;
  const x = MX + (RS - 22) * Math.cos(rad);
  const y = MY - (RS - 22) * Math.sin(rad);
  const a = Math.abs(level) / 100;
  const color = level > 0 ? signal.high : signal.low;
  return (
    <g transform={`translate(${x} ${y}) rotate(${-angle})`}>
      <rect x={-14} y={-20} width={36} height={40} rx="5" fill="#e9e1d2" stroke={ui.ink2} strokeWidth="1.5" />
      <rect x={-14} y={-20} width={36} height={40} rx="5" fill={color} opacity={0.12 + 0.78 * a} />
    </g>
  );
}

export default function StepperStepDir() {
  const svgRef = useRef(null);
  const [micro, setMicro] = useState(1);
  const [k, setK] = useState(0);
  const [dirHigh, setDirHigh] = useState(true);
  const [running, setRunning] = useState(false);
  const [flash, setFlash] = useState(0);

  const step = () => {
    setK((v) => v + (dirHigh ? 1 : -1));
    setFlash((f) => f + 1);
  };
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(step, 300);
    return () => clearInterval(t);
  });

  const cycleRes = () => {
    setMicro(RES[(RES.indexOf(micro) + 1) % RES.length]);
    setK(0);
  };
  const c = stepperCoils(k, micro);
  const shaft = stepperAngle(k, STEP_DEG, micro);
  const ms = MICROSTEP_PINS[micro];
  const rad = (c.electrical * Math.PI) / 180;
  const rx = Math.cos(rad);
  const ry = -Math.sin(rad);

  const pinBox = (y, h = 40) => ({ x: 40, y, width: 120, height: h, rx: 8 });

  return (
    <FigureFrame
      title="STEP, DIR and microsteps"
      hint="Click the STEP pin to send pulses; click DIR to reverse; click the MS pins to change the step size."
      caption="Each pulse on STEP moves the field one (micro)step, and the rotor follows. Shaft angle = steps × 1.8° ÷ microsteps, so 200 full steps or 3200 sixteenth-steps make one turn."
      illustrative="the drawing shows one turn of the coils' field with a two-pole rotor. A real 200-step motor's shaft turns 7.2° (four full steps) for each such turn. Coil currents follow the A4988 datasheet's table; changing the step size here returns to the driver's home position."
      description={`Microstep 1/${micro} (MS1 ${ms[0]}, MS2 ${ms[1]}, MS3 ${ms[2]}). DIR ${dirHigh ? 'HIGH' : 'LOW'}. ${k} steps sent from home. Coil 1 at ${c.coil1} %, coil 2 at ${c.coil2} % of the current limit. Shaft angle ${fmtDeg(shaft)}; ${stepsPerRev(STEP_DEG, micro)} steps per turn.`}
      controls={
        <>
          <Readout label="Steps sent" value={`${k}`} />
          <Readout label="Shaft angle" value={fmtDeg(shaft)} />
          <Readout label="Steps per turn" value={`${stepsPerRev(STEP_DEG, micro)}`} />
          <Button onClick={() => setRunning(!running)} primary={!running}>{running ? 'Stop' : 'Run'}</Button>
          <Button onClick={() => { setRunning(false); setK(0); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A4988 driver and a two-coil stepper motor">
        <ClickStyles />
        {/* driver */}
        <rect x={20} y={36} width={200} height={300} rx="10" fill="#2f3b2f" />
        <text x={120} y={62} textAnchor="middle" fontSize="15" fontWeight="800" fill="#f3efe4">A4988</text>

        <Clickable onClick={step} label="STEP pin: send one pulse">
          <rect {...pinBox(80)} fill="#fde4cf" stroke={ui.accent} strokeWidth="2" />
          <rect {...pinBox(76, 48)} x={36} width={128} fill="none" stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
          <text x={56} y={105} fontSize="14" fontWeight="800" fill={ui.ink}>STEP</text>
          <path key={flash} d="M108,110 h8 v-16 h12 v16 h8" fill="none" stroke={ui.accent} strokeWidth="2.4" />
        </Clickable>
        <Clickable onClick={() => setDirHigh(!dirHigh)} label={`DIR pin, now ${dirHigh ? 'HIGH' : 'LOW'}: click to flip`} pressed={dirHigh}>
          <rect {...pinBox(136)} fill={dirHigh ? '#fde4cf' : '#dfe7f5'} stroke={dirHigh ? ui.accent : ui.blue} strokeWidth="2" />
          <rect {...pinBox(132, 48)} x={36} width={128} fill="none" stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
          <text x={56} y={161} fontSize="14" fontWeight="800" fill={ui.ink}>DIR</text>
          <text x={146} y={161} textAnchor="end" fontSize="14" fontWeight="800" fill={dirHigh ? ui.accent : ui.blue}>{dirHigh ? 'HIGH' : 'LOW'}</text>
        </Clickable>
        <Clickable onClick={cycleRes} label={`Microstep pins, now 1/${micro} step: click for the next size`}>
          <rect {...pinBox(192, 74)} fill="#f3efe4" stroke={ui.ink2} strokeWidth="2" />
          <rect {...pinBox(188, 82)} x={36} width={128} fill="none" stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
          {['MS1', 'MS2', 'MS3'].map((n, i) => (
            <g key={n}>
              <text x={58 + i * 36} y={214} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ink}>{n}</text>
              <text x={58 + i * 36} y={232} textAnchor="middle" fontSize="13" fontWeight="800" fill={ms[i] === 'H' ? ui.accent : ui.blue}>{ms[i]}</text>
            </g>
          ))}
          <text x={100} y={256} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>{micro === 1 ? 'full step' : `1/${micro} step`}</text>
        </Clickable>
        <text x={120} y={300} textAnchor="middle" fontSize="11.5" fill="#e6dfcf">click the pins</text>
        <text x={212} y={110} textAnchor="end" fontSize="11" fill="#e6dfcf">coil 1</text>
        <text x={212} y={250} textAnchor="end" fontSize="11" fill="#e6dfcf">coil 2</text>

        {/* wires to the coils */}
        <Wire pts={[[220, 100], [300, 100], [300, MY], [MX - RS - 4, MY]]} color={c.coil1 >= 0 ? signal.high : signal.low} />
        <Wire pts={[[220, 240], [270, 240], [270, 316], [MX, 316], [MX, MY + RS + 4]]} color={c.coil2 >= 0 ? signal.high : signal.low} />

        {/* motor */}
        <circle cx={MX} cy={MY} r={RS} fill="#f3efe4" stroke={ui.ink2} strokeWidth="3" />
        <Pole angle={0} level={c.coil1} />
        <Pole angle={180} level={-c.coil1} />
        <Pole angle={90} level={c.coil2} />
        <Pole angle={270} level={-c.coil2} />
        <Label x={MX + RS + 6} y={MY - 18} size={11.5} color={ui.ink} weight={700}>coil 1</Label>
        <Label x={MX + 10} y={MY - RS - 8} size={11.5} color={ui.ink} weight={700}>coil 2</Label>
        <circle cx={MX} cy={MY} r={46} fill="#d7d0c2" stroke={ui.ink2} strokeWidth="1.5" />
        <line x1={MX - rx * 40} y1={MY - ry * 40} x2={MX + rx * 40} y2={MY + ry * 40} stroke={ui.ink} strokeWidth="10" strokeLinecap="round" />
        <line x1={MX} y1={MY} x2={MX + rx * 40} y2={MY + ry * 40} stroke={signal.high} strokeWidth="10" strokeLinecap="round" />
        <circle cx={MX} cy={MY} r="5" fill="#f3efe4" />
        <Label x={MX + rx * 62} y={MY + ry * 62 + 4} anchor="middle" size={12} color={signal.high} weight={800}>N</Label>

        {/* coil current bars */}
        {[['coil 1', c.coil1, 340], ['coil 2', c.coil2, 362]].map(([n, v, y]) => (
          <g key={n}>
            <Label x={548} y={y + 4} anchor="end" size={11} color={ui.ink}>{`${n} ${v} %`}</Label>
            <rect x={556} y={y - 6} width={78} height={12} fill="#fffaf0" stroke={ui.grid} />
            <line x1={595} x2={595} y1={y - 8} y2={y + 8} stroke={ui.ink2} />
            <rect x={v >= 0 ? 595 : 595 + (v / 100) * 39} y={y - 6} width={(Math.abs(v) / 100) * 39} height={12} fill={v >= 0 ? signal.high : signal.low} />
          </g>
        ))}
      </SchematicSvg>
    </FigureFrame>
  );
}
