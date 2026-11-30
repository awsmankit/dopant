import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { SERVO, servoAngle } from './motorsModel.js';

// Aha: the servo's angle is set by how long the pulse is, nothing else; the pulse repeats every 20 ms.

const W = 640;
const H = 370;
const TX0 = 60;
const TX1 = 470; // 0 to 3000 µs, enlarged
const SPAN = 3000;
const tx = (us) => TX0 + (us / SPAN) * (TX1 - TX0);
const YH = 62;
const YL = 128;
const CX = 320;
const CY = 300;
const R = 92;

const polar = (deg, r) => {
  const phi = ((180 + deg) * Math.PI) / 180;
  return [CX + r * Math.cos(phi), CY + r * Math.sin(phi)];
};

export default function ServoPulse() {
  const svgRef = useRef(null);
  const [us, setUs] = useState(1500);
  const angle = servoAngle(us);
  const set = (v) => setUs(Math.round(Math.max(SERVO.minUs, Math.min(SERVO.maxUs, v))));
  const [hx, hy] = polar(angle, R - 8);

  return (
    <FigureFrame
      title="Pulse width sets the servo angle"
      hint="Drag the orange handle on the end of the pulse and watch the horn turn."
      caption="Every 20 ms (50 times a second) the board sends one pulse. Its width, not the voltage or the duty cycle, tells the servo where to point."
      illustrative="this servo turns 0° to 180° over 544 to 2400 µs, the Arduino Servo library's default range. Real servos vary: the library's notes put 1000 µs at one end and 2000 µs at the other on standard servos, and many respond from 700 to 2300 µs."
      description={`Pulse width ${us} µs in a 20 ms frame: the horn points at ${angle.toFixed(0)} degrees, from 0 at 544 µs to 180 at 2400 µs.`}
      controls={
        <>
          <Readout label="Pulse width" value={`${us} µs`} />
          <Readout label="Angle" value={`${angle.toFixed(0)}°`} />
          <Readout label="Code" value={`writeMicroseconds(${us})`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A servo pulse and the horn angle it sets">
        <Label x={TX0} y={30} size={13} color={ui.ink} weight={800}>Signal wire, one 20 ms frame (first 3 ms enlarged)</Label>
        {/* axis with a break */}
        <line x1={TX0} x2={TX1 + 14} y1={YL} y2={YL} stroke={ui.grid} strokeWidth="1.5" />
        <path d={`M${TX1 + 18},${YL + 8} l8,-16 M${TX1 + 26},${YL + 8} l8,-16`} stroke={ui.ink2} strokeWidth="1.5" />
        <line x1={TX1 + 38} x2={600} y1={YL} y2={YL} stroke={ui.grid} strokeWidth="1.5" />
        {/* the pulse and the next one */}
        <path d={`M${TX0 - 20},${YL} L${tx(0)},${YL} L${tx(0)},${YH} L${tx(us)},${YH} L${tx(us)},${YL} L${TX1 + 14},${YL} M${TX1 + 38},${YL} L590,${YL} L590,${YH} L606,${YH}`} fill="none" stroke={ui.ink} strokeWidth="2.6" strokeLinejoin="round" />
        <rect x={tx(0)} y={YH} width={tx(us) - tx(0)} height={YL - YH} fill={ui.accent} opacity="0.12" />
        <Label x={(tx(0) + tx(us)) / 2} y={YH - 8} anchor="middle" size={12.5} color={ui.accent} weight={800}>{`${us} µs`}</Label>
        <Label x={612} y={YH - 8} anchor="end" size={11}>20 ms: next pulse</Label>
        {/* ticks */}
        {[0, 1000, 1500, 2000, 3000].map((t) => (
          <g key={t}>
            <line x1={tx(t)} x2={tx(t)} y1={YL} y2={YL + 6} stroke={ui.ink2} />
            <Label x={tx(t)} y={YL + 20} anchor="middle" size={11}>{t === 0 ? '0' : `${t} µs`}</Label>
          </g>
        ))}
        {[SERVO.minUs, SERVO.maxUs].map((t) => (
          <line key={t} x1={tx(t)} x2={tx(t)} y1={YH - 2} y2={YL + 6} stroke={ui.blue} strokeDasharray="3 3" />
        ))}
        <Label x={tx(SERVO.minUs)} y={YL + 36} anchor="middle" size={10.5} color={ui.blue}>544</Label>
        <Label x={tx(SERVO.maxUs)} y={YL + 36} anchor="middle" size={10.5} color={ui.blue}>2400</Label>

        <DragHandle
          svgRef={svgRef}
          x={tx(us)}
          y={(YH + YL) / 2}
          axis="x"
          label="Pulse width"
          valueText={`${us} microseconds, ${angle.toFixed(0)} degrees`}
          onDrag={({ x }) => set(((x - TX0) / (TX1 - TX0)) * SPAN)}
          onStep={(dir, big) => set(us + dir * (big ? 100 : 10))}
        />

        {/* the servo, seen from above */}
        <path d={`M${CX - R},${CY} A${R},${R} 0 0 1 ${CX + R},${CY}`} fill="#fffaf0" stroke={ui.grid} strokeWidth="1.5" />
        {[0, 45, 90, 135, 180].map((a) => {
          const [x1, y1] = polar(a, R);
          const [x2, y2] = polar(a, R + 8);
          const [lx, ly] = polar(a, R + 22);
          return (
            <g key={a}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ui.ink2} strokeWidth="1.5" />
              <Label x={lx} y={ly + 4} anchor="middle" size={11}>{`${a}°`}</Label>
            </g>
          );
        })}
        <rect x={CX - 70} y={CY - 6} width={140} height={58} rx="8" fill="#2b5fa8" />
        <text x={CX} y={CY + 40} textAnchor="middle" fontSize="13" fill="#ffffff" fontWeight="700">servo</text>
        <line x1={CX} y1={CY} x2={hx} y2={hy} stroke={ui.ink2} strokeWidth="18" strokeLinecap="round" />
        <line x1={CX} y1={CY} x2={hx} y2={hy} stroke="#f7f3ea" strokeWidth="14" strokeLinecap="round" />
        <circle cx={CX} cy={CY} r="11" fill="#f2efe8" stroke={ui.ink2} strokeWidth="1.5" />
        <circle cx={CX} cy={CY} r="3.5" fill={ui.ink2} />
        <Label x={CX + 110} y={CY + 30} size={13} color={ui.accent} weight={800}>{`${angle.toFixed(0)}°`}</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
