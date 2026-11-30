import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { simulateAttitude, alphaFromKnob, knobFromAlpha, ATTITUDE_DEFAULTS } from './droneModel.js';

// Aha: the gyro alone drifts off, the accelerometer alone is jumpy, and a blend with α near 0.98 follows
// the true tilt closely. Drag α to 0 or to 0.999 and watch the blend turn into one sensor or the other.

const W = 640;
const H = 420;
const M = { l: 50, r: 104, t: 46, b: 52 };
const xs = linear([0, ATTITUDE_DEFAULTS.seconds], [M.l, W - M.r]);
const ys = linear([-12, 36], [H - M.b, M.t]);
const KX = W - 46;
const knob = linear([0, 1], [H - M.b - 6, M.t + 6]);
const ACCEL = '#b38600';
const GYRO = ui.blue;
const BLEND = ui.accent;
const TICKS = [0, 0.9, 0.98, 0.99, 0.999];

const path = (rows, key) => rows.map((r, i) => `${i ? 'L' : 'M'}${xs(r.t).toFixed(1)},${ys(Math.max(-12, Math.min(36, r[key]))).toFixed(1)}`).join(' ');

export default function AttitudeFilter() {
  const svgRef = useRef(null);
  const [alpha, setAlpha] = useState(0.98);
  const sim = useMemo(() => simulateAttitude(alpha), [alpha]);
  const last = sim.rows.at(-1);
  const step = (dir) => {
    const i = TICKS.findIndex((t) => t >= alpha - 1e-9);
    const cur = i === -1 ? TICKS.length - 1 : i;
    const at = TICKS[cur] === alpha ? cur + dir : dir > 0 ? cur : cur - 1;
    setAlpha(TICKS[Math.max(0, Math.min(TICKS.length - 1, at))]);
  };

  const legend = [
    ['true tilt', ui.ink, '5 4', 2],
    ['gyro only', GYRO, null, 2.2],
    ['accelerometer only', ACCEL, null, 1.1],
    ['blend', BLEND, null, 3],
  ];

  return (
    <FigureFrame
      title="Blending the gyro and the accelerometer"
      kind="interactive"
      hint="Drag the orange dot on the α scale at the right. Try 0, 0.98 and 0.999."
      caption="Gyro only drifts further every second; accelerometer only jumps about with vibration. The blend follows the gyro for quick moves and leans on gravity over the long run."
      illustrative="Invented sensor data at 100 Hz: the gyro reads 2 °/s too high (Colton's worst-case drift) and the accelerometer angle has up to ±6° of noise."
      description={`α = ${alpha}. Time constant ${sim.tau.toFixed(2)} s. After 6 s the gyro-only angle has drifted to ${last.gyroOnly.toFixed(1)}° while the drone is level; the blend's average error is ${sim.rmsError.toFixed(1)}°.`}
      controls={
        <>
          <Readout label="α" value={alpha.toFixed(3)} />
          <Readout label="Time constant τ" value={alpha === 0 ? '0 s' : `${sim.tau.toFixed(2)} s`} />
          <Readout label="Blend error (average)" value={`${sim.rmsError.toFixed(1)}°`} tone={sim.rmsError < 2 ? 'good' : 'bad'} />
          <Button onClick={() => setAlpha(0.98)}>α = 0.98</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Tilt angle against time from the gyro, the accelerometer and the blend">
        {[-10, 0, 10, 20, 30].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} strokeWidth={v === 0 ? 1.6 : 1} />
            <Label x={M.l - 6} y={ys(v) + 4} anchor="end" size={11}>{v}°</Label>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((t) => (
          <Label key={t} x={xs(t)} y={H - M.b + 16} anchor="middle" size={11}>{t} s</Label>
        ))}
        <Label x={(M.l + W - M.r) / 2} y={H - 12} anchor="middle" size={11.5}>time</Label>
        <Label x={M.l} y={M.t - 24} size={11.5}>tilt angle</Label>

        <path d={path(sim.rows, 'accel')} fill="none" stroke={ACCEL} strokeWidth="1.1" opacity="0.8" />
        <path d={path(sim.rows, 'gyroOnly')} fill="none" stroke={GYRO} strokeWidth="2.2" />
        <path d={path(sim.rows, 'truth')} fill="none" stroke={ui.ink} strokeWidth="2" strokeDasharray="5 4" />
        <path d={path(sim.rows, 'blended')} fill="none" stroke={BLEND} strokeWidth="3" />
        <Label x={xs(6) - 4} y={ys(last.gyroOnly) - 8} anchor="end" size={11.5} color={GYRO} weight={700}>gyro only: {last.gyroOnly.toFixed(0)}° off</Label>

        <g transform={`translate(${M.l + 8} ${M.t - 8})`}>
          {legend.map(([name, c, dash, w], i) => (
            <g key={name} transform={`translate(${(i % 2) * 190 + 120} ${Math.floor(i / 2) * 15 - 22})`}>
              <line x1="0" x2="22" y1="-4" y2="-4" stroke={c} strokeWidth={w} strokeDasharray={dash ?? undefined} />
              <Label x={28} y={0} size={11}>{name}</Label>
            </g>
          ))}
        </g>

        {/* the α scale */}
        <line x1={KX} x2={KX} y1={knob(0)} y2={knob(1)} stroke={ui.grid} strokeWidth="8" strokeLinecap="round" />
        {TICKS.map((t) => (
          <g key={t}>
            <line x1={KX - 9} x2={KX - 3} y1={knob(knobFromAlpha(t))} y2={knob(knobFromAlpha(t))} stroke={ui.ink2} />
            <Label x={KX - 12} y={knob(knobFromAlpha(t)) + 4} anchor="end" size={10.5}>{t}</Label>
          </g>
        ))}
        <Label x={KX} y={knob(1) - 14} anchor="middle" size={12.5} color={ui.ink} weight={700}>α</Label>
        <Label x={KX + 2} y={knob(1) + 22} anchor="middle" size={10}>gyro</Label>
        <Label x={KX + 2} y={knob(0) - 14} anchor="middle" size={10}>accel</Label>
        <DragHandle
          svgRef={svgRef}
          x={KX}
          y={knob(knobFromAlpha(alpha))}
          axis="y"
          label="Filter weight alpha"
          valueText={`alpha ${alpha}`}
          onDrag={({ y }) => setAlpha(alphaFromKnob(knob.invert(y)))}
          onStep={step}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
