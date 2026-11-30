import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { SERVO, servoAngle } from './motorsModel.js';
import { PARTS, PART_CREDIT } from '../kit/parts/index.js';
import { PartArt } from '../kit/parts/Part.jsx';

const SERVO_ART = PARTS.servo9gTop;
const SERVO_PPI = 100; // a 9 g micro servo at about 1.1 px per art unit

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

  return (
    <FigureFrame
      title="Pulse width sets the servo angle"
      hint="Drag the orange handle on the end of the pulse and watch the horn turn."
      caption="Every 20 ms (50 times a second) the board sends one pulse. Its width, not the voltage or the duty cycle, tells the servo where to point."
      illustrative={`this servo turns 0° to 180° over 544 to 2400 µs, the Arduino Servo library's default range. Real servos vary: the library's notes put 1000 µs at one end and 2000 µs at the other on standard servos, and many respond from 700 to 2300 µs. ${PART_CREDIT}`}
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
        {/* the servo from above (Fritzing's Dagu 9 g micro servo) with a single-arm horn on its shaft */}
        <defs>
          <filter id="sp-drop" x="-10%" y="-20%" width="125%" height="160%">
            <feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.3" />
          </filter>
        </defs>
        <g filter="url(#sp-drop)">
          <PartArt part={SERVO_ART} ppi={SERVO_PPI} at={[CX, CY]} anchor={SERVO_ART.shaft} />
        </g>
        <text x={CX + 20} y={CY + 50} textAnchor="middle" fontSize="13" fill={ui.ink} fontWeight="700">servo</text>
        <g transform={`translate(${CX} ${CY}) rotate(${180 + angle})`} filter="url(#sp-drop)">
          <path d={`M0,-10 L${R - 10},-5.5 A5.5,5.5 0 0 1 ${R - 10},5.5 L0,10 Z`} fill="#f4f1ea" stroke="#9a948a" strokeWidth="1.2" />
          {[24, 36, 48, 60, 72].map((d) => (
            <circle key={d} cx={d} cy="0" r="1.9" fill="#b9b3a8" />
          ))}
          <circle r="13" fill="#f4f1ea" stroke="#9a948a" strokeWidth="1.2" />
          <circle r="5" fill="#c9c4ba" stroke="#8a847a" strokeWidth="1" />
          <circle r="2" fill="#6d675d" />
        </g>
        <Label x={CX + 110} y={CY + 30} size={13} color={ui.accent} weight={800}>{`${angle.toFixed(0)}°`}</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
