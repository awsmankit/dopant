import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Axes, Curve, Dim, Txt } from './Plot.jsx';
import { plotLayout, samples } from './plotModel.js';
import { pulseAt, pulseMean, frequencyOf, clamp } from './wavesModel.js';

// Square waves and duty cycle. A 0 to 5 V square wave repeats every 1 ms (1 kHz). The learner drags
// the falling edge to change how long it stays high; the average (mean) line and a DC meter follow.

const HIGH = 5;
const PERIOD = 1e-3;
const pct = (d) => `${Math.round(d * 100)} %`;

function Meter({ x, y, value, fs }) {
  return (
    <g aria-hidden="true">
      <rect x={x} y={y} width="130" height="150" rx="14" fill="#f6c343" stroke={ui.ink} strokeWidth="1.5" />
      <rect x={x + 12} y={y + 14} width="106" height="46" rx="4" fill="#d6dfc8" stroke={ui.ink} />
      <text x={x + 108} y={y + 47} textAnchor="end" fontSize="26" fontWeight="700" fill={ui.ink} className="fk-num">{value.toFixed(2)}</text>
      <text x={x + 20} y={y + 30} fontSize="11" fill={ui.ink}>V DC</text>
      <circle cx={x + 65} cy={y + 100} r="22" fill="#3a3a3a" />
      <line x1={x + 65} y1={y + 100} x2={x + 65} y2={y + 82} stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <text x={x + 65} y={y + 172} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>a meter on DC</text>
      <text x={x + 65} y={y + 188} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>reads the average</text>
    </g>
  );
}

export default function DutyCycle() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [duty, setDuty] = useState(0.25);

  const fs = narrow ? 14 : 13;
  const W = narrow ? 400 : 760;
  const P = plotLayout(narrow ? { x: 40, y: 44, w: 346, h: 170, t: [0, 3 * PERIOD], v: [-0.5, 6.5] } : { x: 46, y: 44, w: 520, h: 220, t: [0, 3 * PERIOD], v: [-0.5, 6.5] });
  const meter = narrow ? { x: 135, y: P.y + P.h + 52 } : { x: 610, y: 60 };
  const H = narrow ? meter.y + 200 : P.y + P.h + 52;

  const mean = pulseMean(HIGH, duty);
  const wave = (t) => pulseAt(t, { high: HIGH, period: PERIOD, duty });
  const pts = samples(wave, 0, 3 * PERIOD, 1800);
  const tTicks = [0, 1e-3, 2e-3, 3e-3];
  const top = P.sy(5.9);

  return (
    <FigureFrame
      title="Duty cycle: how much of each period the wave is high"
      kind="interactive"
      hint="Drag the orange falling edge left or right and watch the average line and the meter."
      caption="A square wave jumps between two levels, here 0 V and 5 V. The duty cycle is the share of each period it spends high. Its average (mean) is the duty cycle times the high voltage: 25 % of 5 V is 1.25 V, which is what a meter set to DC shows."
      description={`A 0 to 5 V square wave with a 1 ms period (1 kHz), drawn over 3 ms. It is high for ${(duty * PERIOD * 1e3).toFixed(2)} ms of each 1 ms, a duty cycle of ${pct(duty)}. Its average is ${pct(duty)} × 5 V = ${mean.toFixed(2)} V, shown as a dashed line and on a DC meter.`}
      controls={
        <>
          <Readout label="High time" value={`${(duty * PERIOD * 1e3).toFixed(2)} ms`} />
          <Readout label="Period (frequency)" value={`1 ms (${frequencyOf(PERIOD) / 1e3} kHz)`} />
          <Readout label="Duty cycle" value={pct(duty)} />
          <Readout label="Average = duty × 5 V" value={`${mean.toFixed(2)} V`} tone="good" />
          <Button onClick={() => setDuty(0.5)}>50 %</Button>
          <Button onClick={() => setDuty(0.25)}>25 %</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Square wave with adjustable duty cycle">
        <Axes P={P} tTicks={tTicks} vTicks={[0, 5]} fmtT={(t) => (t === 0 ? '0' : `${t * 1e3} ms`)} fmtV={(v) => `${v} V`} tLabel="time" vLabel="volts" fs={fs}>
          {[0, 1, 2].map((k) => (
            <rect key={k} x={P.sx(k * PERIOD)} y={P.sy(HIGH)} width={P.sx(duty * PERIOD) - P.sx(0)} height={P.sy(0) - P.sy(HIGH)} fill={ui.accent} opacity="0.12" />
          ))}
          <line x1={P.x} x2={P.x + P.w} y1={P.sy(mean)} y2={P.sy(mean)} stroke={ui.blue} strokeWidth="2" strokeDasharray="7 5" />
          <Curve P={P} points={pts} />
        </Axes>
        <Txt x={P.x + P.w - 6} y={P.sy(mean) - 6} fs={fs} anchor="end" color={ui.blue}>{`average ${mean.toFixed(2)} V`}</Txt>

        <Dim x1={P.sx(0)} x2={P.sx(duty * PERIOD)} y1={top} y2={top} color={ui.accent} tick={4} />
        <Txt x={P.sx(0) + 4} y={top - 7} fs={fs - 1} color={ui.accent}>{`high ${pct(duty)}`}</Txt>
        <Dim x1={P.sx(PERIOD)} x2={P.sx(2 * PERIOD)} y1={top} y2={top} tick={4} />
        <Txt x={P.sx(1.5 * PERIOD)} y={top - 7} fs={fs - 1} anchor="middle">period 1 ms</Txt>

        <DragHandle
          svgRef={svgRef}
          x={P.sx(duty * PERIOD)}
          y={P.sy(HIGH / 2)}
          axis="x"
          label="Falling edge: duty cycle"
          valueText={`${pct(duty)} duty cycle, average ${mean.toFixed(2)} volts`}
          onDrag={(p) => setDuty(Math.round(clamp(P.sx.invert(p.x) / PERIOD, 0.05, 0.95) * 20) / 20)}
          onStep={(dir, big) => setDuty(Math.round(clamp(duty + dir * (big ? 0.25 : 0.05), 0.05, 0.95) * 20) / 20)}
        >
          <circle r="13" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-13" width="10" height="26" rx="3" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

        <Meter x={meter.x} y={meter.y} value={mean} fs={fs} />
      </svg>
    </FigureFrame>
  );
}
