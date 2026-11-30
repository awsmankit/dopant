import { useRef, useState } from 'react';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { SchematicSvg, Label, Wire, Resistor, Diode, Ground, Dot, CurrentArrow, ValueKnob } from '../electronics/schematic.jsx';
import { PARTS, RESISTOR, resistorSrc, PART_CREDIT } from '../kit/parts/index.js';
import { PartArt, Lead, LedGlowDef } from '../kit/parts/Part.jsx';
import { colorBands } from '../../sim/resistors.js';
import { UNO, LED_VF, LED_RESISTORS, ledCurrent, pinCurrentZone, fmtMa, fmtOhm } from './mcuModel.js';

// Pin 8 driven HIGH feeds a series resistor and a red LED. Drag the resistor's knob: the current gauge
// on the right shows where it sits against Arduino's 20 mA recommendation and the 40 mA absolute maximum.

const WIDE = { W: 670, H: 352 };
const NARROW = { W: 420, H: 470 };
const HG = { left: 40, right: 390, top: 374, h: 26 }; // horizontal gauge on phones
const Y = 112; // signal wire
const G = { x: 520, top: 44, bottom: 244, maxA: 0.05 };
const gy = (a) => G.bottom - (Math.min(a, G.maxA) / G.maxA) * (G.bottom - G.top);
const ZONE = {
  ok: { tone: 'good', text: 'Within the 20 mA recommended per pin.' },
  over: { tone: 'bad', text: 'Above the 20 mA recommendation. Do not design here.' },
  damage: { tone: 'bad', text: 'Above the 40 mA absolute maximum: the pin may be damaged.' },
};

// The same two parts as they look on the bench: the resistor's bands spell its value, and the LED
// glows with the current. Fritzing artwork (see kit/parts).
const R_PPI = 210;
const LED = PARTS.led5mmRed;
const L_PPI = 130;
const BENCH = { x: 30, y: 296 };

function BenchParts({ ohms, glow }) {
  const bands = colorBands(ohms);
  const k = R_PPI / RESISTOR.perInch;
  const rw = RESISTOR.width * k;
  const lk = L_PPI / LED.perInch;
  const anode = [BENCH.x + rw + 8, BENCH.y];
  const legTop = BENCH.y - 9;
  const dome = [anode[0] + (LED.pins.anode[0] - LED.dome[0]) * lk, legTop - (LED.height - LED.dome[1]) * lk];
  const cathodeX = anode[0] + (LED.pins.anode[0] - LED.pins.cathode[0]) * lk;
  return (
    <g aria-hidden="true">
      <Label x={cathodeX + 26} y={BENCH.y - 22} size={11} weight={700} color={ui.ink}>on the bench</Label>
      <Label x={cathodeX + 26} y={BENCH.y - 6} size={11} color={ui.ink2}>{`bands: ${bands.map((b) => b.name).join(', ')}`}</Label>
      <Lead d={`M${BENCH.x + rw - 3},${BENCH.y} L${anode[0]},${BENCH.y}`} w={2.2} />
      <PartArt part={RESISTOR} src={resistorSrc(bands.map((b) => b.hex))} ppi={R_PPI} at={[BENCH.x, BENCH.y]} anchor={[0, RESISTOR.pins[0][1]]} />
      <Lead d={`M${anode[0]},${legTop} L${anode[0]},${BENCH.y}`} w={2.2} />
      <Lead d={`M${cathodeX},${legTop} L${cathodeX},${BENCH.y + 8}`} w={2.2} />
      <PartArt part={LED} ppi={L_PPI} at={[anode[0], legTop]} anchor={[LED.pins.anode[0], LED.height]} flip />
      {glow > 0.02 && <circle cx={dome[0]} cy={dome[1]} r={10 + 22 * glow} fill="url(#lpc-glow)" opacity={0.3 + 0.7 * glow} />}
    </g>
  );
}

export default function LedPinCurrent() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const { W, H } = narrow ? NARROW : WIDE;
  const [r, setR] = useState(330);
  const gx = (a) => HG.left + (Math.min(a, G.maxA) / G.maxA) * (HG.right - HG.left);
  const i = ledCurrent(r);
  const zone = pinCurrentZone(i);
  const pR = i * (UNO.vcc - LED_VF);
  const glow = Math.min(1, i / UNO.pinRecommendedA);
  const markColor = zone === 'ok' ? ui.ok : ui.bad;

  return (
    <FigureFrame
      title="How much current a pin can give an LED"
      kind="interactive"
      hint="Drag the orange knob under the resistor to change its value."
      caption="The resistor sets the current: (5 V − 2 V) ÷ R. Arduino recommends at most 20 mA per pin. The 40 mA in the datasheet is the absolute maximum, a damage limit, not a target."
      illustrative={`the red LED is treated as a fixed 2 V drop, and the pin's own resistance (at most about 40 Ω) is ignored, as in a first calculation. ${PART_CREDIT}`}
      description={`Pin 8 at 5 V drives a ${fmtOhm(r)} resistor and a red LED to ground. Current ${fmtMa(i)}. ${ZONE[zone].text}`}
      controls={
        <>
          <Readout label="Resistor" value={fmtOhm(r)} />
          <Readout label="Current" value={fmtMa(i)} tone={ZONE[zone].tone} />
          <Readout label="Resistor power" value={`${(pR * 1000).toFixed(0)} mW`} />
          <Button onClick={() => setR(330)}>330 Ω</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A pin driving a resistor and LED, with a current gauge">
        <defs>
          <LedGlowDef id="lpc-glow" />
        </defs>
        <BenchParts ohms={r} glow={glow} />
        {/* the chip and its output driver */}
        <rect x="16" y="40" width="140" height="150" rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
        <Label x={86} y={64} anchor="middle" size={13} weight={700} color={ui.ink}>ATmega328P</Label>
        <Label x={86} y={170} anchor="middle" size={11}>digitalWrite(8, HIGH)</Label>
        <Wire pts={[[60, 84], [60, 96], [110, 96], [110, Y]]} color={signal.high} />
        <Label x={52} y={82} anchor="end" size={12} color={signal.high} weight={700}>5 V</Label>
        <Wire pts={[[110, Y], [156, Y]]} amps={i} />
        <Label x={150} y={Y - 10} anchor="end" size={12} weight={700} color={ui.ink}>pin 8</Label>
        <Dot x={156} y={Y} r={5} />

        <Wire pts={[[156, Y], [200, Y]]} amps={i} />
        <Resistor x1={200} y1={Y} x2={300} y2={Y} body={60} highlight />
        <Label x={250} y={Y - 18} anchor="middle" size={13} weight={700} color={ui.ink}>{fmtOhm(r)}</Label>
        <ValueKnob
          svgRef={svgRef}
          x={250}
          y={Y + 38}
          axis="x"
          length={170}
          value={r}
          options={LED_RESISTORS}
          onChange={setR}
          label="Series resistor"
          valueText={`${fmtOhm(r)}, ${fmtMa(i)}`}
        />
        <Label x={168} y={Y + 64} size={11}>68 Ω</Label>
        <Label x={334} y={Y + 64} anchor="end" size={11}>1 kΩ</Label>
        <Wire pts={[[300, Y], [380, Y], [380, 140]]} amps={i} />
        <Diode x1={380} y1={140} x2={380} y2={208} led glow={glow} />
        <Label x={362} y={204} anchor="end" size={12}>red LED, 2 V</Label>
        <Wire pts={[[380, 208], [380, 226]]} amps={i} />
        <Ground x={380} y={226} />
        <CurrentArrow x1={330} y1={Y - 14} x2={362} y2={Y - 14} />
        <Label x={346} y={Y - 22} anchor="middle" size={12} color={ui.accent} weight={700}>{fmtMa(i)}</Label>

        {narrow ? (
          <>
        {/* current gauge, horizontal on phones */}
        <Label x={HG.left} y={HG.top - 30} size={12} weight={700} color={ui.ink}>pin current (mA)</Label>
        <rect x={HG.left} y={HG.top} width={gx(UNO.pinRecommendedA) - HG.left} height={HG.h} fill={ui.ok} opacity="0.25" />
        <rect x={gx(UNO.pinRecommendedA)} y={HG.top} width={gx(UNO.pinAbsMaxA) - gx(UNO.pinRecommendedA)} height={HG.h} fill="#e9a23b" opacity="0.35" />
        <rect x={gx(UNO.pinAbsMaxA)} y={HG.top} width={HG.right - gx(UNO.pinAbsMaxA)} height={HG.h} fill={ui.bad} opacity="0.3" />
        <rect x={HG.left} y={HG.top} width={HG.right - HG.left} height={HG.h} fill="none" stroke={ui.ink} strokeWidth="1.5" />
        <rect x={HG.left} y={HG.top + 7} width={gx(i) - HG.left} height={HG.h - 14} fill={markColor} />
        {[0, 0.01, 0.02, 0.03, 0.04, 0.05].map((a) => (
          <Label key={a} x={gx(a)} y={HG.top + HG.h + 16} anchor="middle" size={11}>{a * 1000}</Label>
        ))}
        <line x1={gx(UNO.pinRecommendedA)} x2={gx(UNO.pinRecommendedA)} y1={HG.top - 8} y2={HG.top + HG.h} stroke={ui.ok} strokeWidth="2.5" />
        <Label x={gx(UNO.pinRecommendedA)} y={HG.top - 12} anchor="middle" size={11} color={ui.ok} weight={700}>20 recommended</Label>
        <line x1={gx(UNO.pinAbsMaxA)} x2={gx(UNO.pinAbsMaxA)} y1={HG.top - 8} y2={HG.top + HG.h} stroke={ui.bad} strokeWidth="2.5" />
        <Label x={gx(UNO.pinAbsMaxA) + 4} y={HG.top - 12} anchor="middle" size={11} color={ui.bad} weight={700}>40 abs. max</Label>
          </>
        ) : (
          <>
        {/* current gauge */}
        <Label x={G.x + 18} y={G.top - 18} anchor="middle" size={12} weight={700} color={ui.ink}>pin current</Label>
        <rect x={G.x} y={gy(UNO.pinRecommendedA)} width="36" height={G.bottom - gy(UNO.pinRecommendedA)} fill={ui.ok} opacity="0.25" />
        <rect x={G.x} y={gy(UNO.pinAbsMaxA)} width="36" height={gy(UNO.pinRecommendedA) - gy(UNO.pinAbsMaxA)} fill="#e9a23b" opacity="0.35" />
        <rect x={G.x} y={G.top} width="36" height={gy(UNO.pinAbsMaxA) - G.top} fill={ui.bad} opacity="0.3" />
        <rect x={G.x} y={G.top} width="36" height={G.bottom - G.top} fill="none" stroke={ui.ink} strokeWidth="1.5" />
        <rect x={G.x + 8} y={gy(i)} width="20" height={G.bottom - gy(i)} fill={markColor} />
        {[0, 0.01, 0.02, 0.03, 0.04, 0.05].map((a) => (
          <Label key={a} x={G.x - 6} y={gy(a) + 4} anchor="end" size={11}>{a * 1000}</Label>
        ))}
        <Label x={G.x - 6} y={G.bottom + 18} anchor="end" size={11}>mA</Label>
        <line x1={G.x} x2={G.x + 44} y1={gy(UNO.pinRecommendedA)} y2={gy(UNO.pinRecommendedA)} stroke={ui.ok} strokeWidth="2.5" />
        <Label x={G.x + 48} y={gy(UNO.pinRecommendedA) - 2} size={11} color={ui.ok} weight={700}>20 mA</Label>
        <Label x={G.x + 48} y={gy(UNO.pinRecommendedA) + 12} size={11} color={ui.ok}>recommended</Label>
        <line x1={G.x} x2={G.x + 44} y1={gy(UNO.pinAbsMaxA)} y2={gy(UNO.pinAbsMaxA)} stroke={ui.bad} strokeWidth="2.5" />
        <Label x={G.x + 48} y={gy(UNO.pinAbsMaxA) - 2} size={11} color={ui.bad} weight={700}>40 mA</Label>
        <Label x={G.x + 48} y={gy(UNO.pinAbsMaxA) + 12} size={11} color={ui.bad}>abs. max</Label>
          </>
        )}
        <Label x={20} y={H - 16} size={12} color={zone === 'ok' ? ui.ok : ui.bad} weight={700}>{ZONE[zone].text}</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
