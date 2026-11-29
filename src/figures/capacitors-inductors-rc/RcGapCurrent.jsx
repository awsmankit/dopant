import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Ground, Dot, Label, SchematicSvg, CurrentArrow } from '../electronics/schematic.jsx';
import { amps, volts } from '../electronics/format.js';
import { gapCurrent, gapLeft, rcVoltage, riseRate } from './capModel.js';

// Aha: the voltage left across the resistor (the gap between the supply and the capacitor) sets the
// current, by Ohm's law, and the current sets how fast the capacitor rises. As the capacitor fills, the
// gap shrinks, so the current and the speed shrink with it: every 1 ms (one time constant here) the gap
// left is 36.8 % of what it was.

const V = 5;
const R = 10e3;
const C = 100e-9;
const TAU = R * C; // 1 ms
const T_END = 5e-3;
const W = 560;
const H = 450;
const P = { l: 60, r: 516, t: 196, b: 404 };
const xt = linear([0, T_END], [P.l, P.r]);
const yv = linear([0, V], [P.b, P.t]);
const ms = (t) => `${Number((t * 1e3).toFixed(1))} ms`;
const pct = (f) => (f >= 0.1 ? `${Math.round(f * 100)} %` : `${Number((f * 100).toPrecision(1))} %`);

export default function RcGapCurrent() {
  const svgRef = useRef(null);
  const [t, setT] = useState(1e-3);
  const vc = rcVoltage(t, TAU, 0, V);
  const gap = V - vc;
  const i = gapCurrent(gap, R);
  const rate = riseRate(i, C) / 1e3; // volts per millisecond
  const clampT = (x) => Math.min(T_END, Math.max(0, Math.round(x * 1e4) / 1e4));
  const curve = Array.from({ length: 121 }, (_, k) => {
    const tt = (k / 120) * T_END;
    return `${k ? 'L' : 'M'}${xt(tt).toFixed(1)},${yv(rcVoltage(tt, TAU, 0, V)).toFixed(1)}`;
  }).join('');

  return (
    <FigureFrame
      title="Why charging slows down"
      kind="interactive"
      hint="Drag the orange dot along the curve and watch the gap, the current and the speed."
      caption="The gap between the supply and the capacitor is the voltage across the resistor, so it sets the current (volts ÷ kilohms = milliamps). As the gap shrinks, the current and the rise slow down. Every 1 ms here, the gap left is 36.8 % of what it was: 63.2 % of it closes."
      description={`A 5 V supply charges a 100 nF capacitor through 10 kΩ, starting from 0 V. At ${ms(t)} the capacitor is at ${volts(vc)}, so the gap across the resistor is ${volts(gap)}, the current is ${amps(i)} and the capacitor is rising at ${rate.toFixed(2)} V per millisecond. The gap left at 0, 1, 2, 3, 4 and 5 ms is 100, 37, 14, 5, 2 and 0.7 % of the first 5 V.`}
      controls={
        <>
          <Readout label={`At ${ms(t)}: capacitor`} value={volts(vc)} />
          <Readout label="Gap across R" value={volts(gap)} />
          <Readout label="Current = gap ÷ R" value={amps(i)} />
          <Readout label="Rising at" value={`${rate.toFixed(2)} V per ms`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A capacitor charging through a resistor, with the gap that drives it">
        {/* ---------- circuit strip ---------- */}
        <circle cx={44} cy={62} r="5" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
        <Label x={44} y={44} anchor="middle" size={14} color={ui.ink} weight={700}>5 V</Label>
        <Wire pts={[[49, 62], [90, 62]]} />
        <Resistor x1={90} y1={62} x2={210} y2={62} body={60} />
        <Wire pts={[[210, 62], [240, 62], [240, 92]]} />
        <Capacitor x1={240} y1={92} x2={240} y2={122} plate={34} />
        <Wire pts={[[240, 122], [240, 146]]} />
        <Ground x={240} y={146} />
        <Dot x={240} y={62} />
        <Label x={150} y={42} anchor="middle" size={13} color={ui.ink} weight={700}>R 10 kΩ</Label>
        <Label x={262} y={104} size={13} color={ui.ink} weight={700}>C 100 nF</Label>
        <Label x={262} y={124} size={13} color={ui.accent} weight={700}>{volts(vc)}</Label>
        {/* the gap across R */}
        <line x1={92} x2={208} y1={92} y2={92} stroke={ui.accent} strokeWidth="2" />
        <line x1={92} x2={92} y1={86} y2={98} stroke={ui.accent} strokeWidth="2" />
        <line x1={208} x2={208} y1={86} y2={98} stroke={ui.accent} strokeWidth="2" />
        <Label x={150} y={114} anchor="middle" size={13} color={ui.accent} weight={700}>gap {volts(gap)}</Label>
        {i > 2e-6 && <CurrentArrow x1={204} y1={46} x2={234} y2={46} />}
        <Label x={219} y={30} anchor="middle" size={12} color={ui.accent} weight={700}>{amps(i)}</Label>

        <Label x={372} y={44} size={12.5} color={ui.ink}>current = gap ÷ R</Label>
        <Label x={372} y={64} size={12.5} color={ui.accent} weight={700}>= {amps(i)}</Label>
        <Label x={372} y={96} size={12.5} color={ui.ink}>speed = current ÷ C</Label>
        <Label x={372} y={116} size={12.5} color={ui.accent} weight={700}>= {rate.toFixed(2)} V per ms</Label>

        {/* ---------- plot ---------- */}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <g key={`v${k}`}>
            <line x1={P.l} x2={P.r} y1={yv(k)} y2={yv(k)} stroke={ui.grid} />
            <Label x={P.l - 8} y={yv(k) + 4} anchor="end" size={11}>{k} V</Label>
          </g>
        ))}
        <line x1={P.l} x2={P.r} y1={yv(V)} y2={yv(V)} stroke={ui.ink2} strokeDasharray="5 4" />
        <Label x={P.l} y={P.t - 26} size={12} color={ui.ink} weight={700}>gap left:</Label>
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const tt = k * TAU;
          return (
            <g key={`t${k}`}>
              <line x1={xt(tt)} x2={xt(tt)} y1={yv(rcVoltage(tt, TAU, 0, V))} y2={yv(V)} stroke={ui.accent} strokeOpacity="0.35" strokeWidth="5" />
              <Label x={xt(tt) + (k === 0 ? 34 : 0)} y={P.t - 8} anchor="middle" size={11} color={ui.accent}>{pct(gapLeft(k))}</Label>
              <Label x={xt(tt)} y={P.b + 18} anchor="middle" size={11}>{k} ms</Label>
            </g>
          );
        })}
        <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>time (one time constant is 1 ms here)</Label>
        <path d={curve} fill="none" stroke={ui.ink} strokeWidth="2.6" />

        {/* the live gap and the dot */}
        <line x1={xt(t)} x2={xt(t)} y1={yv(vc)} y2={yv(V)} stroke={ui.accent} strokeWidth="3" />
        <Label x={xt(t) + (t > 0.6e-3 ? -10 : 10)} y={gap < 0.8 ? yv(vc) + 22 : (yv(vc) + yv(V)) / 2 + 4} anchor={t > 0.6e-3 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
          gap {volts(gap)}
        </Label>
        <DragHandle
          svgRef={svgRef}
          x={xt(t)}
          y={yv(vc)}
          axis="x"
          label="Time along the charging curve"
          valueText={`${ms(t)}, capacitor ${volts(vc)}, gap ${volts(gap)}, current ${amps(i)}`}
          onDrag={({ x }) => setT(clampT(xt.invert(x)))}
          onStep={(dir, big) => setT((old) => clampT(old + dir * (big ? 1e-3 : 1e-4)))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
