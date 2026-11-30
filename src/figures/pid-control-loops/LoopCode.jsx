import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis } from './pidParts.jsx';
import { COLORS, pathOf } from './pidFormat.js';
import { simulate, sampleBreakdown, PRESETS, DT, SETPOINT } from './pidModel.js';

// Aha: every 500 ms the sketch does the same few lines of arithmetic, and the learner can check any
// sample by hand: error, P, I, D, add, limit, write the PWM value.

const W = 640;
const H = 330;
const SPAN = 60; // seconds shown
const xs = linear([0, SPAN], [56, 620]);
const yT = linear([20, 55], [170, 24]);
const yU = linear([0, 100], [280, 200]);
const G = PRESETS.good;

const n2 = (v) => v.toFixed(2).replace('-', '−');
const n1 = (v) => v.toFixed(1).replace('-', '−');

export default function LoopCode() {
  const svgRef = useRef(null);
  const sim = useMemo(() => simulate({ ...G, duration: SPAN }), []);
  const [k, setK] = useState(40); // sample index (20 s)
  const last = sim.t.length - 1;
  const b = sampleBreakdown(sim, k, G);
  const setClamped = (v) => setK(Math.round(Math.min(last, Math.max(0, v))));

  const rows = [
    ['float temp = readTemp();', `${n2(b.temp)} °C`],
    ['float error = setpoint - temp;', `50 − ${n2(b.temp)} = ${n2(b.error)}`],
    ['Kp * error', `6 × ${n2(b.error)} = ${n1(b.p)} %`],
    ['iTerm', `${n1(b.i)} % (the sum so far)`],
    ['float dTerm = -Kd * (temp - lastTemp) / dt;', `−10 × (${n2(b.temp)} − ${n2(b.last)}) ÷ 0.5 = ${n1(b.d)} %`],
    ['float out = Kp * error + iTerm + dTerm;', `${n1(b.p)} + ${n1(b.i)} + ${n1(b.d)} = ${n1(b.out)} %`],
    [
      'if (!pinned) iTerm += Ki * error * dt;',
      b.pinned ? 'pinned at a limit: not added' : `+ 0.2 × ${n2(b.error)} × 0.5 = ${n2(b.iAdd)}`,
    ],
    ['out = constrain(out, 0, 100);', `${n1(b.drive)} %`],
    ['analogWrite(HEATER, (int)(out * 255 / 100));', `${b.pwm}`],
  ];

  return (
    <FigureFrame
      title="One pass of the loop, every 500 ms"
      hint="Drag the orange cursor along the curve (or use the arrow keys) and check the sample's arithmetic below."
      caption="Each pass reads the sensor, works out P, I and D, adds them, limits the result to 0–100 % and writes it as PWM. Early on the output asks for more than 100 %, so it is pinned and the clamp leaves I alone."
      illustrative="the same heater block with Kp 6, Ki 0.2, Kd 10 and an ideal sensor, so the numbers are easy to check by hand."
      description={`Sample ${b.k}, millis ${b.millis}. Temperature ${n2(b.temp)} °C, error ${n2(b.error)}, P ${n1(b.p)} %, I ${n1(b.i)} %, D ${n1(b.d)} %, output ${n1(b.drive)} %, PWM value ${b.pwm}.`}
      controls={
        <div style={{ width: '100%' }}>
          <div className="fk-panel" style={{ fontSize: '0.92rem' }}>
            <p className="fk-panel__title">
              Sample {b.k}: millis() ≈ {b.millis.toLocaleString('en-US')} ms
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '0.25rem' }}>
              {rows.map(([code, val]) => (
                <div key={code} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 0.75rem', borderBottom: `1px solid ${ui.grid}`, padding: '0.15rem 0' }}>
                  <code style={{ overflowWrap: 'anywhere' }}>{code}</code>
                  <span className="fk-num" style={{ fontWeight: 700 }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={() => setClamped(k - 1)} disabled={k === 0}>Previous sample</Button>
            <Button onClick={() => setClamped(k + 1)} disabled={k === last} primary>Next sample</Button>
          </div>
        </div>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="The first 60 seconds of the heater loop with a cursor on one sample">
        <Panel id="lc-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50]} title="measured temperature (°C)" />
        <Panel id="lc-bot" xs={xs} ys={yU} ticks={[0, 100]} unit="%" title="drive" />
        <TimeAxis xs={xs} y={280} ticks={[0, 10, 20, 30, 40, 50, 60]} />
        <line x1={xs(0)} x2={xs(SPAN)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <g clipPath="url(#lc-top)">
          <path d={pathOf(sim.t, sim.meas, xs, yT)} fill="none" stroke={COLORS.temp} strokeWidth="2.4" />
          {sim.t.map((t, i) => (i % 2 === 0 ? <circle key={t} cx={xs(t)} cy={yT(sim.meas[i])} r="1.6" fill={ui.ink2} /> : null))}
        </g>
        <g clipPath="url(#lc-bot)">
          <path d={pathOf(sim.t, sim.u, xs, yU)} fill="none" stroke={COLORS.p} strokeWidth="2.2" />
        </g>
        <line x1={xs(b.k * DT)} x2={xs(b.k * DT)} y1={yT(55)} y2={yU(0)} stroke={ui.accent} strokeDasharray="3 3" />
        <circle cx={xs(b.k * DT)} cy={yU(b.drive)} r="5" fill={COLORS.p} stroke="#fff" strokeWidth="1.5" />
        <DragHandle
          svgRef={svgRef}
          x={xs(b.k * DT)}
          y={yT(b.temp)}
          axis="x"
          label="Sample to inspect"
          valueText={`sample ${b.k}, ${b.millis} milliseconds`}
          onDrag={({ x }) => setClamped(xs.invert(x) / DT)}
          onStep={(dir, big) => setClamped(k + dir * (big ? 10 : 1))}
        />
        <Label x={xs(b.k * DT) + (b.k * DT > 45 ? -10 : 10)} y={yT(b.temp) + 22} anchor={b.k * DT > 45 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
          {`t = ${(b.k * DT).toFixed(1)} s`}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
