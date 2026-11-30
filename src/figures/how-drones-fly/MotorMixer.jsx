import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Arrowhead } from '../electronics/schematic.jsx';
import { MOTORS, mix, unmix, spinName } from './droneModel.js';
import { Frame, Motor, Prop, SpinArrow } from './quadParts.jsx';
import { motorXY, spinColor } from './quadGeom.js';

// Aha: the mixer is just plus and minus. Roll is left against right, pitch is front against back, yaw
// is one diagonal against the other, and throttle lifts all four together.

const W = 640;
const H = 580;
const CX = 320;
const CY = 180;
const D = 170;
const GAIN = 0.25; // a full stick adds or removes 25 % on each motor
const STICK = 62; // half-size of each stick box
const LEFT = { x: 170, y: 478 };
const RIGHT = { x: 470, y: 478 };
const BAR_H = 84;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pct = (v) => `${Math.round(v * 100)} %`;
const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.round(Math.abs(v) * 100)} %`;

function Stick({ svgRef, at, sx, sy, title, xName, yName, onMove }) {
  // sx, sy in -1..1 (sy = +1 at the top)
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 0.25 : 0.05;
    const k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!k) return;
    e.preventDefault();
    onMove(clamp(sx + k[0], -1, 1), clamp(sy + k[1], -1, 1));
  };
  return (
    <g onKeyDown={onKeyDown}>
      <rect x={at.x - STICK} y={at.y - STICK} width={STICK * 2} height={STICK * 2} rx="16" fill="#3a2d22" opacity="0.92" />
      <line x1={at.x - STICK + 10} x2={at.x + STICK - 10} y1={at.y} y2={at.y} stroke="#8a7a68" strokeDasharray="3 4" />
      <line x1={at.x} x2={at.x} y1={at.y - STICK + 10} y2={at.y + STICK - 10} stroke="#8a7a68" strokeDasharray="3 4" />
      <line x1={at.x} y1={at.y} x2={at.x + sx * (STICK - 14)} y2={at.y - sy * (STICK - 14)} stroke="#cbb89a" strokeWidth="5" strokeLinecap="round" />
      <Label x={at.x} y={at.y - STICK - 26} anchor="middle" size={12.5} color={ui.ink} weight={700}>{title}</Label>
      <Label x={at.x} y={at.y - STICK - 10} anchor="middle" size={11}>{yName}</Label>
      <Label x={at.x} y={at.y + STICK + 16} anchor="middle" size={11}>{xName}</Label>
      <DragHandle
        svgRef={svgRef}
        x={at.x + sx * (STICK - 14)}
        y={at.y - sy * (STICK - 14)}
        axis="xy"
        hitRadius={32}
        label={`${title}: ${xName} and ${yName}. Arrow keys move it.`}
        valueText={`${xName} ${Math.round(sx * 100)} %, ${yName} ${Math.round(sy * 100)} %`}
        onDrag={({ x, y }) => onMove(clamp((x - at.x) / (STICK - 14), -1, 1), clamp((at.y - y) / (STICK - 14), -1, 1))}
      />
    </g>
  );
}

export default function MotorMixer() {
  const svgRef = useRef(null);
  const [throttle, setThrottle] = useState(0.5);
  const [yawS, setYawS] = useState(0);
  const [rollS, setRollS] = useState(0.4);
  const [pitchS, setPitchS] = useState(0);
  const cmd = { throttle, roll: rollS * GAIN, pitch: pitchS * GAIN, yaw: yawS * GAIN };
  const { motors, clipped } = mix(cmd);
  const eff = unmix(motors.map((m) => m.cmd));

  const parts = [];
  if (Math.abs(eff.roll) > 0.005) parts.push(eff.roll > 0 ? 'rolls right' : 'rolls left');
  if (Math.abs(eff.pitch) > 0.005) parts.push(eff.pitch > 0 ? 'tips nose down (flies forward)' : 'tips nose up (flies back)');
  if (Math.abs(eff.yaw) > 0.005) parts.push(eff.yaw > 0 ? 'turns nose right' : 'turns nose left');
  const effText = parts.length ? `The drone ${parts.join(', ')}.` : 'The drone holds level.';

  const ROLL_LEN = 70;
  const rx = eff.roll * 4 * ROLL_LEN; // 25 % roll draws a 70-unit arrow
  const py = eff.pitch * 4 * ROLL_LEN;

  return (
    <FigureFrame
      title="Four sticks, four motors: the mixer"
      kind="interactive"
      hint="Drag the orange dots on the two transmitter sticks. Left stick: up for throttle, sideways for yaw. Right stick: sideways for roll, up for nose down."
      caption="Each motor's speed is throttle plus or minus each command. Roll pits left against right, pitch front against back, and yaw one diagonal pair against the other."
      illustrative="A full stick adds or removes 25 % on each motor; motor numbers and spin directions are Betaflight's quad-X defaults (props in). Commands past 0 or 100 % are simply clipped."
      description={`Throttle ${pct(throttle)}, roll ${signed(cmd.roll)}, pitch ${signed(cmd.pitch)}, yaw ${signed(cmd.yaw)}. Motors: ${motors.map((m) => `${m.n} (${m.name}) ${pct(m.cmd)}`).join(', ')}. ${effText}${clipped ? ' A motor is at its limit, so the mix is not exact.' : ''}`}
      controls={
        <>
          <Readout label="Throttle" value={pct(throttle)} />
          <Readout label="Roll / pitch / yaw" value={`${signed(cmd.roll)} / ${signed(cmd.pitch)} / ${signed(cmd.yaw)}`} />
          <Readout label="Mix" value={clipped ? 'a motor is at its limit' : 'exact'} tone={clipped ? 'bad' : 'good'} />
          <Button onClick={() => { setYawS(0); setRollS(0); setPitchS(0); }}>Centre the sticks</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Top view of a quad with motor bars, and two transmitter sticks">
        <Frame cx={CX} cy={CY} d={D} />
        <Label x={CX} y={CY - 92} anchor="middle" size={12} color={ui.accent} weight={700}>nose</Label>

        {MOTORS.map((m, i) => {
          const { x, y } = motorXY(m, CX, CY, D);
          const c = motors[i];
          const bx = x + m.x * 74;
          const atLimit = c.raw !== c.cmd;
          return (
            <g key={m.n}>
              <Prop x={x} y={y} r={46} spin={m.spin} speed={0.3 + c.cmd} />
              <Motor x={x} y={y} />
              <rect x={bx - 9} y={y - BAR_H / 2} width="18" height={BAR_H} rx="4" fill={ui.grid} />
              <rect x={bx - 9} y={y + BAR_H / 2 - BAR_H * c.cmd} width="18" height={BAR_H * c.cmd} rx="4" fill={atLimit ? ui.bad : ui.accent} />
              <Label x={bx} y={y - BAR_H / 2 - 8} anchor="middle" size={12} color={atLimit ? ui.bad : ui.ink} weight={700}>{pct(c.cmd)}</Label>
              <Label x={x} y={y + 64} anchor="middle" size={11} color={spinColor(m.spin)} weight={700}>
                {m.n} · {m.name}, {spinName(m.spin)}
              </Label>
            </g>
          );
        })}

        {/* what the drone does */}
        {Math.abs(rx) > 4 && (
          <g>
            <line x1={CX} y1={CY + 30} x2={CX + rx} y2={CY + 30} stroke={ui.paper} strokeWidth="10" strokeLinecap="round" />
            <line x1={CX} y1={CY + 30} x2={CX + rx} y2={CY + 30} stroke={ui.blue} strokeWidth="5" strokeLinecap="round" />
            <Arrowhead x={CX + rx} y={CY + 30} angle={rx > 0 ? 0 : 180} size={11} color={ui.blue} />
          </g>
        )}
        {Math.abs(py) > 4 && (
          <g>
            <line x1={CX} y1={CY - 10} x2={CX} y2={CY - 10 - py} stroke={ui.paper} strokeWidth="10" strokeLinecap="round" />
            <line x1={CX} y1={CY - 10} x2={CX} y2={CY - 10 - py} stroke={ui.ok} strokeWidth="5" strokeLinecap="round" />
            <Arrowhead x={CX} y={CY - 10 - py} angle={py > 0 ? -90 : 90} size={11} color={ui.ok} />
          </g>
        )}
        {Math.abs(eff.yaw) > 0.005 && (
          <SpinArrow cx={CX} cy={CY} r={58} spin={eff.yaw > 0 ? -1 : 1} start={eff.yaw > 0 ? -150 : -30} sweep={Math.min(200, Math.abs(eff.yaw) * 4 * 160)} color={ui.bad} width={4} head={11} />
        )}
        <Label x={CX} y={CY + 140} anchor="middle" size={12.5} color={ui.ink} weight={700}>{effText}</Label>

        <Stick
          svgRef={svgRef}
          at={LEFT}
          sx={yawS}
          sy={throttle * 2 - 1}
          title="Left stick"
          xName="yaw"
          yName="throttle"
          onMove={(x, y) => { setYawS(Math.abs(x) < 0.04 ? 0 : x); setThrottle((y + 1) / 2); }}
        />
        <Stick
          svgRef={svgRef}
          at={RIGHT}
          sx={rollS}
          sy={pitchS}
          title="Right stick"
          xName="roll"
          yName="pitch (up = nose down)"
          onMove={(x, y) => { setRollS(Math.abs(x) < 0.04 ? 0 : x); setPitchS(Math.abs(y) < 0.04 ? 0 : y); }}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
