import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Toggle, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis, GainBar } from './pidParts.jsx';
import { COLORS, pathOf, fmt1, fmtGain } from './pidFormat.js';
import { simulate, stepMetrics, driveJitter, SETPOINT, ADC_STEP_C } from './pidModel.js';

// Aha: some D brakes the approach and removes the overshoot; but D reacts to every 0.49 °C step of
// the ADC, so the heater drive turns into noise. Filtering the measurement keeps the braking and
// drops most of the shaking; too much D makes it swing again.

const W = 640;
const H = 430;
const KP = 8;
const KI = 0.3;
const TF = 1;
const NOISE = 0.5; // counts of random noise, ±
const xs = linear([0, 300], [56, 500]);
const yT = linear([20, 60], [200, 30]);
const yU = linear([0, 100], [360, 240]);

export default function Derivative() {
  const svgRef = useRef(null);
  const [kd, setKd] = useState(0);
  const [filter, setFilter] = useState(false);
  const sim = useMemo(() => simulate({ kp: KP, ki: KI, kd, sensor: 'adc', noise: NOISE, filterTf: filter ? TF : 0 }), [kd, filter]);
  const m = stepMetrics(sim);
  const jitter = driveJitter(sim, 100);
  const shaky = jitter > 5;

  return (
    <FigureFrame
      title="D: brake before you arrive, but not on noise"
      hint="Drag the Kd bar up from zero and watch the overshoot, then the drive. Then switch the filter on."
      caption="D pushes against how fast the measurement is rising, so it brakes early and the overshoot goes. But every 0.49 °C step of the ADC looks like a sudden change, so a big Kd turns the drive into noise. A low-pass filter on the measurement keeps the braking and calms the drive."
      illustrative={`the same heater block with Kp 8 and Ki 0.3, read by a TMP36 through the Uno's 10-bit ADC (${ADC_STEP_C.toFixed(2)} °C per count) with up to ±½ count of random noise assumed; filter time constant ${TF} s.`}
      description={`Kd ${fmtGain(kd)}, filter ${filter ? 'on' : 'off'}. Overshoot ${fmt1(m.overshoot)} %, the drive jumps ${fmt1(jitter)} % per sample on average after 100 s.`}
      controls={
        <>
          <Toggle label="Filter the measurement for D" checked={filter} onChange={setFilter} />
          <Readout label="Kd" value={`${fmtGain(kd)} %·s per °C`} />
          <Readout label="Overshoot" value={`${fmt1(m.overshoot)} %`} tone={m.overshoot > 5 ? 'bad' : 'good'} />
          <Readout label="Drive jumps per sample" value={`${fmt1(jitter)} %`} tone={shaky ? 'bad' : 'good'} />
          <Button onClick={() => { setKd(0); setFilter(false); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Measured temperature and heater drive with derivative action and sensor noise">
        <Panel id="dn-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50, 60]} title="measured temperature (°C)" />
        <Panel id="dn-bot" xs={xs} ys={yU} ticks={[0, 50, 100]} unit="%" title="heater drive" />
        <TimeAxis xs={xs} y={360} ticks={[0, 60, 120, 180, 240, 300]} />

        <line x1={xs(0)} x2={xs(300)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <Label x={xs(300) - 4} y={yT(SETPOINT) - 7} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint 50 °C</Label>
        <g clipPath="url(#dn-top)">
          <path d={pathOf(sim.t, sim.meas, xs, yT)} fill="none" stroke={COLORS.temp} strokeWidth="1.8" />
        </g>
        {m.overshoot > 1 && (
          <Label x={xs(120)} y={yT(56)} size={12} color={ui.bad} weight={700}>{`overshoot ${fmt1(m.overshoot)} %`}</Label>
        )}
        <g clipPath="url(#dn-bot)">
          <path d={pathOf(sim.t, sim.u, xs, yU)} fill="none" stroke={COLORS.d} strokeWidth="1.4" />
        </g>
        {shaky && (
          <Label x={xs(200)} y={yU(88)} anchor="middle" size={12} color={COLORS.d} weight={700}>noise shakes the heater</Label>
        )}

        {/* the sensor and its filter, drawn as a small block that can be clicked */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={filter}
          aria-label={filter ? 'Filter on. Press to switch it off' : 'Filter off. Press to switch it on'}
          onClick={() => setFilter((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFilter((f) => !f);
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x={xs(150) - 62} y={yT(31) - 16} width={124} height={26} rx="13" fill={filter ? ui.ok : ui.paper} stroke={filter ? ui.ok : ui.ink2} />
          <text x={xs(150)} y={yT(31) + 2} textAnchor="middle" fontSize="13" fill={filter ? '#fff' : ui.ink} fontWeight="700">
            {filter ? 'filter: on' : 'filter: off'}
          </text>
        </g>

        <GainBar svgRef={svgRef} x={572} y0={360} y1={70} max={50} step={1} value={kd} onChange={setKd} name="Kd" color={COLORS.d} fmt={fmtGain} unit="%·s per °C" />
      </SchematicSvg>
    </FigureFrame>
  );
}
