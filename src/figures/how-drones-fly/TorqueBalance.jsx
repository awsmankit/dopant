import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { MOTORS, forces, turnWords, spinName } from './droneModel.js';
import { Frame, Motor, Prop, SpinArrow, Hit } from './quadParts.jsx';
import { motorXY, spinColor } from './quadGeom.js';

// Aha: every prop twists the frame the opposite way to its spin. With two each way at equal speed the
// twists cancel; make one diagonal pair faster and the frame turns (yaw), with the lift barely changed.

const W = 640;
const H = 520;
const CX = 320;
const CY = 205;
const D = 190;
const MAXS = 14;
const BAR = 48; // half-height of each speed bar
const DEFAULT_SPEEDS = [10, 10, 10, 10];
const DEFAULT_SPINS = MOTORS.map((m) => m.spin);
const meter = linear([-400, 400], [CX - 200, CX + 200]);

export default function TorqueBalance() {
  const svgRef = useRef(null);
  const [speeds, setSpeeds] = useState(DEFAULT_SPEEDS);
  const [spins, setSpins] = useState(DEFAULT_SPINS);
  const f = forces(speeds, spins);
  const lift = (f.thrust / 400) * 100;
  const twist = f.yawTorque;
  const words = turnWords(twist, 0.5);

  const setSpeed = (i, v) => setSpeeds((s) => s.map((x, k) => (k === i ? Math.round(Math.min(MAXS, Math.max(0, v)) * 2) / 2 : x)));
  const flip = (i) => setSpins((s) => s.map((x, k) => (k === i ? -x : x)));

  const clampedTwist = Math.max(-400, Math.min(400, twist));
  const bigSweep = Math.min(300, (Math.abs(twist) / 400) * 300);

  return (
    <FigureFrame
      title="Why two props spin each way"
      kind="interactive"
      hint="Drag the orange dot beside a motor to change its speed, or click a motor to reverse its prop. Watch the twist meter."
      caption="Each prop twists the frame the opposite way to its own spin. Two clockwise and two anticlockwise at the same speed cancel; speeding up one diagonal pair turns the drone."
      illustrative="Twist and lift are both taken as proportional to speed squared, in made-up units; one prop at speed 10 gives 100 units of twist."
      description={`Speeds ${speeds.join(', ')} for motors 1 to 4 (rear right, front right, rear left, front left), spins ${spins.map(spinName).join(', ')}. Lift ${lift.toFixed(0)} % of hover. Twist on the frame ${twist.toFixed(0)} units: the frame ${words}.`}
      controls={
        <>
          <Readout label="Lift" value={`${lift.toFixed(0)} % of hover`} />
          <Readout label="Twist on frame" value={`${Math.abs(twist).toFixed(0)} units`} tone={Math.abs(twist) < 0.5 ? 'good' : 'bad'} />
          <Button onClick={() => { setSpeeds(DEFAULT_SPEEDS); setSpins(DEFAULT_SPINS); }}>Two each way</Button>
          <Button onClick={() => { setSpeeds(DEFAULT_SPEEDS); setSpins([-1, -1, -1, -1]); }}>All clockwise</Button>
          <Button onClick={() => { setSpins(DEFAULT_SPINS); setSpeeds([10, 11, 11, 10]); }}>Anticlockwise pair faster</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Top view of a quad with a speed control beside each motor and a twist meter">
        <Frame cx={CX} cy={CY} d={D} />
        <Label x={CX} y={CY - 92} anchor="middle" size={12} color={ui.accent} weight={700}>nose</Label>
        <Label x={CX} y={22} anchor="middle" size={11.5}>coloured arrows: prop spin</Label>
        <Label x={CX} y={40} anchor="middle" size={11.5} color={ui.ink} weight={700}>black arrows: twist on frame</Label>

        {/* the big arrow: which way the whole frame turns */}
        {bigSweep > 4 && (
          <SpinArrow cx={CX} cy={CY} r={36} spin={twist > 0 ? 1 : -1} start={twist > 0 ? 160 : 20} sweep={bigSweep} color={ui.bad} width={5} head={12} />
        )}

        {MOTORS.map((m, i) => {
          const { x, y } = motorXY(m, CX, CY, D);
          const w = speeds[i];
          const bx = x + m.x * 82;
          const ys = linear([0, MAXS], [y + BAR, y - BAR]);
          const share = (w * w) / 100;
          return (
            <g key={m.n}>
              <Prop x={x} y={y} r={54} spin={spins[i]} speed={w / 10} />
              {/* the twist this prop puts on the frame: opposite to its spin */}
              {w > 0 && <SpinArrow cx={x} cy={y} r={26} spin={-spins[i]} start={60} sweep={120} color={ui.ink} width={1 + 1.6 * share} head={6 + 2 * Math.min(2, share)} />}
              <Hit label={`Motor ${m.n}, ${m.name}: prop spins ${spinName(spins[i])}. Press to reverse it.`} onClick={() => flip(i)}>
                <circle cx={x} cy={y} r="20" fill="transparent" />
                <Motor x={x} y={y} />
              </Hit>
              <Label x={x} y={y + 74} anchor="middle" size={12} color={spinColor(spins[i])} weight={700}>
                {m.n} · {spinName(spins[i])}
              </Label>
              <line x1={bx} x2={bx} y1={y - BAR} y2={y + BAR} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
              <line x1={bx} x2={bx} y1={y + BAR} y2={ys(w)} stroke={ui.accent} strokeWidth="6" strokeLinecap="round" opacity="0.6" />
              <Label x={bx} y={y - BAR - 10} anchor="middle" size={11.5} color={ui.ink} weight={700}>speed {w}</Label>
              <DragHandle
                svgRef={svgRef}
                x={bx}
                y={ys(w)}
                axis="y"
                hitRadius={32}
                label={`Speed of motor ${m.n}, ${m.name}`}
                valueText={`${w}`}
                onDrag={({ y: py }) => setSpeed(i, ys.invert(py))}
                onStep={(dir, big) => setSpeed(i, w + dir * (big ? 2 : 0.5))}
              />
            </g>
          );
        })}

        {/* twist meter */}
        <g>
          <Label x={CX} y={H - 62} anchor="middle" size={12.5} color={ui.ink} weight={700}>
            Twist on the frame: it {words}
          </Label>
          <line x1={meter(-400)} x2={meter(400)} y1={H - 38} y2={H - 38} stroke={ui.grid} strokeWidth="12" strokeLinecap="round" />
          <line x1={CX} x2={meter(clampedTwist)} y1={H - 38} y2={H - 38} stroke={ui.bad} strokeWidth="12" strokeLinecap="round" />
          <line x1={CX} x2={CX} y1={H - 50} y2={H - 26} stroke={ui.ink} strokeWidth="2" />
          <Label x={meter(-400)} y={H - 12} size={11}>anticlockwise</Label>
          <Label x={meter(400)} y={H - 12} anchor="end" size={11}>clockwise</Label>
          <Label x={CX} y={H - 12} anchor="middle" size={11}>0</Label>
        </g>
      </SchematicSvg>
    </FigureFrame>
  );
}
