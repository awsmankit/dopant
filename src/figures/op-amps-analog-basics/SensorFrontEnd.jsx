import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Resistor, ValueKnob, Arrowhead } from '../electronics/schematic.jsx';
import { ohms } from '../electronics/format.js';
import { OpAmp } from './opampParts.jsx';
import { PARTS, inaGain, rcCutoff } from './opampModel.js';

// Aha: a bridge sensor gives millivolts riding on 2.5 V. One resistor sets the instrumentation
// amplifier's gain so the full-scale 10 mV fills the ADC's 1 V. The offset of the first stage is
// multiplied by that same gain, which is why a cheap op-amp's 3 mV ruins the measurement.

const RG_OPTIONS = [169, 422, 845, 1690, 4220, 8450, 16900]; // E96 values
const VOS_INA = 250e-6; // INA126, maximum, referred to the input
const VOS_LM = PARTS.LM358B.vosMax;
const FULL = 1; // the ADC input range chosen in the chapter's example, 0 to 1 V
const FC = rcCutoff(10e3, 15e-9);
const W = 540;
const H = 236;
const BY = 78; // block row centre
const EW = 540;
const EH = 138;

function Block({ x, w, title, sub, children }) {
  return (
    <g>
      <rect x={x} y={BY - 40} width={w} height={80} rx="10" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
      <Label x={x + w / 2} y={BY - 48} anchor="middle" size={12.5} color={ui.ink} weight={700}>{title}</Label>
      {sub && <Label x={x + w / 2} y={BY + 58} anchor="middle" size={11.5}>{sub}</Label>}
      {children}
    </g>
  );
}

function Arrow({ x1, x2 }) {
  return (
    <g>
      <line x1={x1} x2={x2 - 6} y1={BY} y2={BY} stroke={ui.ink} strokeWidth="2.2" />
      <Arrowhead x={x2 - 4} y={BY} color={ui.ink} size={7} />
    </g>
  );
}

function ErrorBar({ y, name, volts, color }) {
  const share = volts / FULL;
  const x0 = 96;
  const len = 430;
  const max = 0.5;
  const w = Math.min(1, share / max) * len;
  const inside = w > len - 150;
  return (
    <g>
      <Label x={x0 - 10} y={y + 14} anchor="end" size={12.5} color={ui.ink} weight={700}>{name}</Label>
      <rect x={x0} y={y} width={len} height={20} rx="4" fill={ui.grid} opacity="0.5" />
      <rect x={x0} y={y} width={Math.max(2, w)} height={20} rx="4" fill={color} opacity="0.85" />
      <Label x={inside ? x0 + w - 6 : x0 + w + 8} y={y + 15} anchor={inside ? 'end' : 'start'} size={12} color={share > 0.05 ? ui.bad : ui.ok} weight={700}>
        {(volts * 1e3).toFixed(volts < 0.1 ? 1 : 0)} mV = {(share * 100).toFixed(1)} %{share > max ? ' (off scale)' : ''}
      </Label>
    </g>
  );
}

export default function SensorFrontEnd() {
  const svgRef = useRef(null);
  const errRef = useRef(null);
  const [rg, setRg] = useState(845);
  const [sig, setSig] = useState(8); // mV
  const g = inaGain(rg);
  const out = (sig / 1000) * g;
  const over = out > FULL;
  const fill = Math.min(1, out / FULL);
  const reset = () => { setRg(845); setSig(8); };

  return (
    <FigureFrame
      title="A sensor front end, from millivolts to an ADC"
      kind="interactive"
      hint="Drag the sensor's signal knob and the gain resistor RG's knob. Watch the ADC fill up and the offset error grow with the gain."
      caption="The instrumentation amplifier ignores the 2.5 V both sensor wires share and amplifies the millivolt difference. Choose RG so full scale (10 mV) just fills the ADC. Whatever offset the first stage has is multiplied by the same gain."
      illustrative="only the maximum offset is budgeted; gain error, drift and noise add to it. The 0 to 1 V ADC range is the chapter's example."
      description={`Sensor ${sig.toFixed(1)} mV. RG ${ohms(rg)} gives gain ${g.toFixed(1)}, so the ADC sees ${out.toFixed(2)} V of its 1 V range${over ? ', which is over range' : ''}. Worst-case offset at the ADC: INA126 ${(VOS_INA * g * 1e3).toFixed(1)} mV, LM358B ${(VOS_LM * g * 1e3).toFixed(0)} mV.`}
      controls={
        <>
          <Readout label="Gain 5 + 80 kΩ / RG" value={g.toFixed(1)} />
          <Readout label="At the ADC" value={`${out.toFixed(2)} V`} tone={over ? 'bad' : 'good'} />
          <Readout label="Full scale 10 mV becomes" value={`${(0.01 * g).toFixed(2)} V`} tone={0.01 * g > FULL ? 'bad' : 'good'} />
          <Button onClick={reset}>Reset</Button>
        </>
      }
    >
      <div style={{ maxWidth: 700, margin: '0 auto' }}>
        <SchematicSvg svgRef={svgRef} width={W} height={H} label="Sensor signal chain: bridge sensor, instrumentation amplifier, filter and buffer, ADC">
          {/* bridge sensor */}
          <Block x={6} w={104} title="Bridge sensor" sub={`${sig.toFixed(1)} mV on 2.5 V`}>
            <path d={`M58,${BY - 30} L28,${BY} L58,${BY + 30} L88,${BY} Z`} stroke={ui.ink} strokeWidth="1.8" fill="none" />
            {[[43, BY - 15, -45], [73, BY - 15, 45], [43, BY + 15, 45], [73, BY + 15, -45]].map(([x, y, a]) => (
              <rect key={`${x}${y}`} x={x - 9} y={y - 4} width={18} height={8} fill={ui.paper} stroke={ui.ink} strokeWidth="1.4" transform={`rotate(${a} ${x} ${y})`} />
            ))}
          </Block>
          <Arrow x1={110} x2={138} />
          {/* instrumentation amplifier with its gain resistor */}
          <Block x={138} w={124} title="INA126" sub={`gain ${g.toFixed(1)}`}>
            <OpAmp x={190} y={BY - 6} />
            <Resistor x1={210} y1={BY + 26} x2={256} y2={BY + 26} body={26} color={ui.accent} />
            <Label x={233} y={BY + 16} anchor="middle" size={10.5} color={ui.accent} weight={700}>RG</Label>
          </Block>
          <Arrow x1={262} x2={290} />
          <Block x={290} w={130} title="Filter, buffer" sub={`low-pass ${Math.round(FC)} Hz`}>
            <Wire pts={[[298, BY - 8], [306, BY - 8]]} />
            <Resistor x1={306} y1={BY - 8} x2={334} y2={BY - 8} body={20} />
            <Wire pts={[[334, BY - 8], [362, BY - 8]]} />
            <g stroke={ui.ink} strokeWidth="2.2">
              <line x1={342} y1={BY - 8} x2={342} y2={BY + 4} />
              <line x1={333} y1={BY + 4} x2={351} y2={BY + 4} strokeWidth="3" />
              <line x1={333} y1={BY + 10} x2={351} y2={BY + 10} strokeWidth="3" />
              <line x1={342} y1={BY + 10} x2={342} y2={BY + 20} />
            </g>
            <OpAmp x={392} y={BY + 8} />
          </Block>
          <Arrow x1={420} x2={448} />
          <Block x={448} w={86} title="ADC" sub={over ? 'over range!' : `${Math.round(fill * 100)} % of 1 V`}>
            <rect x={475} y={BY - 30} width={32} height={60} rx="4" fill={ui.paper} stroke={ui.ink2} />
            <rect x={475} y={BY + 30 - 60 * fill} width={32} height={60 * fill} rx="4" fill={over ? ui.bad : ui.ok} opacity="0.85" />
            <Label x={491} y={BY + 5} anchor="middle" size={11.5} color={ui.ink} weight={700}>{out.toFixed(2)}</Label>
          </Block>

          {/* knobs on the drawing */}
          <ValueKnob svgRef={svgRef} x={64} y={BY + 96} axis="x" length={88} value={sig} min={0} max={10} scale="linear" step={0.5} onChange={setSig} label="Sensor signal" valueText={`${sig.toFixed(1)} mV`} color={ui.blue} />
          <Label x={12} y={BY + 126} size={11.5} color={ui.blue} weight={700}>signal, 0 to 10 mV</Label>
          <ValueKnob svgRef={svgRef} x={200} y={BY + 96} axis="x" length={104} value={rg} options={RG_OPTIONS} onChange={setRg} label="Gain resistor RG" valueText={`${ohms(rg)}, gain ${g.toFixed(1)}`} />
          <Label x={200} y={BY + 126} anchor="middle" size={11.5} color={ui.accent} weight={700}>RG {ohms(rg)}</Label>
          <Label x={420} y={BY + 104} anchor="middle" size={11}>filter: 10 kΩ, 15 nF</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={errRef} width={EW} height={EH} label="Worst-case offset error at the ADC for the INA126 and an LM358B stage">
          <Label x={10} y={20} size={13} color={ui.ink} weight={700}>Worst-case offset at the ADC</Label>
          <Label x={10} y={38} size={11.5}>first-stage offset × gain, as a share of the 1 V range (bar ends at 50 %)</Label>
          <ErrorBar y={56} name="INA126" volts={VOS_INA * g} color={ui.ok} />
          <ErrorBar y={94} name="LM358B" volts={VOS_LM * g} color={ui.bad} />
        </SchematicSvg>
      </div>
    </FigureFrame>
  );
}
