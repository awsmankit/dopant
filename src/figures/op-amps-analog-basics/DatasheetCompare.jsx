import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, ValueKnob } from '../electronics/schematic.jsx';
import { hertz } from './opampFormat.js';
import { PARTS, simulateOutput, checkPart, clamp } from './opampModel.js';

// Aha: the chapter's worked example as a bench test. Gain 10 on a 5 V supply: the LM358B clips at
// 3.58 V long before its bandwidth runs out, and a large fast wave turns into a triangle (slew rate).
// Four datasheet numbers decide whether the part works.

const GAIN = 10;
const SUPPLY = 5;
const MID = 2.5;
const FREQS = [1e3, 2e3, 5e3, 10e3, 20e3, 50e3, 100e3, 200e3, 500e3];
const W = 640;
const H = 360;
const M = { l: 52, r: 16, t: 20 };
const PB = 262; // plot bottom
const xs = linear([0, 2], [M.l, W - M.r]); // two periods
const ys = linear([0, 5], [PB, M.t]);
const TOL = 0.05;

const mV = (v) => `${(v * 1e3).toFixed(0)} mV`;
const vus = (v) => `${(v / 1e6).toFixed(2)} V/µs`;

export default function DatasheetCompare() {
  const svgRef = useRef(null);
  const [partId, setPartId] = useState('LM358B');
  const [vp, setVp] = useState(2);
  const [freq, setFreq] = useState(20e3);
  const part = PARTS[partId];
  const sim = simulateOutput({ part, gain: GAIN, vp, freq, supply: SUPPLY, mid: MID, n: 200 });
  const chk = checkPart(part, { gain: GAIN, vp, freq, supply: SUPPLY, mid: MID, tolerance: TOL });
  const period = 1 / freq;
  const line = (arr) => arr.map((v, k) => `${xs(sim.t[k] / period)},${ys(v)}`).join(' ');
  const allOk = chk.bandwidth.ok && chk.swing.ok && chk.slew.ok;

  const timeLabel = (u) => {
    const us = (u * period) * 1e6;
    return us >= 1000 ? `${(us / 1000).toPrecision(3)} ms` : `${Number(us.toPrecision(3))} µs`;
  };

  return (
    <FigureFrame
      title="Will this op-amp do the job?"
      kind="interactive"
      hint="Drag the crest of the dashed wave to set the output size, drag the frequency knob, and switch parts."
      caption="Gain 10 on a 5 V supply, centred on 2.5 V. The dashed wave is what you want; the solid one is what the part delivers. Swing, slew rate, bandwidth and offset all come from the datasheet tables."
      illustrative="single-pole bandwidth, a constant slew rate and the light-load output limits from each datasheet; phase shift is not drawn. A gain error of up to 5 % counts as a pass."
      description={`${part.name}, gain 10, ${vp.toFixed(1)} V peak output at ${hertz(freq)}. Output reaches ${sim.hi.toFixed(2)} V at most: swing ${chk.swing.ok ? 'fits' : 'clips'}. Needs ${vus(chk.slew.need)}, part has ${vus(part.slew)}: ${chk.slew.ok ? 'fine' : 'slew-limited'}. Bandwidth ${hertz(chk.bandwidth.have)}, gain ${(chk.bandwidth.shortfall * 100).toFixed(1)} % low. Offset up to ${mV(chk.offset.volts)}.`}
      controls={
        <>
          <Segmented
            label="Op-amp"
            value={partId}
            options={[{ value: 'LM358B', label: 'LM358B' }, { value: 'TLV9061', label: 'TLV9061 (rail-to-rail)' }]}
            onChange={setPartId}
          />
          <Readout label="Output swing" value={`needs ${chk.swing.top.toFixed(2)} V, reaches ${chk.swing.ceiling.toFixed(2)} V`} tone={chk.swing.ok ? 'good' : 'bad'} />
          <Readout label="Slew rate" value={`needs ${vus(chk.slew.need)}, has ${vus(part.slew)}`} tone={chk.slew.ok ? 'good' : 'bad'} />
          <Readout label="Bandwidth GBW ÷ 10" value={`${hertz(chk.bandwidth.have)} (gain ${(chk.bandwidth.shortfall * 100).toFixed(1)} % low)`} tone={chk.bandwidth.ok ? 'good' : 'bad'} />
          <Readout label="Offset × 10, worst case" value={`${mV(chk.offset.volts)} (${(chk.offset.share * 100).toFixed(1)} % of peak)`} />
          <Button onClick={() => { setPartId('LM358B'); setVp(2); setFreq(20e3); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Wanted and delivered output waveforms on a 5 V supply">
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <Label x={M.l - 6} y={ys(v) + 4} anchor="end" size={11.5}>{v} V</Label>
          </g>
        ))}
        {[0, 0.5, 1, 1.5, 2].map((u) => (
          <Label key={u} x={xs(u)} y={PB + 16} anchor={u === 0 ? 'start' : u === 2 ? 'end' : 'middle'} size={11}>{timeLabel(u)}</Label>
        ))}
        {/* what the part's output cannot reach */}
        <rect x={M.l} y={ys(SUPPLY)} width={W - M.l - M.r} height={ys(sim.hi) - ys(SUPPLY)} fill={ui.bad} opacity="0.12" />
        <rect x={M.l} y={ys(sim.lo)} width={W - M.l - M.r} height={ys(0) - ys(sim.lo)} fill={ui.bad} opacity="0.12" />
        <line x1={M.l} x2={W - M.r} y1={ys(sim.hi)} y2={ys(sim.hi)} stroke={ui.bad} strokeDasharray="6 4" />
        <Label x={W - M.r - 4} y={ys(sim.hi) + (sim.hi < 4.6 ? -6 : 16)} anchor="end" size={11.5} color={ui.bad} weight={700}>
          {part.name} output stops at {sim.hi.toFixed(2)} V
        </Label>

        <polyline points={line(sim.ideal)} fill="none" stroke={ui.ink2} strokeWidth="2" strokeDasharray="6 5" />
        <polyline points={line(sim.out)} fill="none" stroke={allOk ? ui.ok : ui.blue} strokeWidth="3.2" strokeLinejoin="round" />

        <DragHandle
          svgRef={svgRef}
          x={xs(0.25)}
          y={ys(MID + vp)}
          axis="y"
          label="Wanted output peak"
          valueText={`${vp.toFixed(1)} V peak`}
          onDrag={({ y }) => setVp(Math.round(clamp(ys.invert(y) - MID, 0.1, 2.5) * 10) / 10)}
          onStep={(dir, big) => setVp((v) => Math.round(clamp(v + dir * (big ? 0.5 : 0.1), 0.1, 2.5) * 10) / 10)}
        />
        <Label x={xs(0.25) + 16} y={ys(MID + vp) + (vp > 2.1 ? 18 : -10)} size={12} color={ui.accent} weight={700}>{vp.toFixed(1)} V peak wanted</Label>

        <Label x={M.l} y={PB + 50} size={12.5} color={ui.ink} weight={700}>frequency {hertz(freq)}</Label>
        <ValueKnob
          svgRef={svgRef}
          x={(M.l + W - M.r) / 2 + 60}
          y={PB + 46}
          axis="x"
          length={300}
          value={freq}
          options={FREQS}
          onChange={setFreq}
          label="Signal frequency"
          valueText={hertz(freq)}
        />
        <Label x={(M.l + W - M.r) / 2 + 60 - 150} y={PB + 76} anchor="middle" size={10.5}>1 kHz</Label>
        <Label x={(M.l + W - M.r) / 2 + 60 + 150} y={PB + 76} anchor="middle" size={10.5}>500 kHz</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
