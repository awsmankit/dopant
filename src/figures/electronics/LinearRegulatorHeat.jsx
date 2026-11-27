import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Button } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Ground, Dot, ValueKnob, Label, Sub, SchematicSvg, SplitStage, Arrowhead, Battery } from './schematic.jsx';
import { LM1117, regulatorHeat } from './linearRegulator.js';
import { volts, watts, amps } from './format.js';

// Aha: a linear regulator is a resistor that adjusts itself. Everything above 3.3 V is burned in it
// as heat (drop × current), so the efficiency is roughly Vout / Vin. Drag the input up and watch the
// chip's temperature run past its limit while the load gets exactly the same power.
const W = 640; // circuit panel
const WT = 160; // thermometer panel
const H = 350;
const YT = 110; // top rail
const YB = 318; // ground rail
const XIN = 74;
const XP0 = 176; // pass element
const XP1 = 330;
const XDIV = 430;
const XLOAD = 540;
const TH = { x: 46, t: 70, b: 300 }; // thermometer
const tScale = linear([0, 300], [TH.b, TH.t]);

export default function LinearRegulatorHeat() {
  const svgRef = useRef(null);
  const thermoRef = useRef(null);
  const barRef = useRef(null);
  const [vin, setVin] = useState(12);
  const [iload, setIload] = useState(0.5);
  const [pkg, setPkg] = useState('sot223');
  const h = regulatorHeat({ vin, iload, pkg });
  const xm = (XP0 + XP1) / 2;
  const tjShown = Math.min(300, h.tj);
  const bar = linear([0, Math.max(h.pIn, 1e-9)], [30, 610]);
  const flame = Math.min(1, h.pTotal / 4);

  return (
    <FigureFrame
      title="A linear regulator turns the extra voltage into heat"
      kind="interactive"
      hint="Drag the input voltage knob up and down, then the load current knob. Watch the chip's temperature."
      caption="A linear regulator is a resistor that adjusts itself to hold the output at 3.3 V. The voltage it drops times the current through it becomes heat, so the efficiency is about Vout / Vin. From 12 V at 0.5 A it burns 4.4 W to deliver 1.65 W, enough to drive an LM1117 past 125 °C in either package."
      description={`LM1117-3.3 in ${LM1117.packages[pkg].label} with ${volts(vin, 1)} in and ${amps(iload)} out. ${volts(h.vDrop)} across the pass element, which dissipates ${watts(h.pPass)} plus ${watts(h.pGround)} from the ground current, ${watts(h.pTotal)} in total. The load gets ${watts(h.pLoad)}; efficiency ${(h.efficiency * 100).toFixed(0)} %. Junction temperature ${h.tj.toFixed(0)} °C on a 25 °C bench (limit 125 °C).`}
      controls={
        <>
          <Segmented label="Package" value={pkg} onChange={setPkg} options={[{ value: 'sot223', label: 'SOT-223 (61.6 °C/W)' }, { value: 'to220', label: 'TO-220 (23.8 °C/W)' }]} />
          <Readout label="Heat in the regulator" value={watts(h.pTotal)} tone={h.overTemp ? 'bad' : undefined} />
          <Readout label="Efficiency" value={`${(h.efficiency * 100).toFixed(0)} %`} />
          <Readout label="Junction" value={`${h.tj.toFixed(0)} °C`} tone={h.overTemp ? 'bad' : 'good'} />
          <Button onClick={() => { setVin(5); setIload(0.5); }}>Case 1: 5 V in</Button>
          <Button onClick={() => { setVin(12); setIload(0.5); }}>Case 2: 12 V in</Button>
        </>
      }
    >
      <SplitStage>
      <SchematicSvg svgRef={svgRef} width={W} height={H} inSplit label="Linear regulator drawn as a variable resistor in series with the load">
        {/* input */}
        <Wire pts={[[XIN, YT], [XP0, YT]]} amps={iload} />
        <Wire pts={[[XIN, YT], [XIN, 200]]} />
        <Battery x={XIN} y={210} />
        <Wire pts={[[XIN, 220], [XIN, YB]]} />
        <Label x={XIN + 18} y={240} size={15} color={ui.ink} weight={700}>V<Sub>in</Sub></Label>
        <Label x={XIN + 18} y={260} size={15} color={ui.accent} weight={700}>{volts(vin, 1)}</Label>
        <ValueKnob svgRef={svgRef} x={30} y={214} length={170} value={vin} min={4.6} max={LM1117.vinMax} scale="linear" step={0.1} onChange={setVin} label="Input voltage" valueText={`${volts(vin, 1)}, ${watts(h.pTotal)} of heat`} />

        {/* the pass element: a variable resistor that heats up */}
        <rect x={XP0 - 12} y={YT - 46} width={XP1 - XP0 + 24} height={190} rx="12" fill="none" stroke={ui.ink2} strokeDasharray="6 4" />
        <Label x={XP0 - 4} y={YT - 52} size={12} color={ui.ink2} weight={700}>LM1117-3.3</Label>
        <ellipse cx={xm} cy={YT} rx={34 + 22 * flame} ry={18 + 12 * flame} fill={ui.bad} opacity={0.08 + 0.3 * flame} />
        <Resistor x1={XP0} y1={YT} x2={XP1} y2={YT} body={60} color={h.overTemp ? ui.bad : ui.ink} />
        <line x1={xm - 30} y1={YT + 18} x2={xm + 28} y2={YT - 20} stroke={ui.ink} strokeWidth="1.8" />
        <Arrowhead x={xm + 28} y={YT - 20} angle={-34} size={7} color={ui.ink} />
        <Wire pts={[[XP1, YT], [XLOAD, YT], [XLOAD, 160]]} amps={iload} />
        <Label x={xm} y={YT - 26} anchor="middle" size={13} color={ui.bad} weight={700}>{volts(h.vDrop)} across × {amps(iload)} = {watts(h.pPass)}</Label>

        {/* control loop: compare a divider tap with a reference */}
        <Dot x={XDIV} y={YT} />
        <Wire pts={[[XDIV, YT], [XDIV, 150]]} />
        <Resistor x1={XDIV} y1={150} x2={XDIV} y2={200} body={34} />
        <Resistor x1={XDIV} y1={220} x2={XDIV} y2={270} body={34} />
        <Wire pts={[[XDIV, 200], [XDIV, 220]]} />
        <Wire pts={[[XDIV, 270], [XDIV, YB]]} />
        <Dot x={XDIV} y={210} />
        <path d={`M300,186 L300,234 L256,210 Z`} fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <Label x={304} y={202} size={11} color={ui.ink}>−</Label>
        <Label x={304} y={228} size={11} color={ui.ink}>+</Label>
        <Wire pts={[[XDIV, 210], [360, 210], [360, 198], [300, 198]]} />
        <Wire pts={[[300, 222], [330, 222], [330, 260]]} />
        <Battery x={330} y={270} plus={false} />
        <Wire pts={[[330, 280], [330, YB]]} />
        <Label x={348} y={276} size={10.5}>1.25 V ref</Label>
        <Wire pts={[[256, 210], [xm, 210], [xm, YT + 22]]} />
        <Label x={xm - 20} y={278} anchor="middle" size={11} color={ui.ink2}>control: adjusts the resistance</Label>
        <Label x={xm - 20} y={292} anchor="middle" size={11} color={ui.ink2}>to hold the output at 3.3 V</Label>

        {/* load */}
        <Label x={XLOAD - 8} y={YT - 12} anchor="end" size={14} color={ui.ink} weight={700}>V<Sub>out</Sub> 3.30 V</Label>
        <Resistor x1={XLOAD} y1={160} x2={XLOAD} y2={260} body={52} />
        <Wire pts={[[XLOAD, 260], [XLOAD, YB], [XIN, YB]]} amps={iload} />
        <Ground x={300} y={YB} />
        <Label x={XLOAD + 16} y={194} size={13} color={ui.ink} weight={700}>load</Label>
        <Label x={XLOAD + 16} y={212} size={13} color={ui.accent} weight={700}>{amps(iload)}</Label>
        <Label x={XLOAD + 16} y={230} size={12} color={ui.ok} weight={700}>gets {watts(h.pLoad)}</Label>
        <ValueKnob svgRef={svgRef} x={XLOAD - 30} y={210} length={100} value={iload} min={0.05} max={LM1117.iMax} scale="linear" step={0.05} onChange={setIload} label="Load current" valueText={`${amps(iload)}`} />

      </SchematicSvg>
      <SchematicSvg svgRef={thermoRef} width={WT} height={360} inSplit label="Chip junction temperature">
        {/* thermometer */}
        <rect x={TH.x - 9} y={TH.t} width="18" height={TH.b - TH.t} rx="9" fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
        <rect x={TH.x - 5} y={tScale(tjShown)} width="10" height={TH.b - tScale(tjShown)} rx="5" fill={h.overTemp ? ui.bad : ui.accent} />
        <circle cx={TH.x} cy={TH.b + 10} r="13" fill={h.overTemp ? ui.bad : ui.accent} stroke={ui.ink} strokeWidth="1.6" />
        <line x1={TH.x - 16} x2={TH.x + 16} y1={tScale(125)} y2={tScale(125)} stroke={ui.bad} strokeWidth="2" />
        <Label x={TH.x + 18} y={tScale(125) + 4} size={10.5} color={ui.bad}>125 °C limit</Label>
        <line x1={TH.x - 12} x2={TH.x + 12} y1={tScale(25)} y2={tScale(25)} stroke={ui.ink2} />
        <Label x={TH.x + 18} y={tScale(25) + 4} size={10.5}>25 °C bench</Label>
        <Label x={TH.x} y={TH.t - 26} anchor="middle" size={12} color={ui.ink} weight={700}>chip</Label>
        <Label x={TH.x} y={TH.t - 10} anchor="middle" size={13} color={h.overTemp ? ui.bad : ui.ink} weight={700}>
          {h.tj > 300 ? '> 300' : h.tj.toFixed(0)} °C
        </Label>
        {h.overTemp && <Label x={TH.x} y={TH.b + 42} anchor="middle" size={11} color={ui.bad} weight={700}>shuts down</Label>}

      </SchematicSvg>
      </SplitStage>
      <SchematicSvg svgRef={barRef} width={640} height={80} label="Where the input power goes">
        {/* where the input power goes */}
        <Label x={40} y={18} size={12} color={ui.ink} weight={700}>Where the {watts(h.pIn)} from the input goes</Label>
        <rect x={bar(0)} y={28} width={bar(h.pLoad) - bar(0)} height="24" fill={ui.ok} opacity="0.85" />
        <rect x={bar(h.pLoad)} y={28} width={bar(h.pLoad + h.pPass) - bar(h.pLoad)} height="24" fill={ui.bad} opacity="0.85" />
        <rect x={bar(h.pLoad + h.pPass)} y={28} width={bar(h.pIn) - bar(h.pLoad + h.pPass)} height="24" fill={ui.ink2} opacity="0.6" />
        <Label x={bar(0)} y={72} size={12} color={ui.ok} weight={700}>load {watts(h.pLoad)}</Label>
        <Label x={610} y={72} anchor="end" size={12} color={ui.bad} weight={700}>heat {watts(h.pTotal)} (incl. {watts(h.pGround)} ground current)</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
