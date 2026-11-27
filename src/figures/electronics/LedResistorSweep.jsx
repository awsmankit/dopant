import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Diode, Battery, Ground, ValueKnob, Label, Sub, SchematicSvg, SplitStage, CurrentArrow } from './schematic.jsx';
import { E24 } from './eseries.js';
import { LEDS, LED_LIMIT, SUPPLIES, PRESETS, ledCurrent, currentSpread } from './ledSweep.js';
import { ohms, amps } from './format.js';

// Aha: the resistor only sees what is left after the LED takes its V_F. With little left over (3.3 V
// supply, blue LED) the line is steep and the part-to-part spread of V_F swings the current from
// 0 to 20 mA. With a few volts left over the line is shallow and every part gets nearly the same current.
const WC = 272;
const WP = 450;
const H = 370;
const P = { l: 58, r: 428, t: 34, b: 316 };
const VF_MIN = 1.5;
const VF_MAX = 4.5;
const I_MAX = 0.04;
const x = linear([VF_MIN, VF_MAX], [P.l, P.r]);
const y = linear([0, I_MAX], [P.b, P.t]);
const yClamp = (i) => y(Math.min(I_MAX, i));

// circuit geometry
const XB = 70;
const XR = 180;
const YT = 64;
const YB = 304;

export default function LedResistorSweep() {
  const circuitRef = useRef(null);
  const plotRef = useRef(null);
  const [ledKey, setLedKey] = useState('red');
  const [vs, setVs] = useState(5);
  const [r, setR] = useState(330);
  const [vf, setVf] = useState(LEDS.red.vfTyp);
  const led = LEDS[ledKey];
  const i = ledCurrent(vs, vf, r);
  const spread = currentSpread(vs, r, led);
  const over = i > LED_LIMIT;

  const choose = (p) => {
    setLedKey(p.led);
    setVs(p.vs);
    setR(p.r);
    setVf(LEDS[p.led].vfTyp);
  };
  const setLed = (k) => {
    setLedKey(k);
    setVf(LEDS[k].vfTyp);
  };
  const clampVf = (v) => Math.min(VF_MAX, Math.max(VF_MIN, Math.round(v * 100) / 100));

  // the load line I = (Vs - V_F) / R, drawn across the plot and clipped at the top
  const linePts = [];
  for (let k = 0; k <= 60; k++) {
    const v = VF_MIN + ((VF_MAX - VF_MIN) * k) / 60;
    const cur = ledCurrent(vs, v, r);
    if (cur <= I_MAX) linePts.push(`${linePts.length ? 'L' : 'M'}${x(v).toFixed(1)},${y(cur).toFixed(1)}`);
  }

  return (
    <FigureFrame
      title="Why an LED needs a few volts across its resistor"
      kind="interactive"
      hint="Drag the dot along the line to try LEDs with different forward voltages. Then press preset B and drag the supply knob up."
      caption="The LED takes its forward voltage VF, and the resistor sets the current from what is left: I = (supply − VF) / R. VF varies from part to part, so with little voltage left for the resistor the current swings wildly; with a few volts left it barely moves."
      description={`${led.label}, VF typical ${led.vfTyp} V and maximum ${led.vfMax} V, on a ${vs} V supply through ${ohms(r)}. At the selected VF of ${vf.toFixed(2)} V the current is ${amps(i)}. A typical part draws ${amps(spread.iTyp)} and a maximum-VF part ${amps(spread.iMax)}. The plot shows LED current from 0 to 40 mA against VF from 1.5 to 4.5 V, with the 30 mA DC limit marked.`}
      controls={
        <>
          <Segmented label="LED" value={ledKey} onChange={setLed} options={[{ value: 'red', label: 'Red' }, { value: 'blue', label: 'Blue' }]} />
          <Readout label="Current at this VF" value={amps(i)} tone={over ? 'bad' : undefined} />
          <Readout label="Typical part → worst-case part" value={`${amps(spread.iTyp)} → ${amps(spread.iMax)}`} tone={spread.iMax === 0 ? 'bad' : spread.ratio < 2 ? 'good' : undefined} />
          {PRESETS.map((p) => (
            <Button key={p.id} onClick={() => choose(p)}>{p.label}</Button>
          ))}
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={circuitRef} width={WC} height={H} inSplit label="LED circuit: supply, resistor and LED">
          <Wire pts={[[XB, 172], [XB, YT], [XR, YT], [XR, 80]]} amps={i} />
          <Resistor x1={XR} y1={80} x2={XR} y2={160} body={50} />
          <Wire pts={[[XR, 160], [XR, 176]]} amps={i} />
          <Diode x1={XR} y1={176} x2={XR} y2={240} led glow={Math.min(1, i / 0.02)} glowColor={led.color} />
          <Wire pts={[[XR, 240], [XR, YB], [XB, YB], [XB, 188]]} amps={i} />
          <Battery x={XB} y={180} />
          <Ground x={125} y={YB} />
          <CurrentArrow x1={104} y1={YT - 14} x2={146} y2={YT - 14} width={2} />
          <Label x={125} y={YT - 24} anchor="middle" size={13} color={over ? ui.bad : ui.accent} weight={700}>{amps(i)}</Label>
          <Label x={XB + 22} y={220} size={15} color={ui.ink} weight={700}>{vs} V</Label>
          <ValueKnob svgRef={circuitRef} x={28} y={180} length={130} value={vs} options={SUPPLIES} onChange={setVs} label="Supply voltage" valueText={`${vs} volts`} />
          <Label x={XR + 18} y={116} size={14} color={ui.ink} weight={700}>R</Label>
          <Label x={XR + 18} y={134} size={14} color={ui.ink}>{ohms(r)}</Label>
          <ValueKnob svgRef={circuitRef} x={XR - 34} y={120} length={96} value={r} min={10} max={10e3} series={E24} onChange={setR} label="Resistor" valueText={ohms(r)} />
          <Label x={XR + 30} y={206} size={14} color={led.color} weight={700}>LED</Label>
          <Label x={XR + 30} y={226} size={13} color={ui.ink}>V<Sub>F</Sub> {vf.toFixed(2)} V</Label>
          {over && <Label x={WC / 2} y={H - 14} anchor="middle" size={13} color={ui.bad} weight={700}>over the 30 mA limit</Label>}
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="LED current against forward voltage">
          {/* datasheet V_F ranges for both LEDs */}
          {Object.entries(LEDS).map(([k, l]) => (
            <g key={k} opacity={k === ledKey ? 1 : 0.45}>
              <rect x={x(l.vfTyp)} y={P.t} width={x(l.vfMax) - x(l.vfTyp)} height={P.b - P.t} fill={l.soft} opacity="0.45" />
              <line x1={x(l.vfTyp)} x2={x(l.vfTyp)} y1={P.t} y2={P.b} stroke={l.color} strokeDasharray="4 3" />
              <line x1={x(l.vfMax)} x2={x(l.vfMax)} y1={P.t} y2={P.b} stroke={l.color} strokeDasharray="4 3" />
              <Label x={(x(l.vfTyp) + x(l.vfMax)) / 2} y={P.t - 8} anchor="middle" size={11} color={l.color} weight={700}>
                {k} typ {l.vfTyp.toFixed(1)} … max {l.vfMax.toFixed(1)} V
              </Label>
            </g>
          ))}
          {[0, 10, 20, 30, 40].map((m) => (
            <g key={m}>
              <line x1={P.l} x2={P.r} y1={y(m / 1e3)} y2={y(m / 1e3)} stroke={ui.grid} />
              <Label x={P.l - 8} y={y(m / 1e3) + 4} anchor="end" size={11}>{m} mA</Label>
            </g>
          ))}
          {[1.5, 2, 2.5, 3, 3.5, 4, 4.5].map((v) => (
            <Label key={v} x={x(v)} y={P.b + 16} anchor="middle" size={11}>{v} V</Label>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 36} anchor="middle" size={12}>the LED's actual forward voltage, V<Sub>F</Sub></Label>
          <line x1={P.l} x2={P.r} y1={y(LED_LIMIT)} y2={y(LED_LIMIT)} stroke={ui.bad} strokeWidth="1.6" strokeDasharray="7 4" />
          <Label x={P.r - 4} y={y(LED_LIMIT) - 6} anchor="end" size={11} color={ui.bad}>30 mA DC limit</Label>

          {/* the current spread over this LED's datasheet range */}
          <line x1={P.l + 3} x2={P.l + 3} y1={yClamp(spread.iTyp)} y2={yClamp(spread.iMax)} stroke={led.color} strokeWidth="7" strokeLinecap="round" opacity="0.8" />
          <line x1={x(led.vfTyp)} x2={P.l} y1={yClamp(spread.iTyp)} y2={yClamp(spread.iTyp)} stroke={led.color} strokeDasharray="2 3" />
          <line x1={x(led.vfMax)} x2={P.l} y1={yClamp(spread.iMax)} y2={yClamp(spread.iMax)} stroke={led.color} strokeDasharray="2 3" />

          <path d={linePts.join('')} fill="none" stroke={ui.ink} strokeWidth="2.6" />
          <Label x={x(Math.min(vs, VF_MAX)) - 6} y={P.b - 24} anchor="end" size={11} color={ui.ink}>
            {vs > VF_MAX ? `line reaches 0 at ${vs} V →` : `0 mA at ${vs} V`}
          </Label>

          <line x1={x(vf)} x2={x(vf)} y1={yClamp(i)} y2={P.b} stroke={ui.accent} strokeWidth="1.5" />
          <DragHandle
            svgRef={plotRef}
            x={x(vf)}
            y={yClamp(i)}
            axis="x"
            label="LED forward voltage"
            valueText={`forward voltage ${vf.toFixed(2)} volts, current ${amps(i)}`}
            onDrag={(p) => setVf(clampVf(x.invert(p.x)))}
            onStep={(dir, big) => setVf(clampVf(vf + dir * (big ? 0.5 : 0.05)))}
          />
          <Label x={x(vf) + (vf > 3.6 ? -14 : 14)} y={Math.max(P.t + 14, yClamp(i) - 12)} anchor={vf > 3.6 ? 'end' : 'start'} size={13} color={over ? ui.bad : ui.accent} weight={700}>
            {amps(i)}{i >= I_MAX ? ' (off the chart)' : ''}
          </Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
