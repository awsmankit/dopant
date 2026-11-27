import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Battery, Ground, Dot, CurrentArrow, ValueKnob, Label, SchematicSvg } from './schematic.jsx';
import { E24 } from './eseries.js';
import { MIXED_DEFAULT, solveMixed } from './resistorNetworks.js';
import { ohms, amps, volts } from './format.js';

// Aha: whatever values you pick, the current into node A equals the currents out of it (KCL) and the
// drops around the loop add up to the supply (KVL). And in the parallel pair the SMALLER resistor
// carries the LARGER current: arrow thickness shows each branch's share.
const W = 640;
const H = 430;
const X_BAT = 92;
const Y_TOP = 78;
const Y_BOT = 318;
const X_A = 340;
const X_R3 = 484;
const R_MIN = 10;
const R_MAX = 10e3;

const share = (i, total) => 1.6 + 5 * Math.min(1, Math.abs(i / total));

export default function MixedNetworkSchematic() {
  const svgRef = useRef(null);
  const [vs, setVs] = useState(MIXED_DEFAULT.vs);
  const [r1, setR1] = useState(MIXED_DEFAULT.r1);
  const [r2, setR2] = useState(MIXED_DEFAULT.r2);
  const [r3, setR3] = useState(MIXED_DEFAULT.r3);
  const m = solveMixed({ vs, r1, r2, r3 });
  const yMid = (Y_TOP + Y_BOT) / 2;
  const total = m.i1 || 1;
  const reset = () => {
    setVs(MIXED_DEFAULT.vs);
    setR1(MIXED_DEFAULT.r1);
    setR2(MIXED_DEFAULT.r2);
    setR3(MIXED_DEFAULT.r3);
  };

  return (
    <FigureFrame
      title="Reading a series-parallel network"
      kind="interactive"
      hint="Drag any orange knob (the battery's too). The checks at the bottom always balance."
      caption="R1 carries the whole supply current; at node A it splits between R2 and R3, and the smaller resistor takes the larger share. Whatever the values, the currents into a node equal the currents out (KCL), and the drops around the loop add up to the supply (KVL)."
      description={`Schematic: a ${volts(vs, 1)} supply feeds R1 = ${ohms(r1)} into node A. From node A, R2 = ${ohms(r2)} and R3 = ${ohms(r3)} go in parallel to node B at ground. The pair is equivalent to ${ohms(m.rPair)}. R1 carries ${amps(m.i1)} with ${volts(m.v1)} across it; the pair has ${volts(m.v2)} across it, with ${amps(m.i2)} in R2 and ${amps(m.i3)} in R3.`}
      controls={
        <>
          <Readout label="Total resistance" value={ohms(m.rTotal)} />
          <Readout label="Supply current" value={amps(m.i1)} />
          <Button onClick={reset}>Back to the worked example</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Mixed series-parallel network with draggable values">
        {/* wiring */}
        <Wire pts={[[X_BAT, yMid - 8], [X_BAT, Y_TOP], [150, Y_TOP]]} amps={m.i1} />
        <Wire pts={[[290, Y_TOP], [X_A, Y_TOP]]} amps={m.i1} />
        <Wire pts={[[X_A, Y_TOP], [X_A, Y_TOP + 40]]} amps={m.i2} />
        <Wire pts={[[X_A, Y_TOP], [X_R3, Y_TOP], [X_R3, Y_TOP + 40]]} amps={m.i3} />
        <Wire pts={[[X_R3, Y_BOT - 40], [X_R3, Y_BOT], [X_A, Y_BOT]]} amps={m.i3} />
        <Wire pts={[[X_A, Y_BOT - 40], [X_A, Y_BOT]]} amps={m.i2} />
        <Wire pts={[[X_A, Y_BOT], [X_BAT, Y_BOT], [X_BAT, yMid + 8]]} amps={m.i1} />
        <Resistor x1={150} y1={Y_TOP} x2={290} y2={Y_TOP} body={58} />
        <Resistor x1={X_A} y1={Y_TOP + 40} x2={X_A} y2={Y_BOT - 40} body={64} />
        <Resistor x1={X_R3} y1={Y_TOP + 40} x2={X_R3} y2={Y_BOT - 40} body={64} />
        <Battery x={X_BAT} y={yMid} />
        <Ground x={230} y={Y_BOT} />

        {/* the parallel pair, grouped */}
        <rect x={X_A - 50} y={Y_TOP + 26} width={X_R3 - X_A + 192} height={Y_BOT - Y_TOP - 52} rx="12" fill="none" stroke={ui.blue} strokeDasharray="6 5" strokeWidth="1.4" />
        <Label x={X_R3 + 134} y={Y_BOT - 36} anchor="end" size={12} color={ui.blue}>
          R2 and R3 together = {ohms(m.rPair)}
        </Label>

        {/* nodes */}
        <Dot x={X_A} y={Y_TOP} r={5} />
        <Dot x={X_A} y={Y_BOT} r={5} />
        <Label x={X_A + 10} y={Y_TOP - 12} size={14} color={ui.ink} weight={700}>node A ({volts(m.vMid)})</Label>
        <Label x={X_A + 10} y={Y_BOT + 22} size={14} color={ui.ink} weight={700}>node B (0 V)</Label>

        {/* current arrows: thickness shows each branch's share of the supply current */}
        <CurrentArrow x1={100} y1={Y_TOP - 14} x2={140} y2={Y_TOP - 14} width={share(m.i1, total)} />
        <Label x={98} y={Y_TOP - 26} size={13} color={ui.accent} weight={700}>{amps(m.i1)}</Label>
        <CurrentArrow x1={X_A - 14} y1={Y_TOP + 8} x2={X_A - 14} y2={Y_TOP + 36} width={share(m.i2, total)} />
        <CurrentArrow x1={X_R3 - 14} y1={Y_TOP + 8} x2={X_R3 - 14} y2={Y_TOP + 36} width={share(m.i3, total)} />

        {/* part labels: value, current, voltage */}
        <Label x={220} y={Y_TOP - 22} anchor="middle" size={14} color={ui.ink} weight={700}>R1 {ohms(r1)}</Label>
        <Label x={220} y={Y_TOP + 50} anchor="middle" size={13} color={ui.ink}>{volts(m.v1)} across</Label>
        {[
          [X_A, 'R2', r2, m.i2],
          [X_R3, 'R3', r3, m.i3],
        ].map(([x, name, r, i]) => (
          <g key={name}>
            <Label x={x + 18} y={yMid - 18} size={14} color={ui.ink} weight={700}>{name} {ohms(r)}</Label>
            <Label x={x + 18} y={yMid + 2} size={13} color={ui.accent} weight={700}>{amps(i)}</Label>
            <Label x={x + 18} y={yMid + 21} size={13} color={ui.ink}>{volts(m.v2)} across</Label>
          </g>
        ))}
        <Label x={X_BAT + 20} y={yMid + 30} size={15} color={ui.ink} weight={700}>{volts(vs, 1)}</Label>

        {/* draggable values */}
        <ValueKnob svgRef={svgRef} x={44} y={yMid} length={150} value={vs} min={0} max={24} scale="linear" step={0.5} onChange={setVs} label="Supply voltage" valueText={`${volts(vs, 1)}`} />
        <ValueKnob svgRef={svgRef} x={220} y={Y_TOP + 20} axis="x" length={120} value={r1} min={R_MIN} max={R_MAX} series={E24} onChange={setR1} label="R1 resistance" valueText={ohms(r1)} />
        <ValueKnob svgRef={svgRef} x={X_A - 30} y={yMid} length={120} value={r2} min={R_MIN} max={R_MAX} series={E24} onChange={setR2} label="R2 resistance" valueText={ohms(r2)} />
        <ValueKnob svgRef={svgRef} x={X_R3 - 30} y={yMid} length={120} value={r3} min={R_MIN} max={R_MAX} series={E24} onChange={setR3} label="R3 resistance" valueText={ohms(r3)} />

        {/* the two laws, live */}
        <g>
          <Label x={24} y={H - 50} size={14} color={ui.ink}>
            <tspan fontWeight="700">KCL at node A:</tspan> {amps(m.i1)} in = {amps(m.i2)} + {amps(m.i3)} out
            <tspan fill={ui.ok} fontWeight="700"> ✓</tspan>
          </Label>
          <Label x={24} y={H - 22} size={14} color={ui.ink}>
            <tspan fontWeight="700">KVL around the loop:</tspan> {volts(m.v1)} + {volts(m.v2)} = {volts(m.kvlSum)} = the supply
            <tspan fill={ui.ok} fontWeight="700"> ✓</tspan>
          </Label>
        </g>
      </SchematicSvg>
    </FigureFrame>
  );
}
