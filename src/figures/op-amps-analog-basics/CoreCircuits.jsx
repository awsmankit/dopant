import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Resistor, Ground, Dot, ValueKnob, CurrentArrow } from '../electronics/schematic.jsx';
import { ohms, amps } from '../electronics/format.js';
import { OpAmp, Terminal } from './opampParts.jsx';
import { signedVolts } from './opampFormat.js';
import { CIRCUITS, solveCircuit } from './opampModel.js';

// Aha: five different circuits, one method. With feedback the (−) input sits at the same voltage as
// (+), and no current enters either input; Ohm's law does the rest. Drive the output into the supply
// and the method stops working (V− no longer equals V+).

const RAIL = 12;
const W = 640;
const HEIGHT = { follower: 340, noninv: 340, inverting: 290, summing: 300, difference: 390 };
const OX = 400;
const OY = 170;
const NX = 310; // the (−) node
const TOP = 70; // feedback path
const PX = 340; // the (+) wire turns down here

const FORMULA = {
  follower: () => 'Vout = Vin',
  noninv: (p) => `Vout = (1 + Rf/Rg) × Vin = ${1 + p.rf / p.rg} × Vin`,
  inverting: (p) => `Vout = −(Rf/Rin) × Vin = −${p.rf / p.rin} × Vin`,
  summing: () => 'Vout = −Rf × (V1/R1 + V2/R2) = −(V1 + V2)',
  difference: (p) => `Vout = (R2/R1) × (V2 − V1) = ${p.r2 / p.r1} × (V2 − V1)`,
};

function InputKnob({ svgRef, x, y, value, onChange, name }) {
  return (
    <g>
      <Terminal x={x} y={y} />
      <Label x={x - 8} y={y - 12} size={13} color={ui.accent} weight={700}>{name}</Label>
      <Label x={x - 8} y={y + 20} size={12.5} color={ui.accent} weight={700}>{signedVolts(value)}</Label>
      <ValueKnob svgRef={svgRef} x={x - 40} y={y} length={70} value={value} min={-2} max={2} scale="linear" step={0.1} onChange={onChange} label={`Input ${name}`} valueText={signedVolts(value)} />
    </g>
  );
}

export default function CoreCircuits() {
  const svgRef = useRef(null);
  const [kind, setKind] = useState('inverting');
  const [inputs, setInputs] = useState(() => Object.fromEntries(Object.entries(CIRCUITS).map(([k, c]) => [k, { ...c.inputs }])));
  const c = CIRCUITS[kind];
  const p = c.parts;
  const vin = inputs[kind];
  const s = solveCircuit(kind, vin, p, -RAIL, RAIL);
  const setIn = (name) => (v) => setInputs((old) => ({ ...old, [kind]: { ...old[kind], [name]: Math.round(v * 10) / 10 } }));
  const equal = Math.abs(s.vminus - s.vplus) < 1e-9;
  const mainI = typeof s.i === 'object' ? s.i.total : s.i;
  // positive model current runs into the (−) node from the inputs; in the non-inverting circuit it
  // runs from the output, through Rf, to the node
  const flowsRight = kind === 'noninv' ? mainI < 0 : mainI > 0;

  const H = HEIGHT[kind];
  const out = [OX + 36, OY];
  const xr = 500; // feedback comes down here to the output
  const hasRf = kind !== 'follower';

  return (
    <FigureFrame
      title="Five circuits, two rules"
      kind="interactive"
      hint="Pick a circuit, then drag the knob beside each input. Watch the voltages at the two op-amp inputs."
      caption="Rule 1: no current flows into the inputs. Rule 2: with negative feedback, V− equals V+. That is enough to work out every circuit here with Ohm's law, until the output hits the supply."
      illustrative="ideal op-amp on a ±12 V supply whose output reaches the rails."
      description={`${c.label} amplifier. ${Object.entries(vin).map(([k, v]) => `${k.toUpperCase()} = ${signedVolts(v)}`).join(', ')}. V+ = ${signedVolts(s.vplus)}, V− = ${signedVolts(s.vminus)}, output ${signedVolts(s.vout)}${s.clipped ? ', clipped at the supply so V− no longer equals V+' : ''}.`}
      controls={
        <>
          <Segmented
            label="Circuit"
            value={kind}
            options={Object.entries(CIRCUITS).map(([k, v]) => ({ value: k, label: v.label }))}
            onChange={setKind}
          />
          <Readout label="Output" value={signedVolts(s.vout)} tone={s.clipped ? 'bad' : 'good'} />
          <Readout label="V− and V+" value={equal ? 'equal' : 'not equal'} tone={equal ? 'good' : 'bad'} />
          <Button onClick={() => setInputs((old) => ({ ...old, [kind]: { ...CIRCUITS[kind].inputs } }))}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label={`${c.label} amplifier schematic`}>
        <OpAmp x={OX} y={OY} />
        {/* output */}
        <Wire pts={[out, [570, OY]]} />
        <Terminal x={572} y={OY} />
        <Label x={572} y={OY - 16} anchor="middle" size={14} color={s.clipped ? ui.bad : ui.ink} weight={800}>{signedVolts(s.vout)}</Label>
        <Label x={572} y={OY + 26} anchor="middle" size={12}>{s.clipped ? 'at the rail' : 'Vout'}</Label>

        {/* (−) node and the feedback path over the top */}
        <Wire pts={[[NX, OY - 16], [OX - 36, OY - 16]]} />
        <Wire pts={[[NX, OY - 16], [NX, TOP]]} />
        {hasRf ? (
          <>
            <Wire pts={[[NX, TOP], [350, TOP]]} />
            <Resistor x1={350} y1={TOP} x2={460} y2={TOP} body={56} />
            <Wire pts={[[460, TOP], [xr, TOP], [xr, OY]]} />
            <Label x={405} y={TOP - 16} anchor="middle" size={12.5} color={ui.ink}>{kind === 'difference' ? 'R2' : 'Rf'} {ohms(p.rf ?? p.r2)}</Label>
          </>
        ) : (
          <Wire pts={[[NX, TOP], [xr, TOP], [xr, OY]]} />
        )}
        <Dot x={xr} y={OY} />
        <Dot x={NX} y={OY - 16} />

        {/* the (+) side */}
        {(kind === 'inverting' || kind === 'summing') && (
          <>
            <Wire pts={[[OX - 36, OY + 16], [PX, OY + 16], [PX, OY + 34]]} />
            <Ground x={PX} y={OY + 34} />
          </>
        )}
        {(kind === 'follower' || kind === 'noninv') && (
          <>
            <Wire pts={[[OX - 36, OY + 16], [PX, OY + 16], [PX, 290], [120, 290]]} />
            <InputKnob svgRef={svgRef} x={116} y={290} value={vin.v1} onChange={setIn('v1')} name="Vin" />
          </>
        )}
        {kind === 'difference' && (
          <>
            <Wire pts={[[OX - 36, OY + 16], [PX, OY + 16], [PX, 262]]} />
            <Resistor x1={130} y1={262} x2={PX} y2={262} body={56} />
            <Resistor x1={PX} y1={262} x2={PX} y2={330} body={36} />
            <Ground x={PX} y={330} />
            <Dot x={PX} y={262} />
            <Label x={235} y={250} anchor="middle" size={12.5} color={ui.ink}>R3 {ohms(p.r3)}</Label>
            <Label x={PX + 14} y={302} size={12.5} color={ui.ink}>R4 {ohms(p.r4)}</Label>
            <InputKnob svgRef={svgRef} x={126} y={262} value={vin.v2} onChange={setIn('v2')} name="V2" />
          </>
        )}

        {/* the (−) side */}
        {kind === 'noninv' && (
          <>
            <Resistor x1={NX} y1={OY - 16} x2={NX} y2={OY + 70} body={40} />
            <Ground x={NX} y={OY + 70} />
            <Label x={NX - 14} y={OY + 34} anchor="end" size={12.5} color={ui.ink}>Rg {ohms(p.rg)}</Label>
          </>
        )}
        {(kind === 'inverting' || kind === 'summing' || kind === 'difference') && (
          <>
            <Resistor x1={130} y1={OY - 16} x2={NX} y2={OY - 16} body={56} />
            <Label x={220} y={OY - 34} anchor="middle" size={12.5} color={ui.ink}>{kind === 'inverting' ? 'Rin' : 'R1'} {ohms(p.rin ?? p.r1)}</Label>
            <InputKnob svgRef={svgRef} x={126} y={OY - 16} value={vin.v1} onChange={setIn('v1')} name="V1" />
          </>
        )}
        {kind === 'summing' && (
          <>
            <Resistor x1={130} y1={250} x2={NX} y2={250} body={56} />
            <Wire pts={[[NX, 250], [NX, OY - 16]]} />
            <Label x={220} y={238} anchor="middle" size={12.5} color={ui.ink}>R2 {ohms(p.r2)}</Label>
            <InputKnob svgRef={svgRef} x={126} y={250} value={vin.v2} onChange={setIn('v2')} name="V2" />
          </>
        )}

        {/* node voltage tags */}
        <g>
          <rect x={OX - 30} y={OY - 64} width={118} height={22} rx="6" fill={equal ? '#e6f1e9' : '#fbe7e2'} stroke={equal ? ui.ok : ui.bad} />
          <Label x={OX + 29} y={OY - 48} anchor="middle" size={12.5} color={equal ? ui.ok : ui.bad} weight={700}>V− = {signedVolts(s.vminus)}</Label>
          <rect x={OX - 30} y={OY + 44} width={118} height={22} rx="6" fill="#fffaf0" stroke={ui.grid} />
          <Label x={OX + 29} y={OY + 60} anchor="middle" size={12.5} color={ui.ink} weight={700}>V+ = {signedVolts(s.vplus)}</Label>
        </g>
        {(kind === 'inverting' || kind === 'summing') && equal && (
          <Label x={NX - 6} y={OY + 28} anchor="end" size={11.5} color={ui.ok}>virtual ground</Label>
        )}

        {/* current through the feedback resistor; none goes into the input */}
        {hasRf && Math.abs(mainI) > 1e-9 && (
          <g>
            {flowsRight ? (
              <CurrentArrow x1={372} y1={TOP + 18} x2={428} y2={TOP + 18} />
            ) : (
              <CurrentArrow x1={428} y1={TOP + 18} x2={372} y2={TOP + 18} />
            )}
            <Label x={446} y={TOP + 23} size={12} color={ui.accent} weight={700}>{amps(Math.abs(mainI))}</Label>
          </g>
        )}
        <Label x={OX - 40} y={OY - 22} anchor="end" size={11}>0 A in</Label>

        <Label x={W / 2} y={H - 8} anchor="middle" size={13} color={ui.ink} weight={700}>{FORMULA[kind](p)}</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
