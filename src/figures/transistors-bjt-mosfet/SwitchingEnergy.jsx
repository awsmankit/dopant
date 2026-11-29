import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, signal } from '../kit/theme.js';
import { Wire, Mosfet, Capacitor, Ground, Dot, ValueKnob, Label, Sub, SchematicSvg, SplitStage } from '../electronics/schematic.jsx';
import { CHIP, energyPerCycle, transition, dynamicPower } from './switchModel.js';

// Aha: every rise of the output pulls C·V² from the supply; half heats the PMOS straight away, the
// other half sits on the capacitor until the fall dumps it into the NMOS. Nothing comes back, and the
// cost goes with the SQUARE of the voltage, which is why chip voltages keep falling.
const WC = 310;
const WP = 380;
const H = 360;
const V = { min: 0.4, max: 1.2 };
const P = { l: 56, r: 360, t: 40, b: 290 };
const x = linear([V.min, V.max], [P.l, P.r]);
const y = linear([0, 1.5], [P.b, P.t]); // fJ
const fj = (e) => `${(e * 1e15).toPrecision(3)} fJ`;

export default function SwitchingEnergy() {
  const cRef = useRef(null);
  const pRef = useRef(null);
  const [vdd, setVdd] = useState(CHIP.vRef);
  const [vinHigh, setVinHigh] = useState(true); // output starts low
  const [last, setLast] = useState(null);
  const e = energyPerCycle(CHIP.c, vdd);
  const ratio = e / energyPerCycle(CHIP.c, CHIP.vRef);
  const power = dynamicPower({ ...CHIP, v: vdd });
  const outHigh = !vinHigh;
  const setV = (v) => {
    setVdd(Math.min(V.max, Math.max(V.min, Math.round(v * 20) / 20)));
    setLast(null);
  };
  const flip = () => {
    const rising = vinHigh; // input falls, so the output rises
    setVinHigh(!vinHigh);
    setLast({ rising, ...transition(rising, CHIP.c, vdd) });
  };

  const curve = [];
  for (let v = V.min; v <= V.max + 1e-9; v += 0.02) curve.push(`${curve.length ? 'L' : 'M'}${x(v).toFixed(1)},${y(energyPerCycle(CHIP.c, v) * 1e15).toFixed(1)}`);

  return (
    <FigureFrame
      title="Every switch costs C V²"
      kind="interactive"
      hint="Click the input to flip the inverter and see where the energy goes, then drag the supply voltage down (on the rail knob or the curve)."
      caption="Each time the output rises, the supply gives C V²: half heats the PMOS at once, half waits on the capacitor and heats the NMOS when the output falls. At 0.6 V instead of 0.8 V each cycle costs 56 % as much."
      illustrative="1 fF per node, 10⁹ nodes switching with activity 0.1 at 1 GHz are assumed values to show the scale, not any real chip."
      description={`An inverter driving a 1 fF load from a ${vdd.toFixed(2)} V supply. Energy per cycle C V² = ${fj(e)}, ${(ratio * 100).toFixed(0)} % of the value at 0.8 V. Ten to the nine such nodes at activity 0.1 and 1 GHz would use ${power.toPrecision(3)} W.`}
      controls={
        <>
          <Readout label="Energy per cycle, C V²" value={fj(e)} />
          <Readout label="Compared with 0.8 V" value={`${(ratio * 100).toFixed(0)} %`} tone={ratio < 1 ? 'good' : ratio > 1 ? 'bad' : undefined} />
          <Readout label="10⁹ nodes, α 0.1, 1 GHz" value={`${power.toPrecision(3)} W`} />
          <Button onClick={() => setV(0.8)}>0.8 V</Button>
          <Button onClick={() => setV(0.6)}>0.6 V</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={cRef} width={WC} height={H} inSplit label="CMOS inverter charging a load capacitor">
          <Label x={150} y={28} anchor="middle" size={13} color={ui.accent} weight={700}>V<Sub>DD</Sub> {vdd.toFixed(2)} V</Label>
          <Label x={240} y={70} anchor="middle" size={10.5}>supply (drag)</Label>
          <Wire pts={[[110, 40], [190, 40]]} />
          <Wire pts={[[150, 40], [150, 76]]} amps={last?.rising ? 1e-3 : 0} />
          <Mosfet x={130} y={110} type="p" on={outHigh ? 1 : 0} />
          <Label x={176} y={104} size={11.5} color={ui.ink} weight={700}>PMOS</Label>
          <Wire pts={[[150, 144], [150, 196]]} amps={last?.rising ? 1e-3 : 0} />
          <Mosfet x={130} y={230} type="n" on={outHigh ? 0 : 1} />
          <Label x={176} y={250} size={11.5} color={ui.ink} weight={700}>NMOS</Label>
          <Wire pts={[[150, 264], [150, 300]]} amps={last && !last.rising ? 1e-3 : 0} />
          <Ground x={150} y={300} />
          {/* gates tied to the input */}
          <Wire pts={[[100, 110], [80, 110], [80, 230], [100, 230]]} />
          <Wire pts={[[48, 170], [80, 170]]} />
          <Dot x={80} y={170} />
          <g
            role="button"
            tabIndex={0}
            aria-label={`Input, now ${vinHigh ? 'high' : 'low'}. Click to flip it.`}
            aria-pressed={vinHigh}
            onClick={flip}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                flip();
              }
            }}
            style={{ cursor: 'pointer' }}
            className="fk-hit"
          >
            <rect x={8} y={150} width={42} height={40} rx={7} fill={vinHigh ? signal.high : signal.low} stroke={ui.ink} strokeWidth="1.6" />
            <text x={29} y={175} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{vinHigh ? '1' : '0'}</text>
          </g>
          <Label x={8} y={142} size={11} color={ui.accent} weight={700}>input (click)</Label>
          {/* output and load */}
          <Dot x={150} y={170} />
          <Wire pts={[[150, 170], [232, 170], [232, 230]]} amps={last ? (last.rising ? 1e-3 : -1e-3) : 0} />
          <Capacitor x1={232} y1={230} x2={232} y2={258} plate={26} />
          <Wire pts={[[232, 258], [232, 300]]} />
          <Ground x={232} y={300} />
          <Label x={248} y={250} size={11}>C<Sub>L</Sub> 1 fF</Label>
          <circle cx={232} cy={170} r="6" fill={outHigh ? signal.high : signal.low} stroke={ui.ink} strokeWidth="1.5" />
          <Label x={238} y={158} anchor="end" size={11.5} color={ui.ink} weight={700}>out {outHigh ? vdd.toFixed(2) : '0'} V</Label>
          <ValueKnob
            svgRef={cRef}
            x={240}
            y={40}
            length={84}
            axis="x"
            value={vdd}
            min={V.min}
            max={V.max}
            scale="linear"
            step={0.05}
            onChange={setV}
            label="Supply voltage"
            valueText={`${vdd.toFixed(2)} V, ${fj(e)} per cycle`}
          />
        </SchematicSvg>

        <SchematicSvg svgRef={pRef} width={WP} height={H} inSplit label="Energy per cycle against supply voltage">
          {[0, 0.5, 1, 1.5].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={P.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
              <Label x={P.l - 6} y={y(v) + 4} anchor="end" size={10.5}>{v} fJ</Label>
            </g>
          ))}
          {[0.4, 0.6, 0.8, 1.0, 1.2].map((v) => (
            <Label key={v} x={x(v)} y={P.b + 16} anchor="middle" size={10.5}>{v.toFixed(1)} V</Label>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 36} anchor="middle" size={11.5}>supply voltage V<Sub>DD</Sub></Label>
          <Label x={P.l} y={P.t - 14} size={11.5} color={ui.ink}>energy per cycle, C V<tspan fontSize="0.72em" dy="-0.4em">2</tspan><tspan dy="0.4em">, for 1 fF</tspan></Label>
          <line x1={x(CHIP.vRef)} x2={x(CHIP.vRef)} y1={y(0.64)} y2={P.b} stroke={ui.ink2} strokeDasharray="3 3" />
          <path d={curve.join('')} fill="none" stroke={ui.blue} strokeWidth="2.6" />
          <line x1={x(vdd)} x2={x(vdd)} y1={y(e * 1e15)} y2={P.b} stroke={ui.accent} strokeDasharray="4 3" />
          <DragHandle
            svgRef={pRef}
            x={x(vdd)}
            y={y(e * 1e15)}
            axis="x"
            label="Supply voltage"
            valueText={`${vdd.toFixed(2)} V, ${fj(e)} per cycle`}
            onDrag={(p) => setV(x.invert(Math.min(P.r, Math.max(P.l, p.x))))}
            onStep={(dir, big) => setV(vdd + dir * (big ? 0.2 : 0.05))}
          />
          <Label x={x(vdd) + (vdd > 0.9 ? -12 : 12)} y={y(e * 1e15) - 10} anchor={vdd > 0.9 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>{fj(e)}</Label>
        </SchematicSvg>
      </SplitStage>
      <div className="fk-panel" aria-live="polite">
        {last ? (
          last.rising ? (
            <>
              <p className="fk-panel__title">Output rose: the supply gave {fj(last.fromSupply)}</p>
              <p>{fj(last.stored)} is now stored on the capacitor and {fj(last.heatP)} became heat in the PMOS. Click the input again.</p>
            </>
          ) : (
            <>
              <p className="fk-panel__title">Output fell: the supply gave nothing</p>
              <p>The {fj(last.heatN)} stored on the capacitor became heat in the NMOS. Over a full cycle all {fj(e)} ends as heat.</p>
            </>
          )
        ) : (
          <>
            <p className="fk-panel__title">Click the input to switch the inverter</p>
            <p>Watch what one rise and one fall of the output cost at {vdd.toFixed(2)} V.</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
