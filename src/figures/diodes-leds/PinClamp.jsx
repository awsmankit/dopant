import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, SplitStage, Label, Wire, Diode, Resistor, Ground } from '../electronics/schematic.jsx';
import { PIN, clampPin } from './diodesModel.js';

// A chip pin with its two protection (clamp) diodes. The learner drags the voltage they drive on the
// ruler at the right. Inside the rails nothing happens; past a rail by one diode drop, a clamp diode
// conducts, holds the pin there and pours current into the supply. Aha: the clamp saves the chip from
// a spark, but the pin is already past its absolute maximum, so it is not a way to read 12 V.

const W = 470;
const H = 310;
const RX = 412; // ruler
const rs = linear([-3, 12], [H - 34, 34]);
const XS = 36; // source
const XP = 166; // pin pad
const XN = 204; // clamp node
const YM = 158;
const YV = 56;
const YG = 258;

const v1 = (v) => `${v.toFixed(1)} V`.replace('-', '−');
const ma = (a) => `${(Math.abs(a) * 1e3).toFixed(2)} mA`;

export default function PinClamp() {
  const svgRef = useRef(null);
  const [vin, setVin] = useState(3.3);
  const c = clampPin(vin);
  const clampV = (v) => Math.min(12, Math.max(-3, Math.round(v * 10) / 10));
  const flow = c.current; // amps; sign gives the direction along source → pin
  const top = c.diode === 'top';
  const bottom = c.diode === 'bottom';
  const verdict = c.inLimits ? 'inside the absolute maximum' : 'past the absolute maximum';

  return (
    <FigureFrame
      title="Clamp diodes guard every chip pin"
      kind="interactive"
      hint="Drag the orange dot on the voltage ruler above 5 V, then below 0 V, and watch a clamp diode switch on."
      caption={`Inside the chip, one diode runs from the pin to the supply and one from ground to the pin. Push the pin more than one diode drop past a rail and that diode conducts, steering the current into the rail. By then the pin is already past its ${v1(PIN.absMin)} to ${v1(c.absMax)} limit: the clamp is a last line of defence.`}
      illustrative={`a generic 5 V chip with the ATmega328P's pin limits. The clamps are drawn as two diodes that turn on at ${PIN.vf} V; real pad protection varies by chip. The 10 kΩ series resistor is an example value: without a resistor, nothing limits the clamp current.`}
      description={`You drive ${v1(vin)} through 10 kΩ. The pin sits at ${v1(c.pin)}, ${verdict}. ${c.diode ? `The ${top ? 'upper diode to the 5 V supply' : 'lower diode from ground'} conducts ${ma(c.current)}.` : 'Neither clamp diode conducts.'}`}
      controls={
        <>
          <Readout label="You drive" value={v1(vin)} />
          <Readout label="Pin sits at" value={v1(c.pin)} tone={c.inLimits ? 'good' : 'bad'} />
          <Readout label="Clamp current" value={c.diode ? ma(c.current) : '0 mA'} tone={c.diode ? 'bad' : undefined} />
          <Button onClick={() => setVin(3.3)}>3.3 V</Button>
          <Button onClick={() => setVin(12)}>12 V</Button>
        </>
      }
    >
      <SplitStage>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A chip pin with two clamp diodes, and a voltage ruler" inSplit>
        {/* chip outline */}
        <rect x={XP} y={24} width={178} height={H - 40} rx={10} fill={ui.page} fillOpacity="0.35" stroke={ui.ink2} strokeDasharray="6 4" />
        <Label x={XP + 89} y={H - 22} anchor="middle" size={12.5} color={ui.ink2}>inside the chip</Label>

        {/* source */}
        <circle cx={XS} cy={YM} r={18} fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
        <Label x={XS} y={YM - 3} anchor="middle" size={12} weight={800} color={ui.ink}>+</Label>
        <Label x={XS} y={YM + 12} anchor="middle" size={12} weight={800} color={ui.ink}>−</Label>
        <Label x={XS} y={YM - 30} anchor="middle" size={13} weight={800} color={ui.accent}>{v1(vin)}</Label>
        <line x1={XS} y1={YM + 18} x2={XS} y2={YG - 8} stroke={ui.ink} strokeWidth="2.2" />
        <Ground x={XS} y={YG - 8} />

        <Wire pts={[[XS + 18, YM], [70, YM]]} amps={flow} />
        <Resistor x1={70} y1={YM} x2={130} y2={YM} body={40} />
        <Label x={100} y={YM - 18} anchor="middle" size={12.5}>10 kΩ</Label>
        <Wire pts={[[130, YM], [XN, YM]]} amps={flow} />
        <rect x={XP - 9} y={YM - 9} width={18} height={18} fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <Label x={XP} y={YM + 30} anchor="middle" size={12.5} weight={700} color={ui.ink}>pin</Label>

        {/* clamps */}
        <Diode x1={XN} y1={YM} x2={XN} y2={YV + 30} size={24} color={top ? ui.bad : ui.ink} glow={top ? 0.7 : 0} glowColor={ui.bad} />
        <Wire pts={[[XN, YV + 30], [XN, YV]]} amps={top ? flow : 0} />
        <Diode x1={XN} y1={YG - 30} x2={XN} y2={YM} size={24} color={bottom ? ui.bad : ui.ink} glow={bottom ? 0.7 : 0} glowColor={ui.bad} />
        <Ground x={XN} y={YG - 30} />
        <line x1={XN - 34} x2={XN + 34} y1={YV} y2={YV} stroke={ui.ink} strokeWidth="3" />
        <Label x={XN} y={YV - 10} anchor="middle" size={12.5} weight={700} color={ui.ink}>supply, 5 V</Label>
        <Label x={XN + 18} y={(YM + YV + 30) / 2 + 4} size={12} color={top ? ui.bad : ui.ink2} weight={top ? 800 : 500}>to supply</Label>
        <Label x={XN + 18} y={(YM + YG - 30) / 2 + 4} size={12} color={bottom ? ui.bad : ui.ink2} weight={bottom ? 800 : 500}>to ground</Label>
        <circle cx={XN} cy={YM} r={3.6} fill={ui.ink} />

        {/* to the input transistors */}
        <line x1={XN} y1={YM} x2={XN + 70} y2={YM} stroke={ui.ink} strokeWidth="2.2" />
        <rect x={XN + 70} y={YM - 15} width={54} height={30} rx={6} fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
        <Label x={XN + 97} y={YM + 5} anchor="middle" size={11.5} color={ui.ink}>inputs</Label>

        {/* voltage ruler */}
        <rect x={RX - 7} y={rs(c.absMax)} width={14} height={rs(PIN.absMin) - rs(c.absMax)} rx={4} fill={ui.ok} opacity="0.25" />
        <line x1={RX} x2={RX} y1={rs(12)} y2={rs(-3)} stroke={ui.ink2} strokeWidth="1.5" />
        {[-2, 0, 2, 4, 6, 8, 10, 12].map((v) => (
          <g key={v}>
            <line x1={RX - 4} x2={RX + 4} y1={rs(v)} y2={rs(v)} stroke={ui.ink2} />
            <Label x={RX + 12} y={rs(v) + 4} size={11.5}>{`${v} V`.replace('-', '−')}</Label>
          </g>
        ))}
        <Label x={RX + 12} y={rs(1) + 4} size={10.5} color={ui.ok} weight={700}>safe</Label>
        <path d={`M${RX - 22},${rs(c.pin)} l-8,-6 v12Z`} fill={c.inLimits ? ui.ok : ui.bad} />
        <Label x={RX - 34} y={rs(c.pin) + 4} anchor="end" size={12} weight={700} color={c.inLimits ? ui.ok : ui.bad}>pin</Label>
        <DragHandle
          svgRef={svgRef}
          x={RX}
          y={rs(vin)}
          axis="y"
          label="Voltage you drive into the pin"
          valueText={`${v1(vin)}; pin at ${v1(c.pin)}`}
          onDrag={({ y }) => setVin(clampV(rs.invert(y)))}
          onStep={(dir, big) => setVin((v) => clampV(v + dir * (big ? 1 : 0.1)))}
        />
      </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
