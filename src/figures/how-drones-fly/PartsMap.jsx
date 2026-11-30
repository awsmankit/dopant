import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Arrowhead } from '../electronics/schematic.jsx';
import { MOTORS, spinName } from './droneModel.js';
import { Frame, Motor, Prop, Hit } from './quadParts.jsx';
import { motorXY } from './quadGeom.js';

// Aha: a quadcopter is a short chain. Radio -> flight controller -> four ESCs -> four motors, with the
// battery feeding the ESCs directly. The only "smart" part is the flight controller with its IMU.

const W = 640;
const H = 450;
const CX = 320;
const CY = 215;
const D = 190;
const POWER = '#b50f27';
const CMD = ui.blue;

const PARTS = {
  frame: {
    name: 'Frame',
    text: 'The arms and centre plate that hold everything. In a quad X the four arms form an X and the nose points between the two front arms.',
    links: 'Carries every other part.',
  },
  prop: {
    name: 'Propellers',
    text: 'Each prop pushes air down to make lift. Two spin clockwise and two anticlockwise, on the diagonals, so their twists on the frame cancel.',
    links: 'One on each motor.',
  },
  motor: {
    name: 'Brushless motors',
    text: 'A brushless motor has three wires and no brushes; its ESC switches current through the three wires in turn. Faster spin means more lift.',
    links: 'Three wires from its own ESC.',
  },
  esc: {
    name: 'ESCs (electronic speed controllers)',
    text: 'Each ESC turns a speed command from the flight controller (a 1000 to 2000 µs PWM pulse, or a digital DShot number) into power for one motor.',
    links: 'Power from the battery, a command from the flight controller, three wires to its motor.',
  },
  fc: {
    name: 'Flight controller with its IMU',
    text: 'A microcontroller board. Its IMU (inertial measurement unit) chip holds a gyroscope and an accelerometer, read over SPI or I²C. It runs the filter, the PID loops and the mixer, over and over at a fixed rate.',
    links: 'Stick commands in from the receiver, four speed commands out to the ESCs.',
  },
  lipo: {
    name: 'LiPo battery',
    text: 'A lithium polymer pack: several cells in series (a 4S pack has four). It can deliver large currents, and it must be charged and stored with care.',
    links: 'Feeds the four ESCs directly and the flight controller through a regulator.',
  },
  rx: {
    name: 'Radio receiver',
    text: 'Picks up the pilot’s transmitter and passes the four stick positions, and any switches, to the flight controller.',
    links: 'Radio in, one wire to the flight controller.',
  },
};

const ESC_AT = (m) => ({ x: CX + m.x * D * 0.7071 * 0.6, y: CY - m.y * D * 0.7071 * 0.6 });
const FC = { x: CX, y: CY, s: 50 };
const RX = { x: CX, y: CY - 52 };
const BAT = { x: CX, y: CY + 52, w: 80, h: 38 };

export default function PartsMap() {
  const svgRef = useRef(null);
  const [sel, setSel] = useState('fc');
  const on = (k) => sel === k;
  const p = PARTS[sel];

  return (
    <FigureFrame
      title="The parts of a quadcopter"
      kind="interactive"
      hint="Click any part of the drone (a prop, a motor, an ESC, the battery, the receiver or the flight controller) to see what it does."
      caption="A stick movement travels from the receiver to the flight controller, which sends a speed to each of four ESCs. Each ESC powers one motor straight from the battery."
      illustrative="Parts are placed so each one is visible; on a real drone the battery usually sits on top of the flight controller."
      description={`Top view of a quad X drone. Selected: ${p.name}. ${p.text} ${p.links}`}
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Top view of a quadcopter with clickable parts">
        <Hit label="Frame" pressed={on('frame')} onClick={() => setSel('frame')}>
          <Frame cx={CX} cy={CY} d={D} highlight={on('frame')} />
        </Hit>

        {/* power: battery to each ESC, and to the flight controller */}
        {MOTORS.map((m) => {
          const e = ESC_AT(m);
          return <line key={`p${m.n}`} x1={BAT.x + m.x * 30} y1={BAT.y} x2={e.x} y2={e.y} stroke={POWER} strokeWidth="4" opacity="0.75" strokeLinecap="round" />;
        })}
        <line x1={BAT.x} y1={BAT.y - BAT.h / 2} x2={FC.x} y2={FC.y + FC.s / 2} stroke={POWER} strokeWidth="2" opacity="0.8" />

        {/* commands: receiver to FC, FC to each ESC */}
        {MOTORS.map((m) => {
          const e = ESC_AT(m);
          const sx = FC.x + m.x * (FC.s / 2);
          const sy = FC.y - m.y * (FC.s / 2) * 0.6;
          const ang = (Math.atan2(e.y - sy, e.x - sx) * 180) / Math.PI;
          const ex = e.x - 16 * Math.cos((ang * Math.PI) / 180);
          const ey = e.y - 16 * Math.sin((ang * Math.PI) / 180);
          return (
            <g key={`c${m.n}`}>
              <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={CMD} strokeWidth="2" strokeDasharray="5 3" />
              <Arrowhead x={ex} y={ey} angle={ang} size={7} color={CMD} />
            </g>
          );
        })}
        <line x1={RX.x} y1={RX.y + 10} x2={FC.x} y2={FC.y - FC.s / 2 - 8} stroke={CMD} strokeWidth="2.2" />
        <Arrowhead x={FC.x} y={FC.y - FC.s / 2 - 6} angle={90} size={7} color={CMD} />

        {MOTORS.map((m) => {
          const { x, y } = motorXY(m, CX, CY, D);
          return (
            <g key={m.n}>
              <Hit label={`Propeller, ${m.name}, spins ${spinName(m.spin)}`} pressed={on('prop')} onClick={() => setSel('prop')}>
                <Prop x={x} y={y} r={60} spin={m.spin} highlight={on('prop')} />
              </Hit>
              <Hit label={`Motor, ${m.name}`} pressed={on('motor')} onClick={() => setSel('motor')}>
                <circle cx={x} cy={y} r="22" fill="transparent" />
                <Motor x={x} y={y} highlight={on('motor')} />
              </Hit>
            </g>
          );
        })}

        {MOTORS.map((m) => {
          const e = ESC_AT(m);
          return (
            <Hit key={`e${m.n}`} label={`ESC, ${m.name} arm`} pressed={on('esc')} onClick={() => setSel('esc')}>
              <rect x={e.x - 13} y={e.y - 9} width="26" height="18" rx="3" transform={`rotate(${m.x * m.y > 0 ? -45 : 45} ${e.x} ${e.y})`} fill={on('esc') ? ui.accent : '#2a6b43'} stroke="#173d26" strokeWidth="1.2" />
            </Hit>
          );
        })}

        <Hit label="LiPo battery" pressed={on('lipo')} onClick={() => setSel('lipo')}>
          <rect x={BAT.x - BAT.w / 2} y={BAT.y - BAT.h / 2} width={BAT.w} height={BAT.h} rx="5" fill={on('lipo') ? ui.accent : '#d8b04c'} stroke="#6a4a10" strokeWidth="1.5" />
          <Label x={BAT.x} y={BAT.y + 5} anchor="middle" size={12} color={ui.ink} weight={700}>LiPo</Label>
        </Hit>

        <Hit label="Flight controller with IMU" pressed={on('fc')} onClick={() => setSel('fc')}>
          <rect x={FC.x - FC.s / 2} y={FC.y - FC.s / 2} width={FC.s} height={FC.s} rx="5" fill={on('fc') ? ui.accent : '#1d5c3a'} stroke="#0f2e1d" strokeWidth="1.5" />
          <rect x={FC.x - 8} y={FC.y - 12} width="16" height="16" fill="#222" />
          <text x={FC.x} y={FC.y + 18} textAnchor="middle" fontSize="10" fill="#fff" fontWeight="700">IMU</text>
        </Hit>

        <Hit label="Radio receiver" pressed={on('rx')} onClick={() => setSel('rx')}>
          <rect x={RX.x - 20} y={RX.y - 10} width="40" height="20" rx="3" fill={on('rx') ? ui.accent : '#6c7b92'} stroke="#333" strokeWidth="1.2" />
          <line x1={RX.x - 14} y1={RX.y - 10} x2={RX.x - 30} y2={RX.y - 40} stroke="#333" strokeWidth="2" />
          <line x1={RX.x + 14} y1={RX.y - 10} x2={RX.x + 30} y2={RX.y - 40} stroke="#333" strokeWidth="2" />
        </Hit>

        {/* labels in the gaps between the arms */}
        <Label x={CX} y={RX.y - 46} anchor="middle" size={12.5} color={ui.ink} weight={700}>receiver</Label>
        <Label x={FC.x + 42} y={FC.y - 4} size={12.5} color={ui.ink} weight={700}>flight</Label>
        <Label x={FC.x + 42} y={FC.y + 12} size={12.5} color={ui.ink} weight={700}>controller</Label>
        <Label x={BAT.x} y={BAT.y + 36} anchor="middle" size={12.5} color={ui.ink} weight={700}>battery</Label>
        <Label x={ESC_AT(MOTORS[3]).x + 14} y={ESC_AT(MOTORS[3]).y + 26} size={12} color={ui.ink} weight={700}>ESC</Label>
        <Label x={motorXY(MOTORS[3], CX, CY, D).x} y={motorXY(MOTORS[3], CX, CY, D).y + 34} anchor="middle" size={12} color={ui.ink} weight={700}>motor</Label>
        <Label x={motorXY(MOTORS[1], CX, CY, D).x} y={motorXY(MOTORS[1], CX, CY, D).y - 72} anchor="middle" size={12} color={ui.ink} weight={700}>prop</Label>
        <Label x={CX} y={22} anchor="middle" size={12} color={ui.accent} weight={700}>nose (front)</Label>

        <g transform={`translate(24 ${H - 22})`}>
          <line x1="0" y1="0" x2="26" y2="0" stroke={POWER} strokeWidth="4" />
          <Label x={32} y={4} size={12}>power from the battery</Label>
          <line x1="230" y1="0" x2="256" y2="0" stroke={CMD} strokeWidth="2" strokeDasharray="5 3" />
          <Label x={262} y={4} size={12}>commands</Label>
        </g>
      </SchematicSvg>
      <div className="fk-panel" aria-live="polite">
        <p>
          <span className="fk-panel__title">{p.name}</span>: {p.text}
        </p>
        <p className="fk-panel__meta">Connects: {p.links}</p>
      </div>
    </FigureFrame>
  );
}
