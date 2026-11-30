import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { SchematicSvg, Label, Mosfet, Ground, Dot } from '../electronics/schematic.jsx';
import { sramCell } from './memoryModel.js';
import { Clickable, MemStyle } from './memParts.jsx';
import { levelColor } from './memFormat.js';

// The 6T SRAM cell at transistor level. Left inverter (1 pull-up, 2 pull-down) drives Q from Q-bar;
// right inverter (4, 5) drives Q-bar from Q. Access transistors 3 and 6 join Q and Q-bar to the bit
// lines when the word line is on. The learner clicks the word line, the driver box at the bottom and
// the VDD supply; the model (sramCell) decides what the loop does.

const W = 560;
const H = 430;
const WL_Y = 30;
const XQ = 210; // Q node column
const XQB = 350; // Q-bar node column
const G1 = 260; // gate column of the left inverter (input Q-bar)
const G2 = 300; // gate column of the right inverter (input Q)
const PY = 118;
const NY = 240;
const NODE_Y = 180;
const BL_X = 36;
const BLB_X = 524;
const A1 = 118; // access transistor centres
const A2 = 446;
const BOX_Y = 372;

const DRIVERS = ['read', 'w1', 'w0'];
const DRIVER_TEXT = {
  read: 'Read: bit lines precharged high, sense amplifier listening',
  w1: 'Write 1: drivers force BL = 1, BL-bar = 0',
  w0: 'Write 0: drivers force BL = 0, BL-bar = 1',
};
const MODE_TEXT = {
  hold: 'Hold: the word line is off, so the loop keeps its bit by itself.',
  read: 'Read: the side holding 0 pulls its bit line down a little; the sense amplifier sees which line falls.',
  write: 'Write: the drivers overpower the loop through the access transistors and set the bit.',
  off: 'No power: the inverters stop working and the bit is lost.',
};

const Bar = ({ children }) => <tspan style={{ textDecoration: 'overline' }}>{children}</tspan>;

function lineColor(state) {
  if (state === 'high' || state === 'dip') return signal.high;
  if (state === 'low') return signal.low;
  return signal.highZ;
}

/** Vertical MOSFET whose gate comes in from the right; drain and source on column X. */
function FetFlipped({ X, y, type, on }) {
  return (
    <g transform={`translate(${2 * X} 0) scale(-1 1)`}>
      <Mosfet x={X - 20} y={y} type={type} lead={30} on={on ? 1 : 0} />
    </g>
  );
}

/** Horizontal (rotated) NMOS centred at (x, y): gate up to y - 30, channel terminals at x ± 34, y + 20. */
function FetAcross({ x, y, on }) {
  return (
    <g transform={`rotate(90 ${x} ${y})`}>
      <Mosfet x={x} y={y} type="n" lead={30} on={on ? 1 : 0} />
    </g>
  );
}

function Badge({ x, y, n }) {
  return (
    <g>
      <circle cx={x} cy={y} r="11" fill={ui.ink} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize="14.5" fontWeight="800" fill="#fff">{n}</text>
    </g>
  );
}

function Vdd({ x, y, on, onClick }) {
  return (
    <Clickable label={on ? 'VDD supply is on. Click to cut the power' : 'VDD supply is off. Click to restore power'} onClick={onClick} pressed={on} ring={{ x: x - 24, y: y - 30, w: 48, h: 36 }}>
      <line x1={x} x2={x} y1={y} y2={y + 12} stroke={ui.ink} strokeWidth="2.2" />
      <line x1={x - 14} x2={x + 14} y1={y} y2={y} stroke={on ? ui.accent : signal.highZ} strokeWidth="4" strokeLinecap="round" />
      <Label x={x} y={y - 8} anchor="middle" size={12.5} color={on ? ui.ink : ui.bad} weight={700}>{on ? 'VDD' : 'off'}</Label>
    </Clickable>
  );
}

export default function Sram6t() {
  const svgRef = useRef(null);
  const [q, setQ] = useState(1);
  const [power, setPower] = useState(true);
  const [wl, setWl] = useState(false);
  const [driver, setDriver] = useState('read');

  const s = sramCell(q, { power, wl, driver });
  // every change goes through the model, which decides what the loop settles to
  const apply = (change) => {
    const next = { power, wl, driver, ...change };
    setQ(sramCell(q, next).q);
    if ('power' in change) setPower(change.power);
    if ('wl' in change) setWl(change.wl);
    if ('driver' in change) setDriver(change.driver);
  };

  const cQ = levelColor(s.q);
  const cQB = levelColor(s.qb);
  const blC = power ? lineColor(s.bl) : signal.highZ;
  const blbC = power ? lineColor(s.blb) : signal.highZ;
  const wlC = wl ? ui.accent : ui.ink;
  const cycleDriver = () => apply({ driver: DRIVERS[(DRIVERS.indexOf(driver) + 1) % DRIVERS.length] });
  const qText = s.q === null ? '?' : String(s.q);
  const qbText = s.qb === null ? '?' : String(s.qb);

  return (
    <FigureFrame
      title="The six-transistor SRAM cell"
      kind="interactive"
      hint="Click the driver box until it says Write 0, click the word line on, then off. Q stays 0. Then click VDD."
      caption="Each inverter's output drives the other's input, so the loop holds Q (and the opposite, Q-bar) for as long as it has power. With the word line off, nothing outside can change it. Turning the word line on joins the loop to the bit lines, for a read or a write."
      description={`Six transistors: pull-ups 1 and 4 (PMOS), pull-downs 2 and 5 (NMOS), access transistors 3 and 6 (NMOS) on the word line. Power ${power ? 'on' : 'off'}, word line ${wl ? 'on' : 'off'}, driver set to ${DRIVER_TEXT[driver]}. Mode: ${s.mode}. Stored Q = ${qText}, Q-bar = ${qbText}.${s.sense !== null ? ` The sense amplifier reads ${s.sense}.` : ''}`}
      controls={
        <>
          <Readout label="Stored bit Q" value={qText} />
          <Readout label="Mode" value={s.mode === 'off' ? 'no power' : s.mode} tone={s.mode === 'off' ? 'bad' : undefined} />
          <Readout label="Sense amplifier reads" value={s.sense === null ? '—' : String(s.sense)} />
          <Button onClick={() => { setQ(1); setPower(true); setWl(false); setDriver('read'); }}>Start again</Button>
        </>
      }
    >
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Six-transistor SRAM cell">
        <MemStyle />

        {/* word line */}
        <Clickable label={wl ? 'Word line is on. Click to turn it off' : 'Word line is off. Click to turn it on'} onClick={() => apply({ wl: !wl })} pressed={wl} ring={{ x: A1 - 16, y: WL_Y - 26, w: A2 - A1 + 32, h: 36 }}>
          <rect x={A1 - 16} y={WL_Y - 26} width={A2 - A1 + 32} height={36} fill="transparent" />
          <line x1={A1} x2={A2} y1={WL_Y} y2={WL_Y} stroke={wlC} strokeWidth={wl ? 5 : 2.4} strokeLinecap="round" />
          <Label x={(A1 + A2) / 2} y={WL_Y - 9} anchor="middle" size={12.5} color={wl ? ui.accent : ui.ink} weight={800}>
            word line WL: {wl ? 'ON' : 'off'} (click)
          </Label>
        </Clickable>
        <line x1={A1} x2={A1} y1={WL_Y} y2={130} stroke={wlC} strokeWidth="2.2" />
        <line x1={A2} x2={A2} y1={WL_Y} y2={130} stroke={wlC} strokeWidth="2.2" />

        {/* bit lines */}
        <line x1={BL_X} x2={BL_X} y1={52} y2={BOX_Y} stroke={blC} strokeWidth="3.4" strokeDasharray={s.bl === 'dip' ? '7 4' : undefined} />
        <line x1={BLB_X} x2={BLB_X} y1={52} y2={BOX_Y} stroke={blbC} strokeWidth="3.4" strokeDasharray={s.blb === 'dip' ? '7 4' : undefined} />
        <Label x={BL_X} y={46} anchor="middle" size={13} color={ui.ink} weight={800}>BL</Label>
        <Label x={BLB_X} y={46} anchor="middle" size={13} color={ui.ink} weight={800}><Bar>BL</Bar></Label>
        {s.bl === 'dip' && <Label x={BL_X + 6} y={300} size={11.5} color={ui.bad} weight={700}>falls a little</Label>}
        {s.blb === 'dip' && <Label x={BLB_X - 6} y={300} anchor="end" size={11.5} color={ui.bad} weight={700}>falls a little</Label>}

        {/* access transistors and their links to the nodes */}
        <line x1={BL_X} x2={A1 - 34} y1={NODE_Y} y2={NODE_Y} stroke={blC} strokeWidth="2.2" />
        <FetAcross x={A1} y={NODE_Y - 20} on={s.on.a1} />
        <line x1={A1 + 34} x2={XQ} y1={NODE_Y} y2={NODE_Y} stroke={cQ} strokeWidth="2.6" />
        <line x1={A2 + 34} x2={BLB_X} y1={NODE_Y} y2={NODE_Y} stroke={blbC} strokeWidth="2.2" />
        <FetAcross x={A2} y={NODE_Y - 20} on={s.on.a2} />
        <line x1={XQB} x2={A2 - 34} y1={NODE_Y} y2={NODE_Y} stroke={cQB} strokeWidth="2.6" />

        {/* feedback wires: Q over the top to the right inverter's gates, Q-bar under the bottom to the left one's */}
        <path d={`M170,${NODE_Y} V52 H${G2} V${NY}`} fill="none" stroke={cQ} strokeWidth="2.6" strokeLinejoin="round" />
        <path d={`M390,${NODE_Y} V330 H${G1} V${PY}`} fill="none" stroke={cQB} strokeWidth="2.6" strokeLinejoin="round" />
        <Dot x={170} y={NODE_Y} color={cQ} />
        <Dot x={390} y={NODE_Y} color={cQB} />
        <Dot x={XQ} y={NODE_Y} color={cQ} />
        <Dot x={XQB} y={NODE_Y} color={cQB} />

        {/* left inverter: output Q */}
        <Vdd x={XQ} y={72} on={power} onClick={() => apply({ power: !power })} />
        <FetFlipped X={XQ} y={PY} type="p" on={s.on.p1} />
        <line x1={XQ} x2={XQ} y1={PY + 34} y2={NY - 34} stroke={cQ} strokeWidth="2.6" />
        <FetFlipped X={XQ} y={NY} type="n" on={s.on.n1} />
        <Ground x={XQ} y={NY + 34} />

        {/* right inverter: output Q-bar */}
        <Vdd x={XQB} y={72} on={power} onClick={() => apply({ power: !power })} />
        <Mosfet x={XQB - 20} y={PY} type="p" lead={30} on={s.on.p2 ? 1 : 0} />
        <line x1={XQB} x2={XQB} y1={PY + 34} y2={NY - 34} stroke={cQB} strokeWidth="2.6" />
        <Mosfet x={XQB - 20} y={NY} type="n" lead={30} on={s.on.n2 ? 1 : 0} />
        <Ground x={XQB} y={NY + 34} />

        {/* node labels */}
        <rect x={XQ + 5} y={NODE_Y - 15} width={44} height={30} rx={6} fill="#fff" stroke={cQ} strokeWidth="2" />
        <text x={XQ + 27} y={NODE_Y + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={cQ}>Q={qText}</text>
        <rect x={XQB - 49} y={NODE_Y - 15} width={44} height={30} rx={6} fill="#fff" stroke={cQB} strokeWidth="2" />
        <text x={XQB - 27} y={NODE_Y + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={cQB}><Bar>Q</Bar>={qbText}</text>

        {/* transistor numbers */}
        <Badge x={190} y={PY - 2} n={1} />
        <Badge x={190} y={NY + 2} n={2} />
        <Badge x={78} y={NODE_Y - 40} n={3} />
        <Badge x={370} y={PY - 2} n={4} />
        <Badge x={370} y={NY + 2} n={5} />
        <Badge x={486} y={NODE_Y - 40} n={6} />

        {/* driver / sense amplifier */}
        <Clickable label={`Bit-line driver: ${DRIVER_TEXT[driver]}. Click to change`} onClick={cycleDriver} ring={{ x: 14, y: BOX_Y - 4, w: W - 28, h: 52 }}>
          <rect x={18} y={BOX_Y} width={W - 36} height={44} rx={10} fill={driver === 'read' ? '#fffaf0' : '#fdebdc'} stroke={driver === 'read' ? ui.ink2 : ui.accent} strokeWidth="2" />
          <Label x={W / 2} y={BOX_Y + 18} anchor="middle" size={13} color={ui.ink} weight={800}>{DRIVER_TEXT[driver]}</Label>
          <Label x={W / 2} y={BOX_Y + 36} anchor="middle" size={11.5} color={ui.ink2}>click to change: read → write 1 → write 0</Label>
        </Clickable>
      </SchematicSvg>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', justifyContent: 'center', padding: '4px 10px 0', fontSize: '0.88rem', color: ui.ink2 }}>
        <span><strong style={{ color: ui.ink }}>1, 4</strong> pull-up (PMOS)</span>
        <span><strong style={{ color: ui.ink }}>2, 5</strong> pull-down (NMOS)</span>
        <span><strong style={{ color: ui.ink }}>3, 6</strong> access (NMOS)</span>
        <span>tinted = conducting</span>
      </div>
      <p aria-live="polite" style={{ margin: '6px 12px 0', fontSize: '0.92rem', color: ui.ink }}>{MODE_TEXT[s.mode]}</p>
    </FigureFrame>
  );
}
