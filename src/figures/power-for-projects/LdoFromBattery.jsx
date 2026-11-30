import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Battery, Dot, Label, SchematicSvg, ValueKnob, Wire } from '../electronics/schematic.jsx';
import { Chip } from './parts.jsx';
import { AP2112, ldo, SOURCES } from './powerProjectsModel.js';

// Aha: a linear regulator turns (Vin − Vout) × I into heat, so a full LiPo cell feeding 3.3 V wastes
// little, but USB at 5 V and a heavy load cooks a tiny regulator. From a nearly empty cell it cannot
// hold 3.3 V at all (dropout), and two cells in series are above what this part accepts.
const W = 640;
const H = 340;
const YT = 110; // top rail
const YB = 290; // ground
const LDO = { x: 236, y: 80, w: 120, h: 62 };
const LOAD = { x: 486, y: 150, w: 120, h: 84 };
const ty = linear([0, 200], [272, 164]); // thermometer

export default function LdoFromBattery() {
  const svgRef = useRef(null);
  const [src, setSrc] = useState('lipo1s');
  const [vIn, setVIn] = useState(SOURCES.lipo1s.start);
  const [i, setI] = useState(0.24);
  const s = SOURCES[src];
  const r = ldo(vIn, i);
  const pick = (k) => {
    setSrc(k);
    setVIn(SOURCES[k].start);
  };

  let verdict;
  if (r.tooHighIn) verdict = { tone: 'bad', title: 'Wrong part', text: `${vIn.toFixed(2)} V is above the AP2112's 6.0 V maximum input (6.5 V absolute maximum). Use a buck converter for a 2S pack.` };
  else if (r.tooHot) verdict = { tone: 'bad', title: 'Too hot', text: `${r.heat.toFixed(2)} W in a SOT-25 package (184 °C/W) is a ${Math.round(r.heat * AP2112.thetaJA)} °C rise: past the 150 °C limit. Draw less current, drop fewer volts, or use a buck converter.` };
  else if (!r.regulating) verdict = { tone: 'bad', title: 'Dropout', text: `The input is less than 3.3 V + ${(r.dropout * 1000).toFixed(0)} mV of dropout, so the output sags with the battery: ${r.vOut.toFixed(2)} V.` };
  else verdict = { tone: 'ok', title: 'Regulating', text: `Holding 3.30 V. It turns ${(vIn - 3.3).toFixed(2)} V × ${Math.round(i * 1000)} mA = ${r.heat.toFixed(2)} W into heat.` };

  return (
    <FigureFrame
      title="A linear regulator after a battery"
      hint="Click a power source, drag the battery's voltage knob, and drag the load current knob."
      caption="Heat = (Vin − Vout) × I. A full LiPo cell into a 3.3 V LDO wastes little; USB at 5 V with a heavy load overheats a tiny one; an almost empty cell is below 3.3 V plus the dropout; and two cells in series exceed this part's input limit."
      illustrative="an AP2112-3.3 LDO with typical data-sheet values: dropout grows in step with current (125 mV at 300 mA, 250 mV at 600 mA), 184 °C/W in the SOT-25 package with no copper to spread heat, 25 °C air."
      description={`${s.label} at ${vIn.toFixed(2)} V into an AP2112-3.3 feeding ${Math.round(i * 1000)} mA. Output ${r.vOut.toFixed(2)} V, heat ${r.heat.toFixed(2)} W, chip at about ${Math.round(r.tj)} °C. ${verdict.title}: ${verdict.text}`}
      controls={
        <>
          <Readout label="Output" value={`${r.vOut.toFixed(2)} V`} tone={r.regulating && !r.tooHighIn ? 'good' : 'bad'} />
          <Readout label="Heat in the regulator" value={`${r.heat.toFixed(2)} W`} />
          <Readout label="Chip temperature" value={`${Math.round(r.tj)} °C`} tone={r.tooHot ? 'bad' : undefined} />
          <Readout label="Efficiency" value={`${Math.round(r.efficiency * 100)} %`} />
          <div className={`fk-panel fk-panel--${verdict.tone}`} aria-live="polite">
            <p className="fk-panel__title">{verdict.title}</p>
            <p>{verdict.text}</p>
          </div>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A battery or USB supply feeding a 3.3 V linear regulator and a load">
        {Object.entries(SOURCES).map(([k, v], n) => (
          <Chip key={k} x={8 + n * 128} y={8} w={120} h={28} text={v.label} active={k === src} onClick={() => pick(k)} />
        ))}

        {/* source */}
        <Wire pts={[[110, YT], [110, 186]]} amps={i} />
        <Battery x={110} y={196} />
        <Wire pts={[[110, 206], [110, YB]]} />
        <Label x={136} y={186} size={13} color={ui.accent} weight={700}>{vIn.toFixed(2)} V</Label>
        <Label x={136} y={204} size={11}>{s.min === s.max ? 'fixed' : `${s.min}–${s.max} V`}</Label>
        {s.min !== s.max && (
          <ValueKnob svgRef={svgRef} x={50} y={200} length={130} value={vIn} min={s.min} max={s.max} scale="linear" step={0.05} onChange={setVIn} label="Battery voltage" valueText={`${vIn.toFixed(2)} V`} />
        )}

        {/* regulator */}
        <Wire pts={[[110, YT], [LDO.x, YT]]} amps={i} />
        <rect x={LDO.x} y={LDO.y} width={LDO.w} height={LDO.h} rx="6" fill={r.tooHot ? '#f3c7c0' : ui.paper} stroke={ui.ink} strokeWidth="2" />
        <Label x={LDO.x + LDO.w / 2} y={LDO.y + 24} anchor="middle" size={13} color={ui.ink} weight={700}>AP2112-3.3</Label>
        <Label x={LDO.x + LDO.w / 2} y={LDO.y + 44} anchor="middle" size={12} color={ui.bad} weight={700}>{r.heat.toFixed(2)} W heat</Label>
        <Wire pts={[[LDO.x + LDO.w / 2, LDO.y + LDO.h], [LDO.x + LDO.w / 2, YB]]} />
        <Label x={LDO.x - 4} y={YT - 8} anchor="end" size={11}>in</Label>

        {/* thermometer */}
        <rect x={330} y={ty(200)} width={14} height={ty(0) - ty(200)} rx="7" fill={ui.paper} stroke={ui.ink2} />
        <rect x={332} y={ty(Math.min(200, r.tj))} width={10} height={ty(0) - ty(Math.min(200, r.tj))} rx="5" fill={r.tooHot ? ui.bad : ui.accent} />
        <line x1={326} x2={348} y1={ty(150)} y2={ty(150)} stroke={ui.bad} strokeWidth="2" />
        <Label x={322} y={ty(150) + 4} anchor="end" size={11} color={ui.bad}>150 °C limit</Label>
        <Label x={352} y={ty(Math.min(200, r.tj)) + 5} size={13} color={r.tooHot ? ui.bad : ui.accent} weight={700}>{Math.round(r.tj)} °C</Label>
        {/* load */}
        <Wire pts={[[LDO.x + LDO.w, YT], [LOAD.x + 40, YT], [LOAD.x + 40, LOAD.y]]} amps={i} />
        <Label x={LDO.x + LDO.w + 8} y={YT - 8} size={13} color={r.regulating && !r.tooHighIn ? ui.ok : ui.bad} weight={700}>
          {r.vOut.toFixed(2)} V out
        </Label>
        <rect x={LOAD.x} y={LOAD.y} width={LOAD.w} height={LOAD.h} rx="6" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <Label x={LOAD.x + LOAD.w / 2} y={LOAD.y + 30} anchor="middle" size={13} color={ui.ink} weight={700}>ESP32 board</Label>
        <Label x={LOAD.x + LOAD.w / 2} y={LOAD.y + 52} anchor="middle" size={13} color={ui.accent} weight={700}>{Math.round(i * 1000)} mA</Label>
        <Wire pts={[[LOAD.x + 40, LOAD.y + LOAD.h], [LOAD.x + 40, YB], [110, YB]]} />
        <Dot x={LDO.x + LDO.w / 2} y={YB} />
        <ValueKnob svgRef={svgRef} x={LOAD.x - 26} y={LOAD.y + LOAD.h / 2 + 10} length={120} value={i} min={0} max={0.6} scale="linear" step={0.01} onChange={setI} label="Load current" valueText={`${Math.round(i * 1000)} mA`} />
        <Label x={LOAD.x - 26} y={LOAD.y - 64 + LOAD.h / 2} anchor="middle" size={10}>600 mA</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
