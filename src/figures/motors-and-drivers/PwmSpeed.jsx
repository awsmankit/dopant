import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Spinner } from './motorParts.jsx';
import { TT_MOTOR, UNO_PWM_HZ, dutyFromValue, averageVolts, idealRpm } from './motorsModel.js';

// Aha: the motor sees the full 6 V or nothing; the share of time on sets the average voltage, and the
// speed follows the average.

const W = 640;
const H = 300;
const SUPPLY = 6;
const FULL_RPM = TT_MOTOR[6].rpm;
const X0 = 70;
const P = 120; // one period, in viewBox units
const N = 3;
const YT = 70; // 6 V
const YB = 210; // 0 V
const vy = (v) => YB - (v / SUPPLY) * (YB - YT);
const WX = 545;
const WY = 130;

export default function PwmSpeed() {
  const svgRef = useRef(null);
  const [value, setValue] = useState(128);
  const d = dutyFromValue(value);
  const avg = averageVolts(d, SUPPLY);
  const rpm = idealRpm(d, FULL_RPM);
  const set = (v) => setValue(Math.max(0, Math.min(255, Math.round(v))));

  let wave = `M${X0},${YB}`;
  for (let k = 0; k < N; k++) {
    const s = X0 + k * P;
    const e = s + d * P;
    if (d > 0) wave += ` L${s},${YT} L${e},${YT} L${e},${YB}`;
    wave += ` L${s + P},${YB}`;
  }
  const periodMs = 1000 / UNO_PWM_HZ;
  const hx = X0 + d * P;
  const barW = 150;

  return (
    <FigureFrame
      title="Duty cycle sets the average voltage, and the speed"
      hint="Drag the orange handle on the falling edge of the first pulse."
      caption="The motor gets either the full 6 V or nothing, 490 times a second. The share of time on sets the average voltage, and the speed follows the average."
      illustrative="ideal motor with no load, whose speed is proportional to the average voltage; driver losses are ignored. Full speed is Adafruit's measured 250 rpm at 6 V for its TT motor. The wheel is the usual 65 mm one for TT motors, drawn by Dopant."
      description={`analogWrite value ${value}: duty cycle ${(d * 100).toFixed(1)} %, average ${avg.toFixed(2)} V of 6 V, ideal speed ${Math.round(rpm)} rpm of ${FULL_RPM}.`}
      controls={
        <>
          <Readout label="Code" value={`analogWrite(9, ${value})`} />
          <Readout label="Duty cycle" value={`${(d * 100).toFixed(1)} %`} />
          <Readout label="Average voltage" value={`${avg.toFixed(2)} V`} />
          <Readout label="Ideal speed" value={`${Math.round(rpm)} rpm`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="PWM voltage across a motor and the speed it gives">
        <Label x={X0} y={30} size={13} color={ui.ink} weight={800}>Voltage across the motor</Label>
        {/* axes */}
        <line x1={X0} x2={X0 + N * P + 10} y1={YB} y2={YB} stroke={ui.ink2} />
        <line x1={X0} x2={X0} y1={YB} y2={YT - 16} stroke={ui.ink2} />
        <Label x={X0 - 8} y={YT + 4} anchor="end" size={11.5}>6 V</Label>
        <Label x={X0 - 8} y={YB + 4} anchor="end" size={11.5}>0 V</Label>
        {/* one period marker */}
        <path d={`M${X0},${YB + 22} L${X0 + P},${YB + 22}`} stroke={ui.ink2} strokeWidth="1.2" />
        <path d={`M${X0},${YB + 16} v12 M${X0 + P},${YB + 16} v12`} stroke={ui.ink2} strokeWidth="1.2" />
        <Label x={X0 + P / 2} y={YB + 42} anchor="middle" size={11.5}>{`one period: ${periodMs.toFixed(2)} ms (${UNO_PWM_HZ} Hz)`}</Label>
        {/* on-time shading */}
        {Array.from({ length: N }, (_, k) => (
          <rect key={k} x={X0 + k * P} y={YT} width={d * P} height={YB - YT} fill={ui.accent} opacity="0.1" />
        ))}
        <path d={wave} fill="none" stroke={ui.ink} strokeWidth="2.6" strokeLinejoin="round" />
        {/* average */}
        <line x1={X0} x2={X0 + N * P} y1={vy(avg)} y2={vy(avg)} stroke={ui.blue} strokeWidth="2.4" strokeDasharray="7 5" />
        <Label x={X0 + N * P} y={avg > 5 ? vy(avg) + 18 : vy(avg) - 7} anchor="end" size={12.5} color={ui.blue} weight={800}>{`average ${avg.toFixed(2)} V`}</Label>
        <Label x={X0 + P * 1.5} y={YT - 10} anchor="middle" size={11.5} color={ui.accent}>{`on ${(d * 100).toFixed(0)} % of each period`}</Label>

        <DragHandle
          svgRef={svgRef}
          x={hx}
          y={(YT + YB) / 2}
          axis="x"
          label="Duty cycle: where the pulse ends"
          valueText={`${(d * 100).toFixed(1)} percent, analogWrite ${value}`}
          onDrag={({ x }) => set(((x - X0) / P) * 255)}
          onStep={(dir, big) => set(value + dir * (big ? 16 : 1))}
        />

        {/* wheel and speed */}
        <Label x={WX} y={30} anchor="middle" size={13} color={ui.ink} weight={800}>Wheel</Label>
        {/* a 65 mm robot wheel, face on: rubber tyre with tread blocks on a yellow hub (drawn by Dopant) */}
        <defs>
          <radialGradient id="pwm-tyre" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.72" stopColor="#2a2a2d" />
            <stop offset="0.86" stopColor="#3b3c40" />
            <stop offset="1" stopColor="#161618" />
          </radialGradient>
          <radialGradient id="pwm-hub" cx="0.42" cy="0.38" r="0.7">
            <stop offset="0" stopColor="#ffe27a" />
            <stop offset="0.7" stopColor="#f2c230" />
            <stop offset="1" stopColor="#c99a12" />
          </radialGradient>
        </defs>
        <circle cx={WX + 3} cy={WY + 5} r="49" fill="#000" opacity="0.15" />
        <circle cx={WX} cy={WY} r="49" fill="url(#pwm-tyre)" />
        <Spinner cx={WX} cy={WY} speed={(rpm / FULL_RPM) * 1.6} radius={50}>
          {Array.from({ length: 28 }, (_, i) => (
            <rect key={i} x="-2.2" y="-49.5" width="4.4" height="6" rx="1" fill="#141416" transform={`rotate(${(i * 360) / 28})`} />
          ))}
          <circle r="33" fill="url(#pwm-hub)" stroke="#a87f0c" strokeWidth="1" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <path key={a} d="M10,-6 L27,-11 A29,29 0 0 1 27,11 L10,6 Z" fill="#2a2a2d" opacity="0.85" transform={`rotate(${a + 30})`} />
          ))}
          <circle r="10" fill="#f2c230" stroke="#a87f0c" strokeWidth="1" />
          <path d="M-3.2,-2 h6.4 v4 h-6.4 Z" fill="#3a2a05" />
          <circle cx="-14" cy="-20" r="5" fill="#fff" opacity="0.25" />
        </Spinner>
        <rect x={WX - barW / 2} y={WY + 70} width={barW} height={14} rx="7" fill="#fffaf0" stroke={ui.grid} />
        <rect x={WX - barW / 2} y={WY + 70} width={(barW * rpm) / FULL_RPM} height={14} rx="7" fill={ui.ok} />
        <Label x={WX} y={WY + 104} anchor="middle" size={13} color={ui.ok} weight={800}>{`${Math.round(rpm)} of ${FULL_RPM} rpm`}</Label>
        <Label x={WX} y={WY + 120} anchor="middle" size={11}>ideal, no load</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
