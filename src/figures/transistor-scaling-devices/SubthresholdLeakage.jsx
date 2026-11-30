import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear, log10 } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { drainCurrent, idealSwing, offCurrent } from './scalingModel.js';

// Drain current against gate voltage on a log scale. Below the threshold the current falls tenfold for
// every swing S of gate voltage, and S cannot beat ln(10)·kT/q. The learner drags the threshold point
// left and watches the off-current (gate at 0 V) climb a decade per S, against the starting curve.

const VT0 = 0.4; // V, illustrative starting threshold voltage
const VDD = 0.7; // V, IRDS 2022 Table ES3 Vdd for 2022
const VT_MIN = 0.1;
const VT_MAX = 0.5;
const SWINGS = { cool: { k: 300, label: '27 °C' }, hot: { k: 358, label: '85 °C' } };

const times = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(0) : v.toFixed(1));

export default function SubthresholdLeakage() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [vt, setVt] = useState(0.3);
  const [temp, setTemp] = useState('cool');
  const S = idealSwing(SWINGS[temp].k);

  const W = narrow ? 420 : 680;
  const H = narrow ? 380 : 360;
  const fs = narrow ? 13 : 12.5;
  const P = { l: 60, r: W - 20, t: 30, b: H - 50 };
  const x = linear([0, 0.9], [P.l, P.r]);
  const y = log10([1e-8, 1000], [P.b, P.t]);
  const clampY = (v) => y(Math.min(1000, Math.max(1e-8, v)));

  const curve = (t) => {
    const pts = [];
    for (let v = 0; v <= 0.9001; v += 0.01) pts.push(`${x(v).toFixed(1)},${clampY(drainCurrent(v, t, S)).toFixed(1)}`);
    return pts.join(' ');
  };
  const off = offCurrent(vt, S);
  const off0 = offCurrent(VT0, S);
  const ratio = off / off0;
  const onOff = drainCurrent(VDD, vt, S) / off;
  const setClamped = (v) => setVt(Math.round(Math.min(VT_MAX, Math.max(VT_MIN, v)) * 100) / 100);

  return (
    <FigureFrame
      title="Lower the threshold, and the off-current climbs"
      kind="interactive"
      hint="Drag the orange threshold point to the left, then switch to 85 °C."
      caption={`Below the threshold, current falls tenfold for every ${(S * 1000).toFixed(1)} mV of gate voltage, and no ordinary transistor can do better than this. So each step down in threshold voltage multiplies the leakage of every transistor, which is why threshold and supply voltages stopped falling.`}
      illustrative={`ideal swing (ln 10 × kT/q); real transistors are a little worse. The 0.4 V starting threshold is invented; 0.7 V is the IRDS 2022 Vdd. The curve above threshold is a smooth textbook shape in relative units.`}
      description={`Threshold voltage ${vt.toFixed(2)} V at ${SWINGS[temp].label}, swing ${(S * 1000).toFixed(1)} mV per tenfold change. The off-current at 0 V gate is ${times(ratio)} times the off-current of a 0.4 V threshold device. At a 0.7 V supply the on-current is about ${onOff.toExponential(0)} times the off-current.`}
      controls={
        <>
          <Readout label="Threshold voltage" value={`${vt.toFixed(2)} V`} />
          <Readout label="Swing" value={`${(S * 1000).toFixed(1)} mV per ×10`} />
          <Readout label="Leakage vs 0.4 V" value={`×${times(ratio)}`} tone={ratio > 1.5 ? 'bad' : 'good'} />
          <Segmented
            label="Chip temperature"
            value={temp}
            onChange={setTemp}
            options={[
              { value: 'cool', label: '27 °C' },
              { value: 'hot', label: '85 °C' },
            ]}
          />
          <Button onClick={() => { setVt(0.3); setTemp('cool'); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Drain current against gate voltage, log scale">
        {[1e-8, 1e-6, 1e-4, 1e-2, 1, 100].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={P.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>
              10<tspan dy="-5" fontSize={fs - 3}>{Math.round(Math.log10(v))}</tspan>
            </text>
          </g>
        ))}
        {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
          <text key={v} x={x(v)} y={P.b + 18} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{v.toFixed(1)}</text>
        ))}
        <text x={(P.l + P.r) / 2} y={H - 10} textAnchor="middle" fontSize={fs} fill={ui.ink}>gate voltage (V)</text>
        <text x={P.l - 8} y={P.t - 12} fontSize={fs} fontWeight="700" fill={ui.ink}>drain current (log scale)</text>

        {/* supply voltage */}
        <line x1={x(VDD)} x2={x(VDD)} y1={P.t} y2={P.b} stroke={ui.ok} strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={x(VDD) + 5} y={y(1e-7)} fontSize={fs} fontWeight="700" fill={ui.ok}>Vdd 0.7 V</text>

        {/* starting device */}
        <polyline points={curve(VT0)} fill="none" stroke={ui.ink2} strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
        <text x={x(0.52)} y={clampY(drainCurrent(0.52, VT0, S)) + 22} fontSize={fs} fill={ui.ink2}>Vt 0.4 V</text>

        {/* the off-current gap */}
        <line x1={x(0) + 10} x2={x(0) + 10} y1={clampY(off0)} y2={clampY(off)} stroke={ui.bad} strokeWidth="3" />
        <circle cx={x(0)} cy={clampY(off0)} r="4" fill={ui.ink2} />
        <circle cx={x(0)} cy={clampY(off)} r="6" fill={ui.bad} />
        <text x={x(0) + 18} y={(clampY(off) + clampY(off0)) / 2 + 4} fontSize={fs} fontWeight="700" fill={ui.bad}>
          leakage ×{times(ratio)}
        </text>

        {/* current device */}
        <polyline points={curve(vt)} fill="none" stroke={ui.blue} strokeWidth="3" />
        <text x={x(Math.max(0.04, vt - 0.2)) + 14} y={clampY(drainCurrent(Math.max(0.04, vt - 0.2), vt, S)) + 26} fontSize={fs} fontWeight="700" fill={ui.blue}>
          tenfold per {(S * 1000).toFixed(0)} mV
        </text>
        <DragHandle
          svgRef={svgRef}
          x={x(vt)}
          y={y(1)}
          axis="x"
          label="Threshold voltage"
          valueText={`${vt.toFixed(2)} volts`}
          onDrag={({ x: px }) => setClamped(x.invert(px))}
          onStep={(d, big) => setClamped(vt + d * (big ? 0.05 : 0.01))}
        />
        <text x={x(vt) + 14} y={y(1) + 20} fontSize={fs} fontWeight="700" fill={ui.accent}>Vt</text>
      </svg>
    </FigureFrame>
  );
}
