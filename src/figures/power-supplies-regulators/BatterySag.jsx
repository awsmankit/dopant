import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Battery, Dot, ValueKnob, Label, SchematicSvg } from '../electronics/schematic.jsx';
import { volts, watts, amps } from '../electronics/format.js';
import { batteryTerminal, CELL } from './powerModel.js';

// Aha: a battery is not a fixed voltage. Its voltage falls as it empties (4.2 V to about 3.0 V for a
// lithium-ion cell), and falls again under load, by I × r across its internal resistance. Drag the
// charge and the load, and watch when a regulator after it would run out of headroom.
const W = 640;
const H = 320;
const YT = 92;
const YB = 262;
const XS = 112; // ideal source
const XBOX0 = 70;
const XBOX1 = 262;
const XLOAD = 372;
const NEED = 3.6; // a 3.3 V LDO with 0.3 V dropout (the chapter's check question)
const G = { x: 520, w: 64, t: 66, b: 262 };
const gv = linear([2.8, 4.4], [G.b, G.t]);

export default function BatterySag() {
  const svgRef = useRef(null);
  const [vOpen, setVOpen] = useState(CELL.nominal);
  const [i, setI] = useState(1);
  const b = batteryTerminal({ vOpen, i });
  const short = b.vTerm < NEED;
  const fmtCharge = `${volts(vOpen)} open-circuit`;

  return (
    <FigureFrame
      title="A battery's voltage sags under load"
      kind="interactive"
      hint="Drag the cell's charge knob down as it empties, then drag the load current up."
      caption="A real cell is an ideal voltage with a small resistance inside it. Its voltage falls as it empties, and drops again by I × r whenever you draw current. Anything after it must work over that whole range: the blue line is what a 3.3 V regulator with 0.3 V of dropout needs."
      illustrative={`the internal resistance is an assumed ${CELL.r} Ω; real values vary with chemistry, size, temperature and age.`}
      description={`Lithium-ion cell at ${volts(vOpen)} open-circuit with ${CELL.r} Ω inside, delivering ${amps(i)}. ${volts(b.drop)} is lost inside, so the terminals show ${volts(b.vTerm)} and the cell heats by ${watts(b.pHeat)}. A 3.3 V regulator with 0.3 V dropout needs 3.6 V, so it ${short ? 'can no longer hold its output' : 'still regulates'}.`}
      controls={
        <>
          <Readout label="At the terminals" value={volts(b.vTerm)} tone={short ? 'bad' : 'good'} />
          <Readout label="Lost inside, I × r" value={volts(b.drop)} />
          <Readout label="Heat in the cell" value={watts(b.pHeat)} />
          <Button onClick={() => { setVOpen(CELL.nominal); setI(1); }}>3.7 V at 1 A</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A cell drawn as an ideal source and an internal resistance, feeding a load">
        {/* the cell */}
        <rect x={XBOX0} y={YT - 36} width={XBOX1 - XBOX0} height={YB - YT + 56} rx="12" fill={ui.page} fillOpacity="0.35" stroke={ui.ink2} strokeDasharray="6 4" />
        <Label x={XBOX0 + 10} y={YT - 44} size={13} color={ui.ink} weight={700}>inside the cell</Label>
        <Wire pts={[[XS, YT], [XS, 160]]} />
        <Battery x={XS} y={170} />
        <Wire pts={[[XS, 180], [XS, YB], [XBOX1, YB]]} amps={-i} />
        <Label x={XS + 24} y={204} size={13} color={ui.ink} weight={700}>ideal</Label>
        <Label x={XS + 24} y={222} size={14} color={ui.accent} weight={700}>{volts(vOpen)}</Label>
        <ValueKnob svgRef={svgRef} x={36} y={172} length={150} value={vOpen} min={CELL.empty} max={CELL.full} scale="linear" step={0.05} onChange={setVOpen} label="Cell charge (open-circuit voltage)" valueText={fmtCharge} />
        <Label x={36} y={262} anchor="middle" size={11}>empty</Label>
        <Label x={36} y={86} anchor="middle" size={11}>full</Label>

        <Wire pts={[[XS, YT], [150, YT]]} amps={i} />
        <Resistor x1={150} y1={YT} x2={226} y2={YT} body={44} color={ui.bad} />
        <Label x={188} y={YT - 16} anchor="middle" size={13} color={ui.bad} weight={700}>r = {CELL.r} Ω</Label>
        <Label x={188} y={YT + 30} anchor="middle" size={12} color={ui.bad}>loses {volts(b.drop)}</Label>
        <Wire pts={[[226, YT], [XBOX1, YT]]} amps={i} />
        <Dot x={XBOX1} y={YT} r={5} />
        <Dot x={XBOX1} y={YB} r={5} />
        <Label x={XBOX1 + 8} y={YT - 10} size={12} color={ui.ink}>+</Label>

        {/* the load */}
        <Wire pts={[[XBOX1, YT], [XLOAD, YT], [XLOAD, 138]]} amps={i} />
        <Resistor x1={XLOAD} y1={138} x2={XLOAD} y2={218} body={50} />
        <Wire pts={[[XLOAD, 218], [XLOAD, YB], [XBOX1, YB]]} amps={i} />
        <Label x={XLOAD - 14} y={172} anchor="end" size={13} color={ui.ink} weight={700}>load</Label>
        <Label x={XLOAD - 14} y={190} anchor="end" size={13} color={ui.accent} weight={700}>{amps(i)}</Label>
        <ValueKnob svgRef={svgRef} x={XLOAD + 40} y={178} length={150} value={i} min={0} max={CELL.iMax} scale="linear" step={0.1} onChange={setI} label="Load current" valueText={`${amps(i)}, terminals at ${volts(b.vTerm)}`} />
        <Label x={XLOAD + 40} y={86} anchor="middle" size={11}>{CELL.iMax} A</Label>
        <Label x={XLOAD + 40} y={276} anchor="middle" size={11}>0 A</Label>

        {/* voltage gauge */}
        <Label x={G.x + G.w / 2} y={G.t - 34} anchor="middle" size={13} color={ui.ink} weight={700}>voltage at the</Label>
        <Label x={G.x + G.w / 2} y={G.t - 18} anchor="middle" size={13} color={ui.ink} weight={700}>terminals</Label>
        <rect x={G.x} y={G.t} width={G.w} height={G.b - G.t} rx="6" fill={ui.paper} stroke={ui.ink2} />
        {[3, 3.5, 4].map((v) => (
          <g key={v}>
            <line x1={G.x - 5} x2={G.x} y1={gv(v)} y2={gv(v)} stroke={ui.ink2} />
            <Label x={G.x - 8} y={gv(v) + 4} anchor="end" size={11}>{v.toFixed(1)} V</Label>
          </g>
        ))}
        <rect x={G.x + 1} y={gv(vOpen)} width={G.w - 2} height={Math.max(0, gv(b.vTerm) - gv(vOpen))} fill={ui.bad} opacity="0.35" />
        <rect x={G.x + 1} y={gv(b.vTerm)} width={G.w - 2} height={G.b - gv(b.vTerm)} fill={short ? ui.bad : ui.ok} opacity="0.75" />
        <line x1={G.x - 2} x2={G.x + G.w + 2} y1={gv(vOpen)} y2={gv(vOpen)} stroke={ui.ink} strokeDasharray="4 3" strokeWidth="1.6" />
        <line x1={G.x - 12} x2={G.x + G.w + 4} y1={gv(NEED)} y2={gv(NEED)} stroke={ui.blue} strokeWidth="2.2" />
        <Label x={G.x + G.w + 6} y={gv(NEED) + 4} size={11} color={ui.blue} weight={700}>3.6 V</Label>
        <Label x={G.x + G.w / 2} y={G.b + 18} anchor="middle" size={11} color={ui.blue}>an LDO needs 3.6 V</Label>
        <Label x={G.x + G.w / 2} y={gv(b.vTerm) + 18} anchor="middle" size={13} color="#fff" weight={800} stroke="none">{b.vTerm.toFixed(2)}</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
