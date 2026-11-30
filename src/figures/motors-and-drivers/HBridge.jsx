import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Ground, Dot } from '../electronics/schematic.jsx';
import { Clickable, ClickStyles, Motor, TurnArrow, VSwitch } from './motorParts.jsx';
import { hBridge, H_PRESETS } from './motorsModel.js';

// Aha: two diagonal switches drive the motor one way or the other; the two bottom (or top) switches
// brake it; both switches on one side short the supply.

const W = 600;
const H = 380;
const LX = 150;
const RX = 410;
const TOP = 50;
const MID = 185;
const GND = 330;
const MX = (LX + RX) / 2;

const SEG = {
  railA: [[70, TOP], [LX, TOP]],
  railTop: [[LX, TOP], [RX, TOP]],
  lt1: [[LX, TOP], [LX, 80]],
  lt2: [[LX, 140], [LX, MID]],
  lb1: [[LX, MID], [LX, 230]],
  lb2: [[LX, 290], [LX, GND]],
  rt1: [[RX, TOP], [RX, 80]],
  rt2: [[RX, 140], [RX, MID]],
  rb1: [[RX, MID], [RX, 230]],
  rb2: [[RX, 290], [RX, GND]],
  mL: [[LX, MID], [MX - 26, MID]],
  mR: [[MX + 26, MID], [RX, MID]],
  gL: [[LX, GND], [MX, GND]],
  gR: [[RX, GND], [MX, GND]],
};

const PATHS = {
  forward: { railA: 1, lt1: 1, lt2: 1, mL: 1, mR: 1, rb1: 1, rb2: 1, gR: 1 },
  reverse: { railA: 1, railTop: 1, rt1: 1, rt2: 1, mR: -1, mL: -1, lb1: 1, lb2: 1, gL: 1 },
  left: { railA: 1, lt1: 1, lt2: 1, lb1: 1, lb2: 1, gL: 1 },
  right: { railA: 1, railTop: 1, rt1: 1, rt2: 1, rb1: 1, rb2: 1, gR: 1 },
};

const SWITCHES = [
  { id: 'q1', x: LX, y1: 80, y2: 140, side: 'left' },
  { id: 'q2', x: LX, y1: 230, y2: 290, side: 'left' },
  { id: 'q3', x: RX, y1: 80, y2: 140, side: 'right' },
  { id: 'q4', x: RX, y1: 230, y2: 290, side: 'right' },
];

function explain(s, q) {
  if (s.mode === 'short') {
    const pairs = s.shorts.map((side) => (side === 'left' ? 'Q1 and Q2' : 'Q3 and Q4')).join(', and ');
    return { tone: 'bad', title: 'Shoot-through: a short circuit', text: `${pairs} connect 6 V straight to ground. A huge current flows and a real bridge burns out.` };
  }
  if (s.mode === 'forward') return { tone: 'ok', title: 'Forward', text: 'Q1 and Q4: current flows left to right through the motor.' };
  if (s.mode === 'reverse') return { tone: 'ok', title: 'Reverse', text: 'Q3 and Q2: current flows right to left, so the motor turns the other way.' };
  if (s.mode === 'brake')
    return {
      tone: 'ok',
      title: 'Brake',
      text: `Both motor leads are tied to ${s.rail === 'ground' ? 'ground (Q2 and Q4)' : 'the supply (Q1 and Q3)'}. A spinning motor's own current flows round through them and stops it fast.`,
    };
  const on = Object.entries(q).filter(([, v]) => v).map(([k]) => k.toUpperCase());
  return { tone: 'ok', title: 'Coast', text: `${on.length ? `Only ${on[0]} is closed, so no` : 'No'} current can flow through the motor; it slows by friction alone.` };
}

export default function HBridge() {
  const svgRef = useRef(null);
  const [q, setQ] = useState(H_PRESETS.forward);
  const s = hBridge(q);
  const info = explain(s, q);

  const flow = {};
  const add = (path, k) => Object.entries(path).forEach(([seg, d]) => (flow[seg] = d * k));
  if (s.mode === 'forward') add(PATHS.forward, 0.3);
  if (s.mode === 'reverse') add(PATHS.reverse, 0.3);
  for (const side of s.shorts) add(PATHS[side], 30);
  const red = new Set(s.shorts.flatMap((side) => Object.keys(PATHS[side])));
  const speed = s.mode === 'forward' ? 0.8 : s.mode === 'reverse' ? -0.8 : 0;

  return (
    <FigureFrame
      title="Four switches turn a motor both ways"
      hint="Click the switches. Close Q1 and Q4, then Q3 and Q2, then try Q1 and Q2 together."
      caption="Diagonal pairs drive the motor forward or back. Both bottom switches brake it. Both switches on one side connect the supply straight to ground: shoot-through."
      description={`Closed switches: ${Object.entries(q).filter(([, v]) => v).map(([k]) => k.toUpperCase()).join(', ') || 'none'}. ${info.title}. ${info.text}`}
      controls={
        <>
          {Object.keys(H_PRESETS).map((k) => (
            <Button key={k} onClick={() => setQ(H_PRESETS[k])}>
              {k[0].toUpperCase() + k.slice(1)}
            </Button>
          ))}
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="H-bridge with four switches around a motor">
        <ClickStyles />
        <Label x={60} y={TOP + 5} anchor="end" size={14} color={ui.ink} weight={800}>+6 V</Label>
        {Object.entries(SEG).map(([id, pts]) => (
          <Wire key={id} pts={pts} amps={flow[id] ?? 0} color={red.has(id) ? ui.bad : ui.ink} width={red.has(id) ? 3.4 : 2.2} />
        ))}
        <Dot x={LX} y={TOP} />
        <Dot x={LX} y={MID} />
        <Dot x={RX} y={MID} />
        <Dot x={MX} y={GND} />
        <Ground x={MX} y={GND} />
        {SWITCHES.map((sw) => {
          const closed = q[sw.id];
          const shorted = s.shorts.includes(sw.side);
          const name = sw.id.toUpperCase();
          return (
            <Clickable
              key={sw.id}
              label={`${name}, ${closed ? 'closed: click to open' : 'open: click to close'}`}
              pressed={closed}
              onClick={() => setQ({ ...q, [sw.id]: !closed })}
            >
              <VSwitch x={sw.x} y1={sw.y1} y2={sw.y2} closed={closed} color={shorted ? ui.bad : ui.ink} />
              <rect x={sw.x - 28} y={sw.y1 - 8} width={56} height={sw.y2 - sw.y1 + 16} fill="transparent" />
              <Label
                x={sw.side === 'left' ? sw.x - 34 : sw.x + 34}
                y={(sw.y1 + sw.y2) / 2 + 5}
                anchor={sw.side === 'left' ? 'end' : 'start'}
                size={15}
                color={closed ? ui.accent : ui.ink}
                weight={800}
              >
                {name}
              </Label>
              <Label x={sw.side === 'left' ? sw.x - 34 : sw.x + 34} y={(sw.y1 + sw.y2) / 2 + 21} anchor={sw.side === 'left' ? 'end' : 'start'} size={11} color={ui.ink2}>
                {closed ? 'closed' : 'open'}
              </Label>
            </Clickable>
          );
        })}
        <Motor x={MX} y={MID} speed={speed} />
        {speed !== 0 && <TurnArrow x={MX} y={MID} r={40} dir={speed > 0 ? 1 : -1} />}
        <Label x={MX} y={MID + 52} anchor="middle" size={13} color={s.mode === 'short' ? ui.bad : ui.ink} weight={800}>
          {s.mode === 'short' ? 'SHORT' : info.title.toLowerCase()}
        </Label>
      </SchematicSvg>
      <div className={`fk-panel fk-panel--${info.tone}`} aria-live="polite">
        <p className="fk-panel__title">{info.title}</p>
        <p>{info.text}</p>
      </div>
    </FigureFrame>
  );
}
