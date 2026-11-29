import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, SplitStage, Label, Wire, Resistor, Ground, Dot, ValueKnob } from '../electronics/schematic.jsx';
import { E12 } from '../electronics/eseries.js';
import { ohms } from '../electronics/format.js';
import { OpAmp, Terminal } from './opampParts.jsx';
import { signedVolts } from './opampFormat.js';
import { clamp, nonInvertingGain, feedbackFraction } from './opampModel.js';

// Aha: two resistors set the gain (1 + Rf/Rg), not the op-amp. Push the input or the gain too far and
// the output flattens at the supply; at that moment V− stops following V+ (the golden rule fails).

const RAIL = 12; // ±12 V supply, output assumed to reach the rails
const SW = 330;
const SH = 300;
const PW = 380;
const PH = 320;
const T = { l: 46, r: 14 };
const tx = linear([0, 2], [T.l, PW - T.r]); // two periods
const yin = linear([-2.2, 2.2], [126, 30]);
const yout = linear([-15, 15], [300, 160]);
const N = 160;

export default function NonInvertingWaveform() {
  const schRef = useRef(null);
  const plotRef = useRef(null);
  const [rf, setRf] = useState(10e3);
  const [rg, setRg] = useState(1e3);
  const [vin, setVin] = useState(0.5);
  const g = nonInvertingGain(rf, rg);
  const beta = feedbackFraction(rf, rg);
  const wanted = g * vin;
  const clipped = wanted > RAIL;

  const pts = { vin: [], vminus: [], out: [] };
  for (let k = 0; k <= N; k++) {
    const u = (2 * k) / N;
    const v = vin * Math.sin(2 * Math.PI * u);
    const o = clamp(g * v, -RAIL, RAIL);
    pts.vin.push(`${tx(u)},${yin(v)}`);
    pts.vminus.push(`${tx(u)},${yin(o * beta)}`);
    pts.out.push(`${tx(u)},${yout(o)}`);
  }
  const reset = () => { setRf(10e3); setRg(1e3); setVin(0.5); };

  // schematic geometry
  const ox = 196;
  const oy = 140;
  const nx = 130;

  return (
    <FigureFrame
      title="Feedback sets the gain"
      kind="interactive"
      hint="Drag the knobs beside Rf and Rg, and drag the crest of the blue input wave."
      caption="The gain is 1 + Rf/Rg, whatever op-amp you use. The output cannot go past the supply, so a big input or a big gain flattens its tops. While it is flat, V− no longer follows V+."
      illustrative="ideal op-amp on a ±12 V supply whose output reaches the rails; real parts stop short of them."
      description={`Rf ${ohms(rf)}, Rg ${ohms(rg)}, gain ${g.toFixed(2)}. Input ${vin.toFixed(2)} V peak; the output would be ${wanted.toFixed(2)} V peak${clipped ? ', so it is clipped at 12 V and V− departs from V+ at the peaks' : ' and fits inside the ±12 V supply'}.`}
      controls={
        <>
          <Readout label="Gain 1 + Rf/Rg" value={g < 10 ? g.toFixed(2) : g.toFixed(1)} />
          <Readout label="Input peak" value={`${vin.toFixed(2)} V`} />
          <Readout label="Output peak" value={clipped ? `${RAIL} V (clipped)` : `${wanted.toFixed(2)} V`} tone={clipped ? 'bad' : 'good'} />
          <Button onClick={reset}>Reset</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={schRef} width={SW} height={SH} inSplit label="Non-inverting amplifier; drag the resistor values">
          <OpAmp x={ox} y={oy} />
          {/* feedback: N to (−), N up, Rf across, down to the output */}
          <Wire pts={[[nx, oy - 16], [ox - 36, oy - 16]]} />
          <Wire pts={[[nx, oy - 16], [nx, 56]]} />
          <Resistor x1={nx} y1={56} x2={270} y2={56} body={56} />
          <Wire pts={[[270, 56], [270, oy]]} />
          <Wire pts={[[ox + 36, oy], [300, oy]]} />
          <Dot x={270} y={oy} />
          <Dot x={nx} y={oy - 16} />
          <Terminal x={302} y={oy} />
          <Label x={302} y={oy + 22} anchor="middle" size={13} color={ui.ink} weight={700}>Vout</Label>
          {/* Rg from N to ground, to the left */}
          <Resistor x1={nx} y1={oy - 16} x2={40} y2={oy - 16} body={44} />
          <Ground x={40} y={oy - 16} />
          {/* input from below into (+) */}
          <Wire pts={[[ox - 36, oy + 16], [150, oy + 16], [150, 252]]} />
          <Terminal x={150} y={256} />
          <Label x={164} y={262} size={13} color={ui.blue} weight={700}>Vin</Label>

          <Label x={200} y={40} anchor="middle" size={13} color={ui.accent} weight={700}>Rf {ohms(rf)}</Label>
          <ValueKnob svgRef={schRef} x={200} y={84} axis="x" length={100} value={rf} min={1e3} max={100e3} series={E12} onChange={setRf} label="Rf, feedback resistor" valueText={ohms(rf)} />
          <Label x={84} y={oy - 34} anchor="middle" size={13} color={ui.blue} weight={700}>Rg {ohms(rg)}</Label>
          <ValueKnob svgRef={schRef} x={84} y={oy + 14} axis="x" length={76} value={rg} min={1e3} max={47e3} series={E12} onChange={setRg} label="Rg, resistor to ground" valueText={ohms(rg)} color={ui.blue} />
          <Label x={ox + 4} y={oy + 64} size={11.5}>supply ±12 V</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={PW} height={PH} inSplit label="Input and output waveforms; drag the input crest">
          {/* input strip */}
          <line x1={T.l} x2={PW - T.r} y1={yin(0)} y2={yin(0)} stroke={ui.grid} />
          <Label x={T.l - 6} y={yin(2) + 4} anchor="end" size={11}>2 V</Label>
          <Label x={T.l - 6} y={yin(0) + 4} anchor="end" size={11}>0</Label>
          <Label x={T.l - 6} y={yin(-2) + 4} anchor="end" size={11}>−2 V</Label>
          <Label x={T.l} y={14} size={12} color={ui.blue} weight={700}>input V+</Label>
          <Label x={T.l + 76} y={14} size={12} color={ui.accent} weight={700}>- - V−</Label>
          <polyline points={pts.vin.join(' ')} fill="none" stroke={ui.blue} strokeWidth="2.6" />
          <polyline points={pts.vminus.join(' ')} fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 4" />
          {/* output strip */}
          {[RAIL, -RAIL].map((v) => (
            <g key={v}>
              <line x1={T.l} x2={PW - T.r} y1={yout(v)} y2={yout(v)} stroke={ui.bad} strokeDasharray="6 4" strokeOpacity="0.7" />
            </g>
          ))}
          <line x1={T.l} x2={PW - T.r} y1={yout(0)} y2={yout(0)} stroke={ui.grid} />
          <Label x={T.l - 6} y={yout(RAIL) + 4} anchor="end" size={11}>+12 V</Label>
          <Label x={T.l - 6} y={yout(0) + 4} anchor="end" size={11}>0</Label>
          <Label x={T.l - 6} y={yout(-RAIL) + 4} anchor="end" size={11}>−12 V</Label>
          <Label x={T.l} y={152} size={12} color={ui.ink} weight={700}>output</Label>
          <Label x={PW - T.r} y={152} anchor="end" size={11} color={ui.bad}>supply rails</Label>
          <polyline points={pts.out.join(' ')} fill="none" stroke={ui.ink} strokeWidth="3" strokeLinejoin="round" />
          {clipped && (
            <Label x={tx(0.25)} y={yout(RAIL) - 6} anchor="middle" size={12} color={ui.bad} weight={700}>clipped</Label>
          )}
          <Label x={(T.l + PW - T.r) / 2} y={PH - 2} anchor="middle" size={11}>time: two cycles</Label>

          <DragHandle
            svgRef={plotRef}
            x={tx(0.25)}
            y={yin(vin)}
            axis="y"
            label="Input amplitude"
            valueText={`${vin.toFixed(2)} V peak`}
            onDrag={({ y }) => setVin(Math.round(clamp(yin.invert(y), 0.05, 2) * 20) / 20)}
            onStep={(dir, big) => setVin((v) => Math.round(clamp(v + dir * (big ? 0.5 : 0.05), 0.05, 2) * 20) / 20)}
          >
            <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
            <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          <Label x={tx(0.25) + 14} y={yin(vin) - 6} size={11.5} color={ui.blue} weight={700}>{signedVolts(vin)}</Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
