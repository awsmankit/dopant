import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Battery, ValueKnob } from '../electronics/schematic.jsx';
import { Clickable, ClickStyles } from './motorParts.jsx';
import { DRIVERS, driverAt } from './motorsModel.js';

// Aha: at the same 1 A, the bipolar L298N throws away volts (and watts) that the MOSFET chips keep for
// the motor; and every chip has a supply range.

const W = 640;
const H = 330;
const IDS = ['tb6612', 'drv8833', 'l298'];
const X0 = 180;
const X1 = 610;
const VMAX = 12;
const sx = (v) => X0 + (v / VMAX) * (X1 - X0);
const ROW_Y = [78, 162, 246];
const BH = 22;

const f1 = (v) => v.toFixed(1);
const f2 = (v) => (Math.round(v * 100) / 100).toString();

export default function DriverChips() {
  const svgRef = useRef(null);
  const [supply, setSupply] = useState(6);
  const [sel, setSel] = useState('l298');
  const d = DRIVERS[sel];
  const r = driverAt(sel, supply);

  return (
    <FigureFrame
      title="Three driver chips at 1 A"
      hint="Drag the battery knob to change the supply; click a chip to see its pins and limits."
      caption="Each bar is the battery voltage: the green part reaches the motor, the orange part is lost in the chip as heat (volts lost × 1 A = watts). The bipolar L298N loses 1.8 to 3.2 V; the MOSFET chips lose under 1 V."
      illustrative="the motor is taken to draw a steady 1 A. Hatching spans the datasheet range: typical to maximum for the TB6612FNG, 25 °C typical to 85 °C maximum for the DRV8833, minimum to maximum for the L298N."
      description={`Battery ${f1(supply)} V, motor current 1 A. ${IDS.map((id) => {
        const x = driverAt(id, supply);
        return `${DRIVERS[id].name}: motor gets ${f2(x.motorVolts[0])} to ${f2(x.motorVolts[1])} V, chip heats ${f2(x.heatWatts[0])} to ${f2(x.heatWatts[1])} W${x.problem ? `, but ${f1(supply)} V is ${x.problem}` : ''}.`;
      }).join(' ')}`}
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Voltage reaching the motor through three driver chips">
        <ClickStyles />
        <defs>
          <pattern id="md-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#f6d9bd" />
            <line x1="0" y1="0" x2="0" y2="6" stroke={ui.accent} strokeWidth="2.2" />
          </pattern>
        </defs>

        {/* battery with its knob */}
        <Label x={56} y={40} anchor="middle" size={13} color={ui.ink} weight={800}>Battery</Label>
        <line x1={56} y1={110} x2={56} y2={150} stroke={ui.ink} strokeWidth="2.2" />
        <Battery x={56} y={160} />
        <line x1={56} y1={170} x2={56} y2={210} stroke={ui.ink} strokeWidth="2.2" />
        <Label x={56} y={236} anchor="middle" size={15} color={ui.accent} weight={800}>{`${f1(supply)} V`}</Label>
        <ValueKnob svgRef={svgRef} x={110} y={160} length={150} value={supply} min={5} max={12} scale="linear" step={0.5} onChange={setSupply} label="Battery voltage" valueText={`${f1(supply)} volts`} />
        <Label x={110} y={74} anchor="middle" size={11}>12 V</Label>
        <Label x={110} y={256} anchor="middle" size={11}>5 V</Label>

        {IDS.map((id, k) => {
          const x = driverAt(id, supply);
          const y = ROW_Y[k];
          const [mLo, mHi] = x.motorVolts;
          const bad = !!x.problem;
          const on = sel === id;
          return (
            <Clickable key={id} onClick={() => setSel(id)} label={`${DRIVERS[id].name}: show pins and limits`} pressed={on}>
              <rect x={X0 - 10} y={y - 34} width={X1 - X0 + 20} height={74} rx="10" fill={on ? '#fff4e6' : 'transparent'} stroke={on ? ui.accent : 'transparent'} strokeWidth="1.6" />
              <rect x={X0 - 12} y={y - 36} width={X1 - X0 + 24} height={78} rx="12" fill="none" stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
              <Label x={X0} y={y - 12} size={14} color={ui.ink} weight={800}>{`${DRIVERS[id].name} (${DRIVERS[id].kind})`}</Label>
              <rect x={sx(0)} y={y} width={sx(supply) - sx(0)} height={BH} fill="#fffaf0" stroke={ui.grid} />
              <rect x={sx(0)} y={y} width={Math.max(0, sx(mLo) - sx(0))} height={BH} fill={bad ? '#b9b0a3' : ui.ok} />
              <rect x={sx(mLo)} y={y} width={sx(mHi) - sx(mLo)} height={BH} fill="url(#md-hatch)" />
              <rect x={sx(mHi)} y={y} width={sx(supply) - sx(mHi)} height={BH} fill={ui.accent} />
              <Label x={X0} y={y + BH + 16} size={12} color={bad ? ui.bad : ui.ink} weight={bad ? 700 : 400}>
                {bad
                  ? `${f1(supply)} V is ${x.problem}`
                  : `motor ${f2(mLo)}–${f2(mHi)} V · heat ${f2(x.heatWatts[0])}–${f2(x.heatWatts[1])} W`}
              </Label>
            </Clickable>
          );
        })}
        {[0, 3, 6, 9, 12].map((v) => (
          <g key={v}>
            <line x1={sx(v)} x2={sx(v)} y1={300} y2={306} stroke={ui.ink2} />
            <Label x={sx(v)} y={321} anchor="middle" size={11}>{`${v} V`}</Label>
          </g>
        ))}
        <line x1={sx(0)} x2={sx(VMAX)} y1={300} y2={300} stroke={ui.ink2} />
      </SchematicSvg>
      <div className={`fk-panel${r.problem ? ' fk-panel--bad' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{d.name}</p>
        <p>{`Supply ${d.vMin ?? r.vMin} V${d.vMin ? '' : ' (with 5 V inputs)'} to ${d.vMax} V. ${d.amps}. Loses ${d.dropNote}.`}</p>
        <p>{d.pins} Flyback diodes: {d.diodes}</p>
      </div>
    </FigureFrame>
  );
}
