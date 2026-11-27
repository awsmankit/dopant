import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui, series as palette } from '../kit/theme.js';
import { Wire, Resistor, Battery, ValueKnob, Label, SchematicSvg } from './schematic.jsx';
import { E12 } from './eseries.js';
import { SERIES_DEFAULT, solveSeries } from './seriesParallelModel.js';
import { ohms, amps, volts } from './format.js';

// Aha: in one loop the current is the same everywhere (three meters, one number), and the three
// voltages always stack up to exactly the battery. A bigger resistor takes a bigger share.
const W = 660;
const H = 400;
const XB = 84; // battery
const YT = 70; // top wire
const YB = 330; // bottom wire
const XR = 380; // right side
const COLORS = [palette[1], palette[2], palette[3]];

function Meter({ x, y, value }) {
  return (
    <g>
      <circle cx={x} cy={y} r="17" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
      <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>A</text>
      <Label x={x + 24} y={y + 5} size={13} color={ui.accent} weight={700}>{value}</Label>
    </g>
  );
}

export default function SeriesChainBuilder() {
  const svgRef = useRef(null);
  const [vs, setVs] = useState(SERIES_DEFAULT.vs);
  const [r, setR] = useState(SERIES_DEFAULT.r);
  const s = solveSeries({ vs, r });
  const setOne = (i) => (v) => setR((old) => old.map((x, j) => (j === i ? v : x)));
  const reset = () => {
    setVs(SERIES_DEFAULT.vs);
    setR(SERIES_DEFAULT.r);
  };

  // voltage stack on the right: one bar, split into the three drops
  const barX = 520;
  const barTop = YT;
  const barH = YB - YT;
  const tops = s.drops.map((_, i) => s.drops.slice(0, i).reduce((a, d) => a + (d / vs) * barH, barTop));

  return (
    <FigureFrame
      title="Series: one path, one current"
      kind="interactive"
      hint="Drag the knob beside any resistor. The three meters always agree, and the three voltages always stack up to the battery."
      caption="Parts in series sit one after another on a single path, so the same current flows through each. The battery's voltage is shared out: a bigger resistor takes a bigger share, and the shares always add up to the whole."
      description={`A ${volts(vs, 1)} battery drives R1 = ${ohms(r[0])}, R2 = ${ohms(r[1])} and R3 = ${ohms(r[2])} in one loop. Total resistance ${ohms(s.rTotal)}. All three meters read ${amps(s.current)}. The voltages are ${volts(s.drops[0])}, ${volts(s.drops[1])} and ${volts(s.drops[2])}, which add up to ${volts(s.sum)}.`}
      controls={<Button onClick={reset}>Reset</Button>}
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Three resistors in series with a battery; drag the values">
        <Wire pts={[[XB, (YT + YB) / 2 - 8], [XB, YT], [150, YT]]} amps={s.current} />
        <Wire pts={[[300, YT], [XR, YT], [XR, 120]]} amps={s.current} />
        <Wire pts={[[XR, 280], [XR, YB], [300, YB]]} amps={s.current} />
        <Wire pts={[[150, YB], [XB, YB], [XB, (YT + YB) / 2 + 8]]} amps={s.current} />
        <Resistor x1={150} y1={YT} x2={300} y2={YT} body={60} />
        <Resistor x1={XR} y1={120} x2={XR} y2={280} body={64} />
        <Resistor x1={300} y1={YB} x2={150} y2={YB} body={60} />
        <Battery x={XB} y={(YT + YB) / 2} />
        <Label x={XB - 22} y={(YT + YB) / 2 + 5} anchor="end" size={15} color={ui.ink} weight={700}>{volts(vs, 1)}</Label>

        <Label x={225} y={YT - 20} anchor="middle" size={14} color={COLORS[0]} weight={700}>R1 {ohms(r[0])}</Label>
        <Label x={XR + 16} y={200} size={14} color={COLORS[1]} weight={700}>R2 {ohms(r[1])}</Label>
        <Label x={225} y={YB + 30} anchor="middle" size={14} color={COLORS[2]} weight={700}>R3 {ohms(r[2])}</Label>

        <ValueKnob svgRef={svgRef} x={225} y={YT + 30} axis="x" length={120} value={r[0]} min={100} max={10000} series={E12} onChange={setOne(0)} label="R1 resistance" valueText={ohms(r[0])} color={COLORS[0]} />
        <ValueKnob svgRef={svgRef} x={XR - 34} y={200} length={130} value={r[1]} min={100} max={10000} series={E12} onChange={setOne(1)} label="R2 resistance" valueText={ohms(r[1])} color={COLORS[1]} />
        <ValueKnob svgRef={svgRef} x={225} y={YB - 30} axis="x" length={120} value={r[2]} min={100} max={10000} series={E12} onChange={setOne(2)} label="R3 resistance" valueText={ohms(r[2])} color={COLORS[2]} />
        <ValueKnob svgRef={svgRef} x={XB - 44} y={(YT + YB) / 2 + 70} length={90} value={vs} min={1} max={12} scale="linear" step={0.5} onChange={setVs} label="Battery voltage" valueText={volts(vs, 1)} />

        <Meter x={XB} y={YT + 50} value={amps(s.currents[0])} />
        <Meter x={XR} y={YT + 26} value={amps(s.currents[1])} />
        <Meter x={XR} y={YB - 26} value={amps(s.currents[2])} />

        {/* the battery's voltage, shared out */}
        <Label x={barX + 16} y={barTop - 22} anchor="middle" size={13} color={ui.ink} weight={700}>Where the {volts(vs, 1)} goes</Label>
        {s.drops.map((d, i) => {
          const h = (d / vs) * barH;
          const y = tops[i];
          return (
            <g key={i}>
              <rect x={barX} y={y} width={32} height={Math.max(0, h - 1.5)} rx="3" fill={COLORS[i]} opacity="0.85" />
              {h > 16 && (
                <Label x={barX + 42} y={y + h / 2 + 5} size={13} color={COLORS[i]} weight={700}>
                  R{i + 1}: {volts(d)}
                </Label>
              )}
            </g>
          );
        })}
        <Label x={barX + 16} y={YB + 26} anchor="middle" size={13} color={ui.ok} weight={700}>
          adds up to {volts(s.sum)} ✓
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
