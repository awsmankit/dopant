import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis, GainBar } from './pidParts.jsx';
import { COLORS, pathOf, fmt1, fmtGain } from './pidFormat.js';
import { simulate, stepMetrics, pOnlyError, pVerdict, SETPOINT } from './pidModel.js';

// Aha: with P alone a heater always stops short (it needs a steady drive, and P only drives while
// there is error), and turning Kp up to shrink that gap makes the temperature overshoot and swing.

const W = 640;
const H = 420;
const xs = linear([0, 300], [56, 500]);
const yT = linear([20, 60], [214, 30]);
const yU = linear([0, 100], [350, 262]);

export default function PControl() {
  const svgRef = useRef(null);
  const [kp, setKp] = useState(2);
  const sim = useMemo(() => simulate({ kp }), [kp]);
  const m = stepMetrics(sim);
  const v = pVerdict(m);
  const theory = pOnlyError(kp);
  const final = SETPOINT - m.finalError;
  const tEnd = 290;

  return (
    <FigureFrame
      title="P only: push in proportion to the error"
      hint="Drag the Kp bar up and down and watch the gap at the right end, and the swings."
      caption="P alone stops short: the heater needs a steady 25 % of drive to hold 50 °C, and P only gives drive while there is error. More Kp shrinks the gap, 25 ÷ (1 + Kp), but it also makes the temperature overshoot, and past about 13 it never settles."
      illustrative="a heater block that warms 1 °C per % of drive, with a 40 s time constant and a 5 s sensor delay; room at 25 °C."
      description={`Kp = ${fmtGain(kp)}. ${v.text}. Leftover error ${fmt1(m.finalError)} °C (formula 25 ÷ (1 + Kp) = ${fmt1(theory)} °C), peak ${fmt1(m.peak)} °C.`}
      controls={
        <>
          <Readout label="Kp" value={`${fmtGain(kp)} % per °C`} />
          <Readout label="Left-over error" value={v.swinging ? 'still swinging' : `${fmt1(m.finalError)} °C`} />
          <Readout label="25 ÷ (1 + Kp)" value={`${fmt1(theory)} °C`} />
          <Readout label="Verdict" value={v.text} tone={v.tone} />
          <Button onClick={() => setKp(2)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Heater temperature and drive over 300 seconds with proportional control">
        <Panel id="pc-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50, 60]} title="measured temperature (°C)" />
        <Panel id="pc-bot" xs={xs} ys={yU} ticks={[0, 50, 100]} unit="%" title="heater drive" />
        <TimeAxis xs={xs} y={350} ticks={[0, 60, 120, 180, 240, 300]} />

        <line x1={xs(0)} x2={xs(300)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <Label x={xs(300) - 4} y={yT(SETPOINT) - 7} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint 50 °C</Label>
        <Label x={xs(296)} y={yT(25) - 6} anchor="end" size={11.5}>room 25 °C</Label>

        <g clipPath="url(#pc-top)">
          <path d={pathOf(sim.t, sim.meas, xs, yT, 2)} fill="none" stroke={COLORS.temp} strokeWidth="2.6" />
        </g>
        <g clipPath="url(#pc-bot)">
          <path d={pathOf(sim.t, sim.u, xs, yU, 2)} fill="none" stroke={COLORS.p} strokeWidth="2.2" />
        </g>

        {!v.swinging && m.finalError > 0.6 && (
          <g>
            <line x1={xs(tEnd)} x2={xs(tEnd)} y1={yT(SETPOINT) + 3} y2={yT(final) - 3} stroke={ui.bad} strokeWidth="2" />
            <line x1={xs(tEnd) - 5} x2={xs(tEnd) + 5} y1={yT(SETPOINT) + 3} y2={yT(SETPOINT) + 3} stroke={ui.bad} strokeWidth="2" />
            <line x1={xs(tEnd) - 5} x2={xs(tEnd) + 5} y1={yT(final) - 3} y2={yT(final) - 3} stroke={ui.bad} strokeWidth="2" />
            <Label x={xs(tEnd) - 8} y={(yT(SETPOINT) + yT(final)) / 2 + 4 + (m.finalError < 2 ? 14 : 0)} anchor="end" size={12.5} color={ui.bad} weight={700}>
              {`error left: ${fmt1(m.finalError)} °C`}
            </Label>
          </g>
        )}
        {v.swinging && (
          <Label x={xs(150)} y={yT(31)} anchor="middle" size={12.5} color={ui.bad} weight={700}>still swinging after 5 minutes</Label>
        )}

        <GainBar
          svgRef={svgRef}
          x={572}
          y0={350}
          y1={70}
          max={20}
          step={0.5}
          value={kp}
          onChange={setKp}
          name="Kp"
          color={COLORS.p}
          fmt={fmtGain}
          unit="% per °C"
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
