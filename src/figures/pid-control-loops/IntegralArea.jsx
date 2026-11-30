import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis, GainBar } from './pidParts.jsx';
import { COLORS, pathOf, bandOf, fmt1, fmtGain, fmtSettle } from './pidFormat.js';
import { simulate, stepMetrics, SETPOINT } from './pidModel.js';

// Aha: the I term is the shaded area under the error, growing for as long as any error remains. It
// only stops changing when the error is zero, and by then it alone holds the 25 % the heater needs,
// which is exactly what P could not do.

const W = 640;
const H = 430;
const KP = 6;
const xs = linear([0, 300], [56, 500]);
const yT = linear([20, 60], [200, 30]);
const yU = linear([-25, 150], [360, 232]);

export default function IntegralArea() {
  const svgRef = useRef(null);
  const [ki, setKi] = useState(0.1);
  const sim = useMemo(() => simulate({ kp: KP, ki }), [ki]);
  const pOnly = useMemo(() => simulate({ kp: KP }), []);
  const m = stepMetrics(sim);
  const pi = sim.p.map((p, k) => p + sim.i[k]);
  const zeros = sim.t.map(() => 0);
  const sp = sim.t.map(() => SETPOINT);
  const iEnd = sim.i.at(-1);

  return (
    <FigureFrame
      title="I: add up the error, and the gap closes"
      hint="Drag the Ki bar. The shaded area is the error the I term has added up."
      caption="The I term grows while any error is left (the shaded area), so it only settles once the error is zero. At the end the I term alone supplies the 25 % the heater needs, and P has nothing left to do. Too much Ki overshoots."
      illustrative="the same heater block, Kp fixed at 6 and no D; the I term is not added while the drive is pinned at 100 % (see windup)."
      description={`Kp 6, Ki ${fmtGain(ki)}. Left-over error ${fmt1(m.finalError)} °C (P only: ${fmt1(stepMetrics(pOnly).finalError)} °C). I term at 300 s: ${fmt1(iEnd)} %. Overshoot ${fmt1(m.overshoot)} %.`}
      controls={
        <>
          <Readout label="Ki" value={`${fmtGain(ki)} % per °C·s`} />
          <Readout label="Left-over error" value={`${fmt1(m.finalError)} °C`} tone={Math.abs(m.finalError) < 0.3 ? 'good' : 'bad'} />
          <Readout label="I term at 300 s" value={`${fmt1(iEnd)} %`} />
          <Readout label="Overshoot" value={`${fmt1(m.overshoot)} %`} tone={m.overshoot > 10 ? 'bad' : undefined} />
          <Readout label="Settles (±2 %)" value={fmtSettle(m)} />
          <Button onClick={() => setKi(0.1)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Temperature with the error area shaded, and the P and I terms stacked over time">
        <Panel id="ia-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50, 60]} title="measured temperature (°C)" />
        <Panel id="ia-bot" xs={xs} ys={yU} ticks={[0, 100]} unit="%" title="drive = P + I" />
        <TimeAxis xs={xs} y={360} ticks={[0, 60, 120, 180, 240, 300]} />

        <g clipPath="url(#ia-top)">
          <path d={bandOf(sim.t, sim.meas, sp, xs, yT, 2)} fill={ui.blue} opacity="0.16" />
          <path d={pathOf(pOnly.t, pOnly.meas, xs, yT, 2)} fill="none" stroke={ui.ink2} strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 4" />
          <path d={pathOf(sim.t, sim.meas, xs, yT, 2)} fill="none" stroke={COLORS.temp} strokeWidth="2.6" />
        </g>
        <line x1={xs(0)} x2={xs(300)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <Label x={xs(300) - 4} y={yT(SETPOINT) - 7} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint 50 °C</Label>
        <Label x={xs(296)} y={yT(pOnly.meas.at(-1)) + 16} anchor="end" size={11} color={ui.ink2}>P only</Label>
        <Label x={xs(40)} y={yT(44)} size={12} color={ui.blue} weight={700}>error added up</Label>

        <g clipPath="url(#ia-bot)">
          <path d={bandOf(sim.t, zeros, sim.i, xs, yU, 2)} fill={COLORS.i} opacity="0.45" />
          <path d={bandOf(sim.t, sim.i, pi, xs, yU, 2)} fill={COLORS.p} opacity="0.45" />
          <path d={pathOf(sim.t, sim.u, xs, yU, 2)} fill="none" stroke={COLORS.drive} strokeWidth="2" />
        </g>
        <line x1={xs(0)} x2={xs(300)} y1={yU(100)} y2={yU(100)} stroke={ui.bad} strokeDasharray="4 4" />
        <Label x={xs(300) - 4} y={yU(100) - 5} anchor="end" size={11} color={ui.bad}>full power</Label>
        <Label x={xs(300) - 4} y={yU(Math.max(iEnd, 8)) - 6} anchor="end" size={12} color={COLORS.i} weight={700}>{`I = ${fmt1(iEnd)} %`}</Label>
        <Label x={xs(64)} y={yU(118)} size={12} color={COLORS.p} weight={700}>P</Label>

        <GainBar svgRef={svgRef} x={572} y0={360} y1={70} max={0.8} step={0.02} value={ki} onChange={setKi} name="Ki" color={COLORS.i} fmt={fmtGain} unit="% per °C·s" />
      </SchematicSvg>
    </FigureFrame>
  );
}
