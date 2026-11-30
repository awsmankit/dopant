import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { BG, vbe, deltaVbe, vref, vrefSlope, flatGain, tempFromDeltaVbe } from './amsModel.js';
import { useParentWidth } from './amsUtil.js';

// Aha: one voltage falls with temperature, another rises; scale the rising one by the right gain
// (11.2 here) and the sum is flat, at about 1.25 V. The rising one on its own is a thermometer.

const K_MAX = 18;
const snapK = (k) => Math.round(Math.min(K_MAX, Math.max(0, k)) * 5) / 5;

export default function BandgapFlat() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [k, setK] = useState(5);
  const [tp, setTp] = useState(300);

  const W = narrow ? 420 : 720;
  const H = narrow ? 360 : 390;
  const fs = narrow ? 14.5 : 12.5;
  const M = { l: narrow ? 44 : 54, r: narrow ? 16 : 150, t: 22, b: 46 };
  const xs = linear([BG.tMin, BG.tMax], [M.l, W - M.r]);
  const ys = linear([0, 1.4], [H - M.b, M.t]);
  const line = (fn) => `M${xs(BG.tMin)},${ys(fn(BG.tMin))} L${xs(BG.tMax)},${ys(fn(BG.tMax))}`;
  const slope = vrefSlope(k) * 1e3; // mV/K
  const flat = Math.abs(slope) < 0.02;
  const dv = deltaVbe(tp);
  const labelX = narrow ? xs(BG.tMin) + 6 : W - M.r + 8;
  const labelAnchor = 'start';
  const lab = (T) => (narrow ? T === BG.tMin : T === BG.tMax);
  const atEnd = (fn) => ys(fn(narrow ? BG.tMin : BG.tMax));
  const clampY = (y) => Math.min(H - M.b - 4, Math.max(M.t + 10, y));

  return (
    <FigureFrame
      title="A bandgap reference: two slopes that cancel"
      kind="interactive"
      hint="Drag the orange knob on the rising line to set its gain K until the black sum goes flat; drag the marker on the temperature axis to read the thermometer."
      caption="A diode-like junction voltage (V_BE, blue) falls about 2 mV per kelvin. The difference between two junctions run at different current densities (ΔV_BE) rises in proportion to temperature. Scaled by K = 11.2 it rises 2 mV per kelvin, and the sum stays flat at about 1.25 V. That same small ΔV_BE, read by an ADC, is the chip's thermometer."
      illustrative="a first-order line: V_BE is 0.65 V at 300 K and falls exactly 2 mV/K; the current-density ratio is 8; real bandgaps add curvature correction and settle near 1.2 V."
      description={`Gain K = ${k.toFixed(1)}. At ${tp} K: V_BE = ${vbe(tp).toFixed(3)} V, K × ΔV_BE = ${(k * dv).toFixed(3)} V, sum = ${vref(tp, k).toFixed(3)} V. The sum changes ${slope.toFixed(2)} mV per kelvin${flat ? ', flat' : ''}. ΔV_BE alone is ${(dv * 1e3).toFixed(1)} mV, which reads back as ${tempFromDeltaVbe(dv).toFixed(0)} K. The flat point is K = ${flatGain().toFixed(1)}.`}
      controls={
        <>
          <Readout label="Gain K" value={k.toFixed(1)} />
          <Readout label="Sum changes by" value={`${slope >= 0 ? '+' : ''}${slope.toFixed(2)} mV/K`} tone={flat ? 'good' : undefined} />
          <Readout label={`Sum at ${tp} K`} value={`${vref(tp, k).toFixed(3)} V`} />
          <Readout label={`Thermometer ΔV_BE at ${tp} K`} value={`${(dv * 1e3).toFixed(1)} mV`} />
          <Button onClick={() => setK(5)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bandgap reference voltages against temperature" style={{ userSelect: 'none' }}>
        {[0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v.toFixed(1)}</text>
          </g>
        ))}
        <text x={M.l + 6} y={M.t + 4} fontSize={fs - 1} fill={ui.ink2}>volts</text>
        {[250, 300, 350, 400].map((t) => (
          <text key={t} x={xs(t)} y={H - M.b + 17} textAnchor={t === 400 ? 'end' : t === 250 ? 'start' : 'middle'} fontSize={fs - 1} fill={ui.ink2}>{`${t} K`}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize={fs} fill={ui.ink}>temperature (300 K is 27 °C)</text>

        <path d={line((t) => deltaVbe(t))} stroke="#8e1f6b" strokeWidth="1.8" strokeDasharray="6 4" fill="none" />
        <path d={line(vbe)} stroke={ui.blue} strokeWidth="2.6" fill="none" />
        <path d={line((t) => k * deltaVbe(t))} stroke={ui.accent} strokeWidth="2.6" fill="none" />
        <path d={line((t) => vref(t, k))} stroke={flat ? ui.ok : ui.ink} strokeWidth="4" fill="none" />

        {lab(BG.tMax) || narrow ? (
          <g fontSize={fs} fontWeight="700">
            <text x={labelX} y={clampY(atEnd((t) => vref(t, k)) + (narrow ? -8 : 4))} textAnchor={labelAnchor} fill={flat ? ui.ok : ui.ink}>sum (reference)</text>
            <text x={labelX} y={clampY(atEnd(vbe) + (narrow ? -8 : 4))} textAnchor={labelAnchor} fill={ui.blue}>V_BE falls</text>
            {!narrow && <text x={labelX} y={clampY(atEnd((t) => k * deltaVbe(t)) + 4)} textAnchor={labelAnchor} fill={ui.accent}>{`K × ΔV_BE`}</text>}
            <text x={narrow ? labelX : labelX} y={clampY(atEnd((t) => deltaVbe(t)) - 6)} textAnchor={labelAnchor} fontWeight="400" fill="#8e1f6b">ΔV_BE alone</text>
          </g>
        ) : null}

        {/* temperature probe */}
        <line x1={xs(tp)} x2={xs(tp)} y1={M.t} y2={H - M.b} stroke={ui.ink2} strokeDasharray="3 3" />
        <circle cx={xs(tp)} cy={ys(vref(tp, k))} r="4" fill={flat ? ui.ok : ui.ink} />
        <circle cx={xs(tp)} cy={ys(vbe(tp))} r="3.5" fill={ui.blue} />
        <circle cx={xs(tp)} cy={ys(dv)} r="3.5" fill="#8e1f6b" />
        <DragHandle
          svgRef={svgRef}
          x={xs(tp)}
          y={H - M.b}
          axis="x"
          label="Temperature"
          valueText={`${tp} kelvin`}
          onDrag={({ x }) => setTp(Math.round(Math.min(BG.tMax, Math.max(BG.tMin, xs.invert(x))) / 5) * 5)}
          onStep={(dir, big) => setTp(Math.min(BG.tMax, Math.max(BG.tMin, tp + dir * (big ? 25 : 5))))}
        >
          <path d="M0,-9 L8,5 L-8,5 Z" fill={ui.ink2} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

        <DragHandle
          svgRef={svgRef}
          x={xs(BG.tMax - 12)}
          y={ys(k * deltaVbe(BG.tMax - 12))}
          axis="y"
          label="Gain K of the rising voltage"
          valueText={`K = ${k.toFixed(1)}, sum changes ${slope.toFixed(2)} millivolts per kelvin`}
          onDrag={({ y }) => setK(snapK(ys.invert(y) / deltaVbe(BG.tMax - 12)))}
          onStep={(dir, big) => setK(snapK(k + dir * (big ? 1 : 0.2)))}
        />
        {narrow && (
          <text x={xs(BG.tMax - 12) - 14} y={ys(k * deltaVbe(BG.tMax - 12)) + 22} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.accent}>K × ΔV_BE</text>
        )}
      </svg>
    </FigureFrame>
  );
}
