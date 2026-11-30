import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useReducedMotion } from '../kit/hooks.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { MOTORS, LIPO, cellZone, packVoltage } from './droneModel.js';
import { Frame, Motor, Prop, Hit } from './quadParts.jsx';
import { motorXY } from './quadGeom.js';

// Aha: two habits keep a drone bench safe. Motor tests only with every prop off, and a LiPo cell lives
// in a window: never above 4.2 V, land by 3.5 V, store at 3.6 to 3.9 V, never below 3.0 V.

const W = 640;
const H = 430;
const CX = 170;
const CY = 190;
const D = 150;
const SX = 404; // voltage scale
const vs = linear([2.8, 4.3], [392, 40]);
const ZONES = [
  { lo: 4.2, hi: 4.3, c: ui.bad, label: 'never charge above 4.2 V' },
  { lo: 3.5, hi: 4.2, c: '#7fb08f', label: null },
  { lo: 3.6, hi: 3.9, c: ui.ok, label: 'store at 3.6 to 3.9 V' },
  { lo: 3.0, hi: 3.5, c: '#d9a441', label: 'below 3.5 V: land (drone packs)' },
  { lo: 2.8, hi: 3.0, c: ui.bad, label: 'never below 3.0 V under load' },
];

export default function BenchSafety() {
  const svgRef = useRef(null);
  const [props, setProps] = useState([true, true, true, true]);
  const [test, setTest] = useState('idle'); // idle | blocked | spinning
  const [v, setV] = useState(3.8);
  const reduced = useReducedMotion();
  const allOff = props.every((p) => !p);
  const zone = cellZone(v);
  const pressTest = () => setTest(allOff ? 'spinning' : 'blocked');
  const remove = (i) => {
    setProps((p) => p.map((x, k) => (k === i ? false : x)));
    if (test === 'blocked') setTest('idle');
  };
  const msg = {
    idle: allOff ? 'All props are off. Motor tests are safe now.' : `${props.filter(Boolean).length} props still fitted. Click each prop to take it off.`,
    blocked: 'Locked: take every prop off before testing motors.',
    spinning: 'Motors spinning on the bench, props off: safe.',
  }[test];

  return (
    <FigureFrame
      title="Props off, and a LiPo cell’s safe window"
      kind="interactive"
      hint="Click each prop to take it off, then press Test motors. Drag the orange dot on the voltage scale."
      caption="Test motors only with every prop removed. A LiPo cell must stay between 3.0 V and 4.2 V; land by 3.5 V, and store a pack at 3.6 to 3.9 V per cell."
      illustrative="Voltage limits are from the Gens Ace / Tattu LiPo manual; the 3.5 V cut-off is Tattu's recommendation for drone packs. Other makers may differ, so read your pack's label."
      description={`${msg} Cell voltage ${v.toFixed(2)} V, a 4S pack would read ${packVoltage(v).toFixed(1)} V: ${zone.text}.`}
      controls={
        <>
          <Readout label="Cell" value={`${v.toFixed(2)} V`} tone={zone.ok ? 'good' : 'bad'} />
          <Readout label="4S pack (four cells)" value={`${packVoltage(v).toFixed(1)} V`} />
          <Button onClick={() => { setProps([true, true, true, true]); setTest('idle'); }}>Put the props back</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A drone on a bench with removable props, and a LiPo cell voltage scale">
        <rect x={6} y={18} width={328} height={346} rx="10" fill="#c9b27a" opacity="0.35" />
        <Label x={14} y={36} size={11.5}>workbench</Label>
        <Frame cx={CX} cy={CY} d={D} />
        {MOTORS.map((m, i) => {
          const { x, y } = motorXY(m, CX, CY, D);
          return (
            <g key={m.n}>
              {props[i] ? (
                <Hit label={`Prop on motor ${m.n}, ${m.name}. Press to remove it.`} onClick={() => remove(i)}>
                  <Prop x={x} y={y} r={48} spin={m.spin} speed={0} />
                </Hit>
              ) : (
                <Prop x={x} y={y} r={48} spin={m.spin} removed />
              )}
              <Motor x={x} y={y} />
              {test === 'spinning' && (
                <circle cx={x} cy={y} r="22" fill="none" stroke={ui.ok} strokeWidth="3" strokeDasharray="6 6">
                  {!reduced && <animateTransform attributeName="transform" type="rotate" from={`0 ${x} ${y}`} to={`${m.spin > 0 ? -360 : 360} ${x} ${y}`} dur="0.6s" repeatCount="indefinite" />}
                </circle>
              )}
            </g>
          );
        })}

        <Hit label={allOff ? 'Test motors' : 'Test motors (locked until all props are off)'} onClick={pressTest}>
          <rect x={CX - 95} y={378} width={190} height={34} rx="8" fill={allOff ? ui.ok : '#8a7a68'} />
          <text x={CX} y={400} textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">{allOff ? 'Test motors' : 'Test motors (locked)'}</text>
        </Hit>

        {/* LiPo cell scale */}
        <Label x={SX - 6} y={22} size={12.5} color={ui.ink} weight={700}>one LiPo cell</Label>
        {ZONES.map((z) => (
          <rect key={z.label ?? 'fly'} x={SX} y={vs(z.hi)} width={z.label && z.lo === 3.6 ? 26 : 18} height={vs(z.lo) - vs(z.hi)} fill={z.c} opacity={z.lo === 3.5 && !z.label ? 0.6 : 0.9} />
        ))}
        {ZONES.filter((z) => z.label).map((z) => (
          <Label key={z.label} x={SX + 34} y={(vs(z.hi) + vs(z.lo)) / 2 + 4} size={11.5} color={ui.ink}>{z.label}</Label>
        ))}
        {[3.0, 3.5, 4.2].map((t) => (
          <line key={t} x1={SX - 6} x2={SX + 30} y1={vs(t)} y2={vs(t)} stroke={ui.ink} strokeWidth="1.5" />
        ))}
        {[2.8, 3.0, 3.2, 3.4, 3.6, 3.8, 4.0, 4.2].map((t) => (
          <Label key={t} x={SX - 8} y={vs(t) + 4} anchor="end" size={10.5}>{t.toFixed(1)}</Label>
        ))}
        <Label x={SX - 8} y={vs(4.3) - 4} anchor="end" size={10.5}>V</Label>
        <line x1={SX - 4} x2={SX + 30} y1={vs(v)} y2={vs(v)} stroke={ui.accent} strokeWidth="2.5" />
        <DragHandle
          svgRef={svgRef}
          x={SX + 9}
          y={vs(v)}
          axis="y"
          label="Cell voltage"
          valueText={`${v.toFixed(2)} volts: ${zone.text}`}
          onDrag={({ y }) => setV(Math.round(Math.max(2.8, Math.min(4.3, vs.invert(y))) * 100) / 100)}
          onStep={(dir, big) => setV((x) => Math.round(Math.max(2.8, Math.min(4.3, x + dir * (big ? 0.1 : 0.05))) * 100) / 100)}
        />
        <Label x={SX - 6} y={H - 10} size={11.5} color={zone.ok ? ui.ok : ui.bad} weight={700}>{v.toFixed(2)} V: {zone.short}</Label>
      </SchematicSvg>
      <div className={`fk-panel ${test === 'blocked' ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
        <p>{msg}</p>
        <p className="fk-panel__meta">Cell at {v.toFixed(2)} V ({LIPO.floor.toFixed(1)} to {LIPO.max.toFixed(1)} V is the allowed range): {zone.text}.</p>
      </div>
    </FigureFrame>
  );
}
