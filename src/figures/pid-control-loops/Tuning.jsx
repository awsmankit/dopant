import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis, GainBar } from './pidParts.jsx';
import { COLORS, pathOf, bandOf, fmt1, fmtGain, fmtSettle } from './pidFormat.js';
import { simulate, stepMetrics, tuningAdvice, SETPOINT } from './pidModel.js';

// Aha: tuning by hand is a short recipe, one gain at a time: P until it overshoots a little, D until
// the overshoot calms, I until the left-over error goes away quickly, then stop.

const W = 640;
const H = 440;
const xs = linear([0, 300], [56, 440]);
const yT = linear([20, 60], [200, 30]);
const yU = linear([-50, 150], [370, 236]);
const START = { kp: 2, ki: 0, kd: 0 };

export default function Tuning() {
  const svgRef = useRef(null);
  const [g, setG] = useState(START);
  const sim = useMemo(() => simulate(g), [g]);
  const m = stepMetrics(sim);
  const advice = tuningAdvice(g, m);
  const zeros = sim.t.map(() => 0);
  const ip = sim.i.map((v, k) => v + sim.p[k]);
  const ipd = ip.map((v, k) => v + sim.d[k]);
  const set = (key) => (v) => setG((old) => ({ ...old, [key]: v }));

  return (
    <FigureFrame
      title="Tune it by hand: P and D first, I last"
      hint="Start from the left bar: raise Kp, then Kd, then Ki, following the step shown under the drawing."
      caption="The recipe: I and D at zero, raise Kp until the curve overshoots a little; raise Kd until the overshoot calms; raise Ki until the left-over error goes away quickly. Then stop. The bands below show how much each term contributes to the drive."
      illustrative="the same heater block; the shaded band around the setpoint is ±2 % of the 25 °C step (±0.5 °C)."
      description={`Kp ${fmtGain(g.kp)}, Ki ${fmtGain(g.ki)}, Kd ${fmtGain(g.kd)}. Overshoot ${fmt1(m.overshoot)} %, settling ${fmtSettle(m)}, left-over error ${fmt1(m.finalError)} °C. ${advice.text}`}
      controls={
        <>
          <Readout label="Next" value={advice.text} tone={advice.tone} />
          <Readout label="Overshoot" value={`${fmt1(m.overshoot)} %`} tone={m.overshoot > 10 ? 'bad' : undefined} />
          <Readout label="Settles (±2 %)" value={fmtSettle(m)} />
          <Readout label="Left-over error" value={`${fmt1(m.finalError)} °C`} />
          <Button onClick={() => setG(START)}>Start again</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Step response with three draggable gains and the P, I and D contributions">
        <Panel id="tu-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50, 60]} title="measured temperature (°C)" />
        <Panel id="tu-bot" xs={xs} ys={yU} ticks={[0, 100]} unit="%" />
        <TimeAxis xs={xs} y={370} ticks={[0, 100, 200, 300]} />

        <rect x={xs(0)} y={yT(SETPOINT + 0.5)} width={xs(300) - xs(0)} height={yT(SETPOINT - 0.5) - yT(SETPOINT + 0.5)} fill={ui.ok} opacity="0.18" />
        <line x1={xs(0)} x2={xs(300)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="1.6" strokeDasharray="7 5" />
        <Label x={xs(300) - 4} y={yT(SETPOINT) - 8} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint</Label>
        <g clipPath="url(#tu-top)">
          <path d={pathOf(sim.t, sim.meas, xs, yT, 2)} fill="none" stroke={COLORS.temp} strokeWidth="2.6" />
        </g>
        {m.settled && (
          <g>
            <line x1={xs(m.settle)} x2={xs(m.settle)} y1={yT(SETPOINT) + 4} y2={yT(20)} stroke={ui.ok} strokeDasharray="3 3" />
            <Label x={xs(m.settle) + 5} y={yT(24)} size={11.5} color={ui.ok} weight={700}>{`settled ${Math.round(m.settle)} s`}</Label>
          </g>
        )}

        <g clipPath="url(#tu-bot)">
          <path d={bandOf(sim.t, zeros, sim.i, xs, yU, 2)} fill={COLORS.i} opacity="0.5" />
          <path d={bandOf(sim.t, sim.i, ip, xs, yU, 2)} fill={COLORS.p} opacity="0.5" />
          <path d={bandOf(sim.t, ip, ipd, xs, yU, 2)} fill={COLORS.d} opacity="0.5" />
          <path d={pathOf(sim.t, sim.u, xs, yU, 2)} fill="none" stroke={COLORS.drive} strokeWidth="1.8" />
        </g>
        <Label x={xs(300) - 148} y={yU(150) + 15} size={12} color={COLORS.p} weight={700}>P</Label>
        <Label x={xs(300) - 132} y={yU(150) + 15} size={12} color={COLORS.i} weight={700}>I</Label>
        <Label x={xs(300) - 118} y={yU(150) + 15} size={12} color={COLORS.d} weight={700}>D</Label>
        <Label x={xs(300) - 102} y={yU(150) + 15} size={12} color={ui.ink} weight={700}>= drive (line)</Label>

        <GainBar svgRef={svgRef} x={485} y0={370} y1={70} max={20} step={0.5} value={g.kp} onChange={set('kp')} name="Kp" color={COLORS.p} fmt={fmtGain} />
        <GainBar svgRef={svgRef} x={545} y0={370} y1={70} max={50} step={1} value={g.kd} onChange={set('kd')} name="Kd" color={COLORS.d} fmt={fmtGain} />
        <GainBar svgRef={svgRef} x={605} y0={370} y1={70} max={1} step={0.02} value={g.ki} onChange={set('ki')} name="Ki" color={COLORS.i} fmt={fmtGain} />
        {[485, 545, 605].map((x, i) => (
          <Label key={x} x={x} y={20} anchor="middle" size={11} color={advice.step === i + 1 ? ui.accent : ui.ink2} weight={advice.step === i + 1 ? 700 : 400}>
            {`step ${i + 1}`}
          </Label>
        ))}
      </SchematicSvg>
    </FigureFrame>
  );
}
