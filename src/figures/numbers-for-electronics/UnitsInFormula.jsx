import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Battery, Label, Resistor, SchematicSvg, ValueKnob, Wire } from '../electronics/schematic.jsx';
import { R_STEPS, fmt, ohmsLawWorking, plainDecimal } from './numbersModel.js';

// A 9 V battery and one resistor. Drag the resistor's value along its scale; the working below shows
// the current three ways: in plain units, with the matching pair of prefixes, and the classic mix-up.

const V = 9;
const W = 440;
const H = 250;
const TOPY = 50;
const BOTY = 200;
const BX = 70;
const RX = 290;
const KX = 352;
const KLEN = 160;
const KY = (TOPY + BOTY) / 2;

const DECADE_LABELS = [
  [100, '100 Ω'],
  [1e3, '1 kΩ'],
  [10e3, '10 kΩ'],
  [100e3, '100 kΩ'],
  [1e6, '1 MΩ'],
];

export default function UnitsInFormula() {
  const svgRef = useRef(null);
  const [ohms, setOhms] = useState(1000);
  const w = ohmsLawWorking(V, ohms);
  const { pair } = w;
  const plainR = plainDecimal(ohms);
  const plainI = plainDecimal(w.amps, 3, 12);
  const mixUp = pair.iScale === 1 ? null : `${V} ÷ ${w.rInPair} = ${w.iInPair}, read as ${w.iInPair} A`;

  return (
    <FigureFrame
      title="Keep the units in matching pairs"
      kind="interactive"
      hint="1 kΩ gives 9 mA. Predict the current for 4.7 kΩ, then drag the orange knob beside the resistor to check."
      caption="Plain units always work. Matching pairs are quicker: volts ÷ kilohms gives milliamps, volts ÷ megohms gives microamps. Drop a prefix on one side only and the answer is wrong by 1,000 or more."
      description={`9 V across ${fmt(ohms, 'Ω')}: ${V} V ÷ ${plainR} Ω = ${plainI} A, or ${V} V ÷ ${w.rInPair} ${pair.rSym} = ${w.iInPair} ${pair.iSym}.`}
      controls={
        <div style={{ display: 'grid', gap: 8, width: '100%' }}>
          <div className="fk-panel" style={{ margin: 0 }}>
            <p className="fk-panel__meta">In plain units (always safe)</p>
            <p className="fk-num">
              {V} V ÷ {plainR} Ω = <strong>{plainI} A</strong>
            </p>
          </div>
          <div className="fk-panel fk-panel--ok" style={{ margin: 0 }}>
            <p className="fk-panel__meta">
              Matching pair: volts ÷ {pair.rSym === 'Ω' ? 'ohms' : pair.rSym === 'kΩ' ? 'kilohms' : 'megohms'} ={' '}
              {pair.iSym === 'A' ? 'amps' : pair.iSym === 'mA' ? 'milliamps' : 'microamps'}
            </p>
            <p className="fk-num">
              {V} V ÷ {w.rInPair} {pair.rSym} = <strong>{w.iInPair} {pair.iSym}</strong>
            </p>
          </div>
          {mixUp ? (
            <div className="fk-panel fk-panel--bad" style={{ margin: 0 }}>
              <p className="fk-panel__meta">The mix-up: prefix dropped, answer called amps</p>
              <p className="fk-num">
                {mixUp}: <strong>{w.mixUpFactor.toLocaleString('en-US')} times too big</strong>
              </p>
            </div>
          ) : (
            <div className="fk-panel" style={{ margin: 0 }}>
              <p className="fk-panel__meta">Below 1 kΩ there is no prefix to drop: plain ohms give plain amps.</p>
            </div>
          )}
        </div>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A 9 V battery and one resistor with a current meter">
        <Wire pts={[[BX, TOPY + 52], [BX, TOPY], [RX, TOPY], [RX, TOPY + 20]]} amps={w.amps} />
        <Wire pts={[[RX, BOTY - 20], [RX, BOTY], [BX, BOTY], [BX, TOPY + 70]]} amps={w.amps} />
        <Battery x={BX} y={TOPY + 61} />
        <Label x={BX - 24} y={TOPY + 66} anchor="end" size={15} color={ui.ink} weight={700}>
          9 V
        </Label>
        <Resistor x1={RX} y1={TOPY + 20} x2={RX} y2={BOTY - 20} body={80} highlight />
        <Label x={RX - 16} y={KY - 4} anchor="end" size={17} color={ui.accent} weight={800}>
          {fmt(ohms, 'Ω')}
        </Label>
        <Label x={RX - 16} y={KY + 15} anchor="end" size={12}>
          = {plainR} Ω
        </Label>
        {/* current meter */}
        <g>
          <rect x={150} y={TOPY - 19} width={96} height={38} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
          <Label x={198} y={TOPY + 6} anchor="middle" size={16} color={ui.ink} weight={800}>
            {fmt(w.amps, 'A')}
          </Label>
          <Label x={198} y={TOPY - 26} anchor="middle" size={11.5}>
            current meter
          </Label>
        </g>
        {/* value scale beside the resistor */}
        <ValueKnob
          svgRef={svgRef}
          x={KX}
          y={KY}
          length={KLEN}
          value={ohms}
          options={R_STEPS}
          onChange={setOhms}
          label="Resistor value"
          valueText={fmt(ohms, 'Ω')}
        />
        {DECADE_LABELS.map(([v, t]) => {
          const i = R_STEPS.indexOf(v);
          const y = KY + KLEN / 2 - (i / (R_STEPS.length - 1)) * KLEN;
          return (
            <Label key={v} x={KX + 18} y={y + 4} size={11.5}>
              {t}
            </Label>
          );
        })}
      </SchematicSvg>
    </FigureFrame>
  );
}
