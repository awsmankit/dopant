import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Npn, Ground, Diode, Inductor, Dot, ValueKnob, Label, Sub, SchematicSvg, CurrentArrow } from '../electronics/schematic.jsx';
import { E24 } from '../electronics/eseries.js';
import { amps, ohms, watts } from '../electronics/format.js';
import { RELAY, baseDrive, baseNeeded, rbMax } from './switchModel.js';

// Aha: the base resistor sets a RANGE of base currents (weak pin and high VBE at one end, perfect pin
// and low VBE at the other). Pick it so even the bottom of the range is a tenth of the load current,
// and the top still stays inside what the pin may supply.
const W = 560;
const H = 410;
const RB = { min: 100, max: 22000 };
const G = { l: 60, r: 520, y: 362 }; // base-current gauge
const gx = log10([0.1e-3, 50e-3], [G.l, G.r]);

const STATUS = {
  saturated: { tone: 'ok', title: 'Saturated for every part', text: 'Even a weak pin and the highest VBE give at least 5 mA: a forced gain of 10 or less, which the datasheet says saturates the 2N3904.' },
  weak: { tone: 'bad', title: 'Not guaranteed', text: 'In the worst case the base gets less than a tenth of the load current. A high-gain part may still saturate; a low-gain one sits in the active region with volts across it, gets warm and starves the coil.' },
  overload: { tone: 'bad', title: 'Too much pin current', text: 'The transistor saturates, but a good pin and a low VBE would push more than the 20 mA the pin should supply.' },
};

// Two significant figures, as the chapter prints them (5.8 to 7.8 mA, 48.8 mA after rounding up halves).
const mA = (i) => `${Number((i * 1e3 + 1e-9).toPrecision(i >= 0.01 ? 3 : 2))} mA`;

export default function BjtSwitchSchematic() {
  const svgRef = useRef(null);
  const [rb, setRb] = useState(560);
  const d = baseDrive(rb);
  const st = STATUS[d.status];
  const ok = d.status === 'saturated';
  const coilFlow = d.status === 'weak' ? RELAY.vcc / RELAY.coil / 4 : RELAY.vcc / RELAY.coil;
  const icText = d.coilCurrent ? mA(d.coilCurrent) : 'depends on gain';

  return (
    <FigureFrame
      title="Size the base resistor for a forced gain of 10"
      kind="interactive"
      hint="Drag the orange knob under the base resistor and keep the base-current bar inside the green window."
      caption="The pin voltage and the base-emitter voltage both vary, so one resistor gives a range of base currents. With 560 Ω the range is 5.8 to 7.8 mA: always at least a tenth of the 50 mA coil current, and well under the pin's 20 mA."
      illustrative="worst cases from the datasheets: pin at least 4.2 V (ATmega328P at 20 mA, 85 °C), VBE(sat) 0.65 to 0.95 V and VCE(sat) at most 0.3 V (2N3904). The 10 kΩ pull-down's small current is ignored."
      description={`A 5 V microcontroller pin drives a 2N3904 through a ${ohms(rb)} base resistor; the collector switches a 12 V, 240 Ω relay coil with a 1N4007 flyback diode across it and a 10 kΩ pull-down on the base. Base current ${mA(d.ibMin)} to ${mA(d.ibMax)}; worst-case forced gain ${d.forcedGain.toFixed(1)}. ${st.title}.`}
      controls={
        <>
          <Readout label="Base resistor" value={ohms(rb)} />
          <Readout label="Base current" value={`${mA(d.ibMin)} to ${mA(d.ibMax)}`} tone={ok ? 'good' : 'bad'} />
          <Readout label="Worst forced gain" value={d.forcedGain.toFixed(1)} tone={d.forcedGain <= 10 ? 'good' : 'bad'} />
          <Readout label="Coil current" value={icText} />
          <Readout label="Heat in RB (max)" value={watts(d.resistorHeat)} />
          <Button onClick={() => setRb(560)}>560 Ω (the design)</Button>
          <Button onClick={() => setRb(22000)}>22 kΩ (too weak)</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Relay driver: a pin drives an NPN transistor through a base resistor">
        {/* pin */}
        <rect x={14} y={176} width={78} height={40} rx={6} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
        <Label x={53} y={193} anchor="middle" size={12} color={ui.ink} weight={700}>5 V pin</Label>
        <Label x={53} y={208} anchor="middle" size={10.5}>4.2 to 5 V</Label>
        <Wire pts={[[92, 196], [108, 196]]} amps={d.ibMax} />
        <Resistor x1={108} y1={196} x2={222} y2={196} body={54} highlight />
        <Label x={165} y={176} anchor="middle" size={13} color={ui.accent} weight={700}>R<Sub>B</Sub> {ohms(rb)}</Label>
        <Wire pts={[[222, 196], [254, 196]]} amps={d.ibMax} />
        <Dot x={238} y={196} />
        <CurrentArrow x1={226} y1={212} x2={252} y2={212} width={1.8} />
        <Label x={165} y={150} anchor="middle" size={12} color={ui.accent} weight={700}>I<Sub>B</Sub> {mA(d.ibMin)} to {mA(d.ibMax)}</Label>
        <ValueKnob
          svgRef={svgRef}
          x={165}
          y={238}
          axis="x"
          length={110}
          value={rb}
          min={RB.min}
          max={RB.max}
          series={E24}
          onChange={setRb}
          label="Base resistor"
          valueText={`${ohms(rb)}, base current ${mA(d.ibMin)} to ${mA(d.ibMax)}, ${st.title}`}
        />
        {/* pull-down */}
        <Wire pts={[[238, 196], [238, 250]]} />
        <Resistor x1={238} y1={250} x2={238} y2={306} body={36} />
        <Label x={226} y={290} anchor="end" size={10.5}>10 kΩ</Label>
        <Wire pts={[[238, 306], [238, 318]]} />
        <Ground x={238} y={318} />

        {/* transistor */}
        <Npn x={280} y={196} />
        <Label x={316} y={192} size={12} color={ui.ink} weight={700}>2N3904</Label>
        <Label x={316} y={208} size={11}>V<Sub>CE</Sub> {ok || d.status === 'overload' ? 'at most 0.3 V' : 'unknown'}</Label>
        <Wire pts={[[302, 230], [302, 318]]} amps={coilFlow} />
        <Ground x={302} y={318} />

        {/* coil and flyback diode */}
        <Label x={302} y={26} anchor="middle" size={13} color={ui.ink} weight={700}>+12 V</Label>
        <Wire pts={[[302, 36], [400, 36]]} />
        <Wire pts={[[302, 36], [302, 50]]} amps={coilFlow} />
        <Inductor x1={302} y1={50} x2={302} y2={126} body={60} />
        <Wire pts={[[302, 126], [302, 162]]} amps={coilFlow} />
        <Label x={290} y={80} anchor="end" size={12} color={ui.ink} weight={700}>relay coil</Label>
        <Label x={290} y={96} anchor="end" size={11}>240 Ω</Label>
        <Dot x={302} y={140} />
        <Wire pts={[[302, 140], [400, 140], [400, 126]]} />
        <Diode x1={400} y1={126} x2={400} y2={50} />
        <Wire pts={[[400, 50], [400, 36]]} />
        <Dot x={302} y={36} />
        <Label x={414} y={84} size={11.5} color={ui.ink} weight={700}>1N4007</Label>
        <Label x={414} y={99} size={11}>flyback diode</Label>
        <Label x={314} y={156} size={12} color={ui.accent} weight={700}>I<Sub>C</Sub> {icText}</Label>

        {/* base-current gauge */}
        <rect x={gx(baseNeeded())} y={G.y - 12} width={gx(RELAY.pinLimit) - gx(baseNeeded())} height={24} fill={ui.ok} opacity="0.16" />
        <line x1={G.l} x2={G.r} y1={G.y} y2={G.y} stroke={ui.grid} strokeWidth="2" />
        {[0.1e-3, 1e-3, 10e-3].map((v) => (
          <Label key={v} x={gx(v)} y={G.y + 28} anchor="middle" size={10.5}>{amps(v)}</Label>
        ))}
        <line x1={gx(baseNeeded())} x2={gx(baseNeeded())} y1={G.y - 16} y2={G.y + 14} stroke={ui.ok} strokeWidth="2" />
        <line x1={gx(RELAY.pinLimit)} x2={gx(RELAY.pinLimit)} y1={G.y - 16} y2={G.y + 14} stroke={ui.bad} strokeWidth="2" />
        <Label x={gx(baseNeeded()) - 4} y={G.y - 20} anchor="end" size={10.5} color={ui.ok} weight={700}>needs 5 mA</Label>
        <Label x={gx(RELAY.pinLimit) + 4} y={G.y - 20} size={10.5} color={ui.bad} weight={700}>pin 20 mA</Label>
        <Label x={G.l} y={G.y - 20} size={11} color={ui.ink} weight={700}>base current range</Label>
        <rect x={gx(d.ibMin)} y={G.y - 6} width={Math.max(3, gx(Math.min(d.ibMax, 50e-3)) - gx(d.ibMin))} height={12} rx={6} fill={ok ? ui.ok : ui.bad} />
      </SchematicSvg>
      <div className={`fk-panel fk-panel--${st.tone}`} aria-live="polite">
        <p className="fk-panel__title">{st.title}</p>
        <p>{st.text} The largest safe resistor is {ohms(rbMax())}; the design uses 560 Ω, the next E12 value below it.</p>
      </div>
    </FigureFrame>
  );
}
