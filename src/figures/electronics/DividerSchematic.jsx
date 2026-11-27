import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { Wire, Resistor, Battery, Ground, Dot, CurrentArrow, ValueKnob, Label, SchematicSvg } from './schematic.jsx';
import { DIVIDER_DEFAULT, solveDivider } from './resistorNetworks.js';
import { ohms, amps, volts, watts } from './format.js';

// Aha: the output depends only on the RATIO of R1 to R2. Scale both and Vout does not move; only
// the current (the power the divider wastes) changes. The voltage ruler on the right makes the
// split visible: the supply is shared between the resistors in proportion to their values.
const W = 640;
const H = 392;
const R_MIN = 100;
const R_MAX = 1e6;
const X_BAT = 90;
const X_R = 270;
const Y_TOP = 64;
const Y_MID = 194;
const Y_BOT = 324;
const X_OUT = 384;
const X_RULER = 470;

export default function DividerSchematic() {
  const svgRef = useRef(null);
  const [r1, setR1] = useState(DIVIDER_DEFAULT.r1);
  const [r2, setR2] = useState(DIVIDER_DEFAULT.r2);
  const vin = DIVIDER_DEFAULT.vin;
  const d = solveDivider({ vin, r1, r2 });
  const vy = linear([0, vin], [Y_BOT, Y_TOP]);
  const ySplit = vy(d.vout);
  const canScale = (k) => r1 * k >= R_MIN && r1 * k <= R_MAX && r2 * k >= R_MIN && r2 * k <= R_MAX;
  const scale = (k) => {
    if (!canScale(k)) return;
    setR1(Number((r1 * k).toPrecision(6)));
    setR2(Number((r2 * k).toPrecision(6)));
  };

  return (
    <FigureFrame
      title="A voltage divider: the output is the junction"
      kind="interactive"
      hint="Drag the orange knobs beside R1 and R2. Then press 'Both ×10': does Vout move?"
      caption="The supply's 12 V is shared between R1 and R2 in proportion to their values, and Vout is the voltage at the junction between them. Only the ratio sets Vout; the size of the resistors only sets how much current the divider wastes."
      description={`Schematic: a 12 V battery, R1 = ${ohms(r1)} from the 12 V node to the junction, R2 = ${ohms(r2)} from the junction to ground. Current ${amps(d.current)} flows through both. ${volts(d.v1)} is across R1 and ${volts(d.v2)} across R2, so Vout = ${volts(d.vout)}. The divider dissipates ${watts(d.pTotal)}.`}
      controls={
        <>
          <Readout label="Vout" value={volts(d.vout)} />
          <Readout label="Current I" value={amps(d.current)} />
          <Readout label="Power wasted" value={watts(d.pTotal)} tone={d.pTotal > 0.25 ? 'bad' : undefined} />
          <Button onClick={() => scale(10)} disabled={!canScale(10)}>Both ×10</Button>
          <Button onClick={() => scale(0.1)} disabled={!canScale(0.1)}>Both ÷10</Button>
          <Button onClick={() => { setR1(DIVIDER_DEFAULT.r1); setR2(DIVIDER_DEFAULT.r2); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Voltage divider schematic with draggable resistor values">
        {/* loop wiring: current leaves the battery's + terminal, goes down through R1 and R2 */}
        <Wire pts={[[X_BAT, 190], [X_BAT, Y_TOP], [X_R, Y_TOP], [X_R, Y_TOP + 4]]} amps={d.current} />
        <Wire pts={[[X_R, Y_BOT], [X_BAT, Y_BOT], [X_BAT, 210]]} amps={d.current} />
        <Wire pts={[[X_R, Y_MID], [X_OUT - 6, Y_MID]]} />
        <Resistor x1={X_R} y1={Y_TOP} x2={X_R} y2={Y_MID} body={58} />
        <Resistor x1={X_R} y1={Y_MID} x2={X_R} y2={Y_BOT} body={58} />
        <Battery x={X_BAT} y={200} />
        <Label x={X_BAT - 26} y={204} anchor="end" size={15} color={ui.ink} weight={700}>12 V</Label>
        <Ground x={180} y={Y_BOT} />
        <Dot x={X_R} y={Y_MID} />
        <circle cx={X_OUT} cy={Y_MID} r="6" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />

        {/* node voltages */}
        <Label x={X_R + 10} y={Y_TOP - 10} size={13}>node at 12 V</Label>
        <Label x={X_R + 10} y={Y_BOT + 22} size={13}>0 V (ground)</Label>
        <Label x={X_OUT} y={Y_MID - 16} anchor="middle" size={15} color={ui.accent} weight={700}>Vout</Label>
        <Label x={X_OUT} y={Y_MID + 28} anchor="middle" size={15} color={ui.accent} weight={700}>{volts(d.vout)}</Label>

        {/* current arrow */}
        <CurrentArrow x1={140} y1={Y_TOP - 16} x2={204} y2={Y_TOP - 16} />
        <Label x={172} y={Y_TOP - 26} anchor="middle" size={13} color={ui.accent} weight={700}>I = {amps(d.current)}</Label>

        {/* resistor labels */}
        <Label x={X_R + 18} y={124} size={15} color={ui.ink} weight={700}>R1</Label>
        <Label x={X_R + 18} y={142} size={14} color={ui.ink}>{ohms(r1)}</Label>
        <Label x={X_R + 18} y={254} size={15} color={ui.ink} weight={700}>R2</Label>
        <Label x={X_R + 18} y={272} size={14} color={ui.ink}>{ohms(r2)}</Label>

        <ValueKnob
          svgRef={svgRef}
          x={X_R - 40}
          y={(Y_TOP + Y_MID) / 2}
          length={100}
          value={r1}
          min={R_MIN}
          max={R_MAX}
          onChange={setR1}
          label="R1 resistance"
          valueText={`R1 ${ohms(r1)}, Vout ${volts(d.vout)}`}
        />
        <ValueKnob
          svgRef={svgRef}
          x={X_R - 40}
          y={(Y_MID + Y_BOT) / 2}
          length={100}
          value={r2}
          min={R_MIN}
          max={R_MAX}
          onChange={setR2}
          label="R2 resistance"
          valueText={`R2 ${ohms(r2)}, Vout ${volts(d.vout)}`}
        />

        {/* voltage ruler: how the 12 V is shared */}
        <polyline points={`${X_OUT + 8},${Y_MID} ${X_RULER - 46},${Y_MID} ${X_RULER - 13},${ySplit}`} fill="none" stroke={ui.accent} strokeDasharray="4 4" strokeWidth="1.5" />
        <Label x={X_RULER} y={Y_TOP - 32} anchor="middle" size={12} weight={700}>How the 12 V is shared</Label>
        <rect x={X_RULER - 9} y={Y_TOP} width="18" height={ySplit - Y_TOP} fill={ui.ink2} opacity="0.28" rx="3" />
        <rect x={X_RULER - 9} y={ySplit} width="18" height={Y_BOT - ySplit} fill={ui.accent} opacity="0.75" rx="3" />
        <line x1={X_RULER - 13} y1={ySplit} x2={X_RULER + 13} y2={ySplit} stroke={ui.ink} strokeWidth="2" />
        <Label x={X_RULER} y={Y_TOP - 10} anchor="middle" size={12}>12 V</Label>
        <Label x={X_RULER} y={Y_BOT + 18} anchor="middle" size={12}>0 V</Label>
        <Label x={X_RULER + 18} y={Math.max(Y_TOP + 14, (Y_TOP + ySplit) / 2 + 4)} size={13} color={ui.ink}>
          {volts(d.v1)} across R1
        </Label>
        <Label x={X_RULER + 18} y={Math.min(Y_BOT - 4, (ySplit + Y_BOT) / 2 + 4)} size={13} color={ui.accent} weight={700}>
          {volts(d.v2)} across R2
        </Label>

        {/* the formula with live numbers */}
        <Label x={W / 2} y={H - 14} anchor="middle" size={14} color={ui.ink}>
          Vout = 12 V × R2 / (R1 + R2) = 12 V × {ohms(r2)} / {ohms(d.rTotal)} = {volts(d.vout)}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
