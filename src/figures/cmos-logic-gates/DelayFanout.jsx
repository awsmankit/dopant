import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { Label, SchematicSvg, SplitStage, ValueKnob } from '../electronics/schematic.jsx';
import { Gate, Junction, Wire } from '../logic/circuitKit.jsx';
import { DELAY, delayFor, fallingOutput } from './gatesModel.js';

// One gate drives N gate inputs (its fan-out). Each input and its wire adds 20 fF, and the driver's
// on-transistor acts like 5 kΩ, so the output falls like an RC discharge. The learner drags the fan-out
// knob and watches the 50 % crossing (the propagation delay) move.

const FANOUTS = [1, 2, 3, 4, 5, 6, 7, 8];
const P = { x0: 52, x1: 326, y0: 30, y1: 236 };
const T_MAX = 1000; // ps
const tx = linear([0, T_MAX], [P.x0, P.x1]);
const vy = linear([0, 1], [P.y1, P.y0]);
const ps = (s) => s * 1e12;

function curvePath(tau) {
  const pts = [];
  for (let k = 0; k <= 200; k++) {
    const t = (k / 200) * T_MAX;
    pts.push(`${k ? 'L' : 'M'}${tx(t).toFixed(1)},${vy(fallingOutput(t * 1e-12, tau)).toFixed(1)}`);
  }
  return pts.join('');
}

export default function DelayFanout() {
  const circRef = useRef(null);
  const plotRef = useRef(null);
  const [n, setN] = useState(1);
  const d = delayFor(n);
  const d1 = delayFor(1);
  const tpPs = ps(d.tp);
  const loads = FANOUTS.slice(0, n).map((_, i) => 150 + (i - (n - 1) / 2) * 30);

  return (
    <FigureFrame
      title="More load, more delay"
      kind="interactive"
      hint="Drag the fan-out knob to make the gate drive more inputs, and watch the halfway point of the output move right."
      caption={`The driving gate's on-transistor charges or discharges every input it feeds, so its output moves like an RC circuit. Delay to the halfway point is 0.69 × R × C: with 5 kΩ and 20 fF per input, 69 ps for one load and 277 ps for four.`}
      illustrative="the on-transistor is treated as a fixed 5 kΩ resistor, the input as an instant step, and each driven input plus its wire as 20 fF; the gate's own capacitance is left out. Round numbers from the chapter, not a real process."
      description={`A gate drives ${n} gate input${n > 1 ? 's' : ''}. Load C = ${n} × 20 fF = ${Math.round(d.c * 1e15)} fF. Time constant R × C = ${Math.round(ps(d.tau))} ps. The output falls to half of VDD after ${Math.round(tpPs)} ps (propagation delay) and from 90 % to 10 % in ${Math.round(ps(d.tFall))} ps.`}
      controls={
        <>
          <Readout label="Load C (N × 20 fF)" value={`${Math.round(d.c * 1e15)} fF`} />
          <Readout label="τ = R × C" value={`${Math.round(ps(d.tau))} ps`} />
          <Readout label="Delay, 0.69 τ" value={`${Math.round(tpPs)} ps`} tone={n > 4 ? 'bad' : undefined} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={circRef} width={300} height={300} label="A gate driving several gate inputs" inSplit>
          <Label x={14} y={128} weight={700} color={ui.ink}>
            in
          </Label>
          <Wire points={[[14, 150], [40, 150]]} value={1} />
          <Gate type="NOT" x={40} y={133} w={40} h={34} value={0} />
          <Label x={22} y={190} size={11.5} weight={700} color={ui.ink}>
            driver
          </Label>
          <Label x={22} y={205} size={11}>
            on ≈ {DELAY.r / 1000} kΩ
          </Label>
          <Wire points={[[87, 150], [140, 150]]} value={0} />
          <Wire points={[[140, Math.min(...loads, 150)], [140, Math.max(...loads, 150)]]} value={0} />
          {loads.map((y, i) => (
            <g key={i}>
              <Junction x={140} y={y} value={0} />
              <Wire points={[[140, y], [168, y]]} value={0} />
              <Gate type="NOT" x={168} y={y - 10} w={24} h={20} value={1} />
            </g>
          ))}
          <Label x={160} y={292} size={11} anchor="middle">
            each input + wire ≈ 20 fF
          </Label>
          <Label x={262} y={22} anchor="middle" weight={800} color={ui.accent}>
            fan-out {n}
          </Label>
          <ValueKnob
            svgRef={circRef}
            x={262}
            y={150}
            length={220}
            axis="y"
            options={FANOUTS}
            value={n}
            onChange={setN}
            label="Fan-out: number of gate inputs driven"
            valueText={`${n} inputs`}
          />
        </SchematicSvg>
        <SchematicSvg svgRef={plotRef} width={340} height={300} label="Output voltage against time after the input steps" inSplit>
          {[0, 200, 400, 600, 800, 1000].map((t) => (
            <g key={t}>
              <line x1={tx(t)} x2={tx(t)} y1={P.y0} y2={P.y1} stroke={ui.grid} strokeWidth="1" />
              <Label x={tx(t)} y={P.y1 + 16} size={11} anchor="middle">
                {t}
              </Label>
            </g>
          ))}
          <line x1={P.x0} x2={P.x1} y1={P.y1} y2={P.y1} stroke={ui.ink} strokeWidth="1.4" />
          <line x1={P.x0} x2={P.x0} y1={P.y0} y2={P.y1} stroke={ui.ink} strokeWidth="1.4" />
          <Label x={(P.x0 + P.x1) / 2} y={P.y1 + 34} size={12} anchor="middle" weight={700} color={ui.ink}>
            time after the input rises (ps)
          </Label>
          <Label x={P.x0 - 6} y={vy(1) + 4} size={11} anchor="end">
            VDD
          </Label>
          <Label x={P.x0 - 6} y={vy(0.5) + 4} size={11} anchor="end">
            half
          </Label>
          <Label x={P.x0 - 6} y={vy(0) + 4} size={11} anchor="end">
            0
          </Label>
          <line x1={P.x0} x2={P.x1} y1={vy(0.5)} y2={vy(0.5)} stroke={ui.ink2} strokeWidth="1.2" strokeDasharray="5 4" />
          {n > 1 && <path d={curvePath(d1.tau)} fill="none" stroke={signal.low} strokeWidth="1.6" opacity="0.35" />}
          <path d={curvePath(d.tau)} fill="none" stroke={signal.low} strokeWidth="2.8" />
          <line x1={tx(tpPs)} x2={tx(tpPs)} y1={vy(0.5)} y2={P.y1} stroke={ui.accent} strokeWidth="2" strokeDasharray="4 3" />
          <circle cx={tx(tpPs)} cy={vy(0.5)} r="5" fill={ui.accent} />
          <Label x={Math.min(tx(tpPs) + 8, P.x1 - 4)} y={vy(0.5) - 10} weight={800} color={ui.accent} anchor={tx(tpPs) > P.x1 - 110 ? 'end' : 'start'}>
            delay {Math.round(tpPs)} ps
          </Label>
          {n > 1 && (
            <Label x={tx(ps(d1.tp)) + 6} y={vy(0.2)} size={11} color={signal.low}>
              1 load: {Math.round(ps(d1.tp))} ps
            </Label>
          )}
          <Label x={P.x1} y={P.y0 - 10} size={11.5} anchor="end" weight={700} color={signal.low}>
            output of the driver
          </Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
