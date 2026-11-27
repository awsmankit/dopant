import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, series as palette } from '../kit/theme.js';
import { Wire, Resistor, Battery, Dot, CurrentArrow, ValueKnob, Label, SchematicSvg } from './schematic.jsx';
import { E12 } from './eseries.js';
import { PARALLEL_DEFAULT, solveParallel } from './seriesParallelModel.js';
import { ohms, amps, volts } from './format.js';

// Aha: every branch gets the full battery voltage; the current splits, the smallest resistor takes
// the biggest share, and together they let through more current than any one alone, so the total
// resistance is lower than the smallest resistor.
const W = 660;
const H = 420;
const XB = 84;
const YT = 70;
const YB = 330;
const XS = [250, 400, 550];
const COLORS = [palette[1], palette[2], palette[3]];

export default function ParallelBranchesSplit() {
  const svgRef = useRef(null);
  const [r, setR] = useState(PARALLEL_DEFAULT.r);
  const vs = PARALLEL_DEFAULT.vs;
  const p = solveParallel({ vs, r });
  const setOne = (i) => (v) => setR((old) => old.map((x, j) => (j === i ? v : x)));
  const width = (i) => 1.6 + 7 * (i / p.total);

  return (
    <FigureFrame
      title="Parallel: same voltage, the current splits"
      kind="interactive"
      hint="Drag the knob beside any resistor. Watch which branch takes the most current, and how the total compares with the smallest resistor."
      caption="Parts in parallel are connected across the same two wires, so each one gets the full battery voltage. The current divides between them: the smallest resistor takes the most. Together they pass more current than any one alone, so the combination acts like a resistor smaller than the smallest."
      description={`A ${volts(vs, 1)} battery with three resistors connected across it: ${ohms(r[0])}, ${ohms(r[1])} and ${ohms(r[2])}. Each has ${volts(vs)} across it. Branch currents ${amps(p.currents[0])}, ${amps(p.currents[1])} and ${amps(p.currents[2])}, total ${amps(p.total)}. Together they act like ${ohms(p.rTotal)}, less than the smallest resistor, ${ohms(p.smallest)}.`}
      controls={
        <>
          <Readout label="Total current" value={amps(p.total)} />
          <Readout label="Acts like one resistor of" value={ohms(p.rTotal)} tone="good" />
          <Button onClick={() => setR(PARALLEL_DEFAULT.r)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Three resistors in parallel across a battery; drag the values">
        <Wire pts={[[XB, (YT + YB) / 2 - 8], [XB, YT], [XS[0], YT]]} amps={p.total} width={2.2 + 2.4} />
        <Wire pts={[[XS[0], YT], [XS[1], YT]]} amps={p.currents[1] + p.currents[2]} />
        <Wire pts={[[XS[1], YT], [XS[2], YT]]} amps={p.currents[2]} />
        <Wire pts={[[XS[2], YB], [XS[1], YB]]} amps={p.currents[2]} />
        <Wire pts={[[XS[1], YB], [XS[0], YB]]} amps={p.currents[1] + p.currents[2]} />
        <Wire pts={[[XS[0], YB], [XB, YB], [XB, (YT + YB) / 2 + 8]]} amps={p.total} width={2.2 + 2.4} />
        {XS.map((x, i) => (
          <g key={x}>
            <Wire pts={[[x, YT], [x, 130]]} amps={p.currents[i]} />
            <Wire pts={[[x, 270], [x, YB]]} amps={p.currents[i]} />
            <Resistor x1={x} y1={130} x2={x} y2={270} body={64} />
            <CurrentArrow x1={x + 16} y1={YT + 14} x2={x + 16} y2={YT + 48} width={width(p.currents[i])} color={COLORS[i]} />
            <Label x={x + 18} y={196} size={14} color={COLORS[i]} weight={700}>R{i + 1} {ohms(r[i])}</Label>
            <Label x={x + 18} y={216} size={13} color={ui.accent} weight={700}>{amps(p.currents[i])}</Label>
            <Label x={x + 18} y={236} size={12} color={ui.ink2}>{volts(vs)} across</Label>
            <ValueKnob svgRef={svgRef} x={x - 32} y={200} length={130} value={r[i]} min={100} max={10000} series={E12} onChange={setOne(i)} label={`R${i + 1} resistance`} valueText={ohms(r[i])} color={COLORS[i]} />
          </g>
        ))}
        {XS.slice(0, 2).map((x) => (
          <g key={`d${x}`}>
            <Dot x={x} y={YT} r={5} />
            <Dot x={x} y={YB} r={5} />
          </g>
        ))}
        <Battery x={XB} y={(YT + YB) / 2} />
        <Label x={XB - 22} y={(YT + YB) / 2 + 5} anchor="end" size={15} color={ui.ink} weight={700}>{volts(vs, 1)}</Label>
        <CurrentArrow x1={120} y1={YT - 16} x2={170} y2={YT - 16} width={4} />
        <Label x={120} y={YT - 28} size={13} color={ui.accent} weight={700}>{amps(p.total)} in total</Label>
        <Label x={W / 2} y={H - 40} anchor="middle" size={14} color={ui.ink}>
          <tspan fontWeight="700">{amps(p.currents[0])} + {amps(p.currents[1])} + {amps(p.currents[2])}</tspan> = {amps(p.total)}
        </Label>
        <Label x={W / 2} y={H - 16} anchor="middle" size={14} color={ui.ink}>
          Together: <tspan fontWeight="700" fill={ui.ok}>{ohms(p.rTotal)}</tspan>, smaller than the smallest ({ohms(p.smallest)})
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
