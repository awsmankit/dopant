import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Npn, Ground, ValueKnob, Label, Sub, SchematicSvg, SplitStage, CurrentArrow } from './schematic.jsx';
import { SWITCH, IB_RANGE, IB_SERIES, FAMILY_IB, VCE_SAT_LIMIT, outputCurve, operatingPoint, baseCurrentForVce } from './bjtSwitch.js';
import { amps, volts, watts } from './format.js';

// Aha: the 240 Ω coil fixes the load line; the base current only chooses where on it the transistor
// sits. Too little base current parks it in the active region with volts across it, heating up and
// starving the coil. Drive it hard (forced gain 10) and it slides into the saturation corner.
const WC = 250;
const WP = 470;
const H = 380;
const P = { l: 60, r: 440, t: 26, b: 318 };
const x = linear([0, 12], [P.l, P.r]);
const y = linear([0, 0.06], [P.b, P.t]);
const pathOf = (pts) => pts.map(([v, i], k) => `${k ? 'L' : 'M'}${x(v).toFixed(1)},${y(Math.min(0.06, i)).toFixed(1)}`).join('');

const REGION_TEXT = {
  cutoff: 'Cutoff: no base current, the switch is off.',
  active: 'Active: the collector current is about gain × IB, and the transistor has volts across it, so it heats up.',
  saturation: 'Saturation: the transistor is a closed switch with a small VCE; the coil sets the current.',
};

export default function BjtOutputCharacteristics() {
  const circuitRef = useRef(null);
  const plotRef = useRef(null);
  const [ib, setIb] = useState(100e-6);
  const op = operatingPoint(ib);
  const family = useMemo(
    () =>
      FAMILY_IB.map((b) => {
        const pts = outputCurve(b);
        return { ib: b, d: pathOf(pts), end: pts[pts.length - 1][1] };
      }),
    [],
  );
  const tone = op.region === 'saturation' ? 'good' : op.region === 'active' ? 'bad' : undefined;
  const tag = op.region[0].toUpperCase() + op.region.slice(1);

  return (
    <FigureFrame
      title="Output curves of a 2N3904 and a relay's load line"
      kind="interactive"
      hint="Drag the orange dot along the load line, or turn up the base current knob, until the transistor saturates."
      caption="The 12 V supply and the 240 Ω coil fix the load line; the base current only picks where on it the transistor sits. With a weak drive it sits in the active region, dropping volts and wasting power. With IB = 5 mA (a forced gain of 10) it is pushed into the saturation corner: under 0.3 V across it and nearly the full 50 mA in the coil."
      illustrative="Curves are computed with the project's 2N3904 Gummel-Poon model (src/sim/dc.js) at 25 °C, without self-heating. A real part's gain can be anywhere in the datasheet's 100 to 300 range."
      description={`Plot of collector current, 0 to 60 mA, against collector-emitter voltage, 0 to 12 V, for base currents of 50 to 300 µA, with the 240 Ω load line from 12 V to 50 mA. At a base current of ${amps(ib)} the transistor is in ${op.region}: VCE ${volts(op.vce)}, IC ${amps(op.ic)}, ${watts(op.power)} dissipated in the transistor.`}
      controls={
        <>
          <Readout label="Region" value={tag} tone={tone} />
          <Readout label="IC (coil current)" value={amps(op.ic)} />
          <Readout label="VCE" value={volts(op.vce)} />
          <Readout label="Heat in transistor" value={watts(op.power)} tone={op.power > 0.05 ? 'bad' : undefined} />
          <Button onClick={() => setIb(5e-3)}>Forced gain 10 (5 mA)</Button>
          <Button onClick={() => setIb(100e-6)}>Weak drive (100 µA)</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={circuitRef} width={WC} height={H} inSplit label="Relay coil switched by an NPN transistor">
          <Label x={160} y={30} anchor="middle" size={14} color={ui.ink} weight={700}>+12 V</Label>
          <Wire pts={[[110, 40], [210, 40]]} />
          <Wire pts={[[160, 40], [160, 64]]} amps={op.ic} />
          <Resistor x1={160} y1={64} x2={160} y2={150} body={56} />
          <Label x={178} y={100} size={13} color={ui.ink} weight={700}>relay coil</Label>
          <Label x={178} y={118} size={13} color={ui.ink}>240 Ω</Label>
          <Wire pts={[[160, 150], [160, 186]]} amps={op.ic} />
          <Npn x={138} y={220} />
          <Wire pts={[[160, 254], [160, 300]]} amps={op.ic} />
          <Ground x={160} y={300} />
          <Label x={186} y={206} size={12} color={ui.ink}>2N3904</Label>
          <Label x={186} y={232} size={13} color={ui.accent} weight={700}>V<Sub>CE</Sub> {volts(op.vce)}</Label>
          <Label x={150} y={170} anchor="end" size={13} color={ui.accent} weight={700}>I<Sub>C</Sub> {amps(op.ic)}</Label>
          {/* base drive */}
          <Wire pts={[[40, 220], [112, 220]]} amps={ib} />
          <CurrentArrow x1={60} y1={206} x2={98} y2={206} width={1.8} />
          <Label x={22} y={196} size={13} color={ui.accent} weight={700}>I<Sub>B</Sub> {amps(ib)}</Label>
          <ValueKnob
            svgRef={circuitRef}
            x={30}
            y={290}
            length={110}
            value={ib}
            min={IB_RANGE.min}
            max={IB_RANGE.max}
            series={IB_SERIES}
            onChange={setIb}
            label="Base current"
            valueText={`${amps(ib)}, ${op.region}`}
          />
          <Label x={48} y={250} size={11}>base current</Label>
          <Label x={48} y={264} size={11}>(log knob)</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="Collector current against collector-emitter voltage">
          {/* regions */}
          <rect x={P.l} y={P.t} width={x(VCE_SAT_LIMIT) - P.l} height={P.b - P.t} fill={ui.ok} opacity="0.13" />
          <rect x={P.l} y={y(0.0015)} width={P.r - P.l} height={P.b - y(0.0015)} fill={ui.ink2} opacity="0.15" />
          {[0, 10, 20, 30, 40, 50, 60].map((m) => (
            <g key={m}>
              <line x1={P.l} x2={P.r} y1={y(m / 1e3)} y2={y(m / 1e3)} stroke={ui.grid} />
              <Label x={P.l - 8} y={y(m / 1e3) + 4} anchor="end" size={11}>{m} mA</Label>
            </g>
          ))}
          {[0, 2, 4, 6, 8, 10, 12].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={P.t} y2={P.b} stroke={ui.grid} />
              <Label x={x(v)} y={P.b + 16} anchor="middle" size={11}>{v} V</Label>
            </g>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 38} anchor="middle" size={12}>
            collector-emitter voltage V<Sub>CE</Sub>
          </Label>
          {family.map((f) => (
            <g key={f.ib}>
              <path d={f.d} fill="none" stroke={ui.ink} strokeWidth="1.5" opacity="0.6" />
              <Label x={P.r - 2} y={y(Math.min(0.06, f.end)) - 5} anchor="end" size={10.5}>
                {f.ib === FAMILY_IB[FAMILY_IB.length - 1] ? `IB = ${amps(f.ib)}` : amps(f.ib)}
              </Label>
            </g>
          ))}
          <Label x={x(VCE_SAT_LIMIT) + 6} y={P.t + 12} size={11} color={ui.ok} weight={700}>← saturation (V<Sub>CE</Sub> under 0.3 V)</Label>
          <Label x={x(9)} y={y(0.0015) - 6} anchor="middle" size={11} color={ui.ink2} weight={700}>cutoff (IB = 0)</Label>
          <Label x={x(8.5)} y={y(0.0525)} anchor="middle" size={11} color={ui.ink2} weight={700}>active region (the flat part)</Label>

          {/* load line: 12 V across the coil when the transistor is off, 50 mA when it is a short */}
          <line x1={x(SWITCH.vcc)} y1={y(0)} x2={x(0)} y2={y(SWITCH.vcc / SWITCH.rl)} stroke={ui.blue} strokeWidth="2.6" />
          <Label x={x(4.2)} y={y(0.036) - 6} size={11.5} color={ui.blue} weight={700}>240 Ω load line</Label>
          <line x1={x(op.vce)} x2={x(op.vce)} y1={y(op.ic)} y2={P.b} stroke={ui.accent} strokeDasharray="3 3" />
          <DragHandle
            svgRef={plotRef}
            x={x(op.vce)}
            y={y(op.ic)}
            axis="x"
            label="Operating point on the load line"
            valueText={`VCE ${volts(op.vce)}, IC ${amps(op.ic)}, ${op.region}`}
            onDrag={(p) => setIb(baseCurrentForVce(Math.min(11.95, Math.max(0.12, x.invert(p.x)))))}
            onStep={(dir, big) => setIb(Math.min(IB_RANGE.max, Math.max(IB_RANGE.min / 10, ib * (dir > 0 ? (big ? 2 : 1.15) : big ? 0.5 : 1 / 1.15))))}
          />
          <Label x={x(op.vce) + (op.vce < 6 ? 14 : -14)} y={y(op.ic) + (op.vce < 1 ? 26 : -14)} anchor={op.vce < 6 ? 'start' : 'end'} size={12.5} color={ui.accent} weight={700}>
            {tag}: {watts(op.power)} heat
          </Label>
        </SchematicSvg>
      </SplitStage>
      <p className="fk-hint" style={{ padding: '0 16px 10px' }} aria-live="polite">{REGION_TEXT[op.region]}</p>
    </FigureFrame>
  );
}
