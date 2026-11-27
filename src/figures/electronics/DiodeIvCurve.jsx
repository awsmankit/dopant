import { useId, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10, decadeTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from './schematic.jsx';
import { DATASHEET, HOT_SHIFT, voltageAt, currentAt } from './diodeIV.js';
import { amps } from './format.js';

// Aha: on a log current axis the diode is nearly a straight line, about 0.1 V more for every ten
// times more current; on a linear axis (inset) the same curve looks like a switch with a knee.
// Warming the junction slides the whole curve left.
const W = 640;
const H = 410;
const P = { l: 74, r: 616, t: 24, b: 350 };
const x = linear([0, 1], [P.l, P.r]);
const y = log10([1e-6, 1], [P.b, P.t]);
const IN = { l: 104, r: 300, t: 42, b: 176 }; // inset: linear axes
const xi = linear([0, 1], [IN.l, IN.r]);
const yi = linear([0, 0.1], [IN.b, IN.t]);
const I_LO = 1.2e-6;
const I_HI = 0.5;

function curvePath(sx, sy, shift, rs, iMin, iMax) {
  const pts = [];
  for (let k = 0; k <= 160; k++) {
    const i = iMin * (iMax / iMin) ** (k / 160);
    pts.push(`${k ? 'L' : 'M'}${sx(voltageAt(i, { shift, rs })).toFixed(1)},${sy(i).toFixed(1)}`);
  }
  return pts.join('');
}

const fmtI = (i) => (i >= 1 ? `${i} A` : i >= 1e-3 ? `${i * 1e3} mA` : `${i * 1e6} µA`);

export default function DiodeIvCurve() {
  const svgRef = useRef(null);
  const clipId = useId().replace(/:/g, '');
  const [hot, setHot] = useState(false);
  const [logI, setLogI] = useState(-3); // 1 mA
  const shift = hot ? HOT_SHIFT : 0;
  const i = 10 ** logI;
  const v = voltageAt(i, { shift });
  const iUp = Math.min(1, i * 10);
  const dvDecade = voltageAt(iUp, { shift }) - v;
  const clampLog = (l) => Math.min(Math.log10(I_HI), Math.max(Math.log10(I_LO), l));

  const paths = useMemo(
    () => ({
      cool: curvePath(x, y, 0, undefined, 1e-6, 1),
      hot: curvePath(x, y, HOT_SHIFT, undefined, 1e-6, 1),
      ideal: curvePath(x, y, 0, 0, 1e-6, 1),
      insetCool: curvePath(xi, yi, 0, undefined, 1e-7, 0.1),
      insetHot: curvePath(xi, yi, HOT_SHIFT, undefined, 1e-7, 0.1),
    }),
    [],
  );

  return (
    <FigureFrame
      title="A diode's current against its voltage"
      kind="interactive"
      hint="Drag the orange dot along the curve. Count the volts per tenfold step, then switch to 75 °C."
      caption="On a log current axis the 1N4148 is close to a straight line: each tenfold rise in current costs about 0.1 V more, so there is no single 'forward voltage'. On a linear axis (inset) the same curve looks like a switch with a knee. A hotter junction needs about 75 mV less at 75 °C."
      illustrative="The curve is the chapter's fit to datasheet graph readings (n = 1.68, IS = 0.63 nA, about 0.6 Ω series resistance); the 75 °C curve is the same curve moved 75 mV left."
      description={`Plot of 1N4148 forward current, log scale from 1 µA to 1 A, against forward voltage from 0 to 1 V, with datasheet readings 0.5 V at 0.1 mA, 0.62 V at 1 mA, 0.72 V at 10 mA and 0.88 V at 100 mA, the ideal exponential line, and a 75 °C curve 75 mV to the left. The selected point is ${amps(i)} at ${v.toFixed(3)} V at ${hot ? 75 : 25} °C; ten times that current needs ${(dvDecade * 1e3).toFixed(0)} mV more.`}
      controls={
        <>
          <Segmented label="Junction temperature" value={hot} onChange={setHot} options={[{ value: false, label: '25 °C' }, { value: true, label: '75 °C' }]} />
          <Readout label="Forward voltage" value={`${v.toFixed(3)} V`} />
          <Readout label="Current" value={amps(i)} />
          <Readout label="For ×10 current" value={`+${(dvDecade * 1e3).toFixed(0)} mV`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Diode current against forward voltage, log current axis, with a linear inset">
        {decadeTicks(1e-6, 1).map((t) => (
          <g key={t}>
            <line x1={P.l} x2={P.r} y1={y(t)} y2={y(t)} stroke={ui.grid} />
            <Label x={P.l - 8} y={y(t) + 4} anchor="end" size={11}>{fmtI(t)}</Label>
          </g>
        ))}
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={P.t} y2={P.b} stroke={ui.grid} />
            <Label x={x(t)} y={P.b + 18} anchor="middle" size={11}>{t.toFixed(1)} V</Label>
          </g>
        ))}
        <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>forward voltage</Label>
        <Label x={18} y={(P.t + P.b) / 2} anchor="middle" size={12} transform={`rotate(-90 18 ${(P.t + P.b) / 2})`}>current (log scale: each line is ×10)</Label>

        <clipPath id={clipId}>
          <rect x={P.l} y={P.t} width={P.r - P.l} height={P.b - P.t} />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
        <path d={paths.ideal} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="6 4" />
        <path d={paths.cool} fill="none" stroke={ui.ink} strokeWidth={hot ? 1.8 : 2.8} opacity={hot ? 0.5 : 1} />
        <path d={paths.hot} fill="none" stroke={ui.bad} strokeWidth={hot ? 2.8 : 1.8} opacity={hot ? 1 : 0.5} />
        </g>
        {DATASHEET.map((p) => (
          <circle key={p.i} cx={x(p.v)} cy={y(p.i)} r="5" fill={ui.paper} stroke={ui.blue} strokeWidth="2.2" />
        ))}
        <Label x={x(0.5) + 12} y={y(1e-4) + 22} size={11} color={ui.blue}>○ datasheet readings</Label>
        <Label x={x(0.86)} y={y(0.6)} anchor="end" size={11} color={ui.ink2}>ideal junction (no series R)</Label>
        <Label x={x(voltageAt(3e-6)) + 8} y={y(3e-6) + 4} size={12} color={ui.ink} weight={700}>25 °C</Label>
        <Label x={x(voltageAt(3e-6, { shift: HOT_SHIFT })) - 8} y={y(3e-6) + 4} anchor="end" size={12} color={ui.bad} weight={700}>75 °C</Label>

        {/* the tenfold step from the selected point */}
        {iUp > i && (
          <g stroke={ui.accent} strokeWidth="1.8" fill="none">
            <path d={`M${x(v)},${y(i)} L${x(v + dvDecade)},${y(i)} L${x(v + dvDecade)},${y(iUp)}`} strokeDasharray="4 3" />
          </g>
        )}
        {iUp > i && (
          <Label x={x(v + dvDecade) + 8} y={(y(i) + y(iUp)) / 2 + 4} size={12} color={ui.accent} weight={700}>
            +{(dvDecade * 1e3).toFixed(0)} mV → ×10
          </Label>
        )}
        <line x1={x(v)} x2={x(v)} y1={y(i)} y2={P.b} stroke={ui.accent} strokeWidth="1.2" />
        <DragHandle
          svgRef={svgRef}
          x={x(v)}
          y={y(i)}
          axis="xy"
          label="Operating point on the diode curve"
          valueText={`${v.toFixed(3)} volts, ${amps(i)}`}
          onDrag={(p) => setLogI(clampLog(Math.log10(currentAt(x.invert(p.x), { shift }))))}
          onStep={(dir, big) => setLogI(clampLog(logI + dir * (big ? 1 : 0.1)))}
        />

        {/* linear inset */}
        <rect x={IN.l - 34} y={IN.t - 22} width={IN.r - IN.l + 46} height={IN.b - IN.t + 46} rx="8" fill={ui.paper} stroke={ui.ink2} strokeOpacity="0.5" />
        <Label x={IN.l - 26} y={IN.t - 8} size={11} color={ui.ink} weight={700}>same curve, linear current</Label>
        {[0, 0.05, 0.1].map((t) => (
          <g key={t}>
            <line x1={IN.l} x2={IN.r} y1={yi(t)} y2={yi(t)} stroke={ui.grid} />
            <Label x={IN.l - 4} y={yi(t) + 4} anchor="end" size={9.5}>{t * 1e3} mA</Label>
          </g>
        ))}
        {[0, 0.5, 1].map((t) => (
          <Label key={t} x={xi(t)} y={IN.b + 14} anchor="middle" size={9.5}>{t} V</Label>
        ))}
        <path d={paths.insetCool} fill="none" stroke={ui.ink} strokeWidth={hot ? 1.4 : 2.2} opacity={hot ? 0.5 : 1} />
        <path d={paths.insetHot} fill="none" stroke={ui.bad} strokeWidth={hot ? 2.2 : 1.4} opacity={hot ? 1 : 0.5} />
        {i <= 0.1 && <circle cx={xi(v)} cy={yi(i)} r="4.5" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />}
        <Label x={xi(0.3)} y={yi(0.012)} anchor="middle" size={10} color={ui.ink2}>looks like 0 here</Label>
        <Label x={xi(voltageAt(0.02)) - 8} y={yi(0.02)} anchor="end" size={10} color={ui.ink2}>the knee</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
