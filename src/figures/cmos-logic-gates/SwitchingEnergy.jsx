import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { Capacitor, Ground, Label, Mosfet, SchematicSvg, ValueKnob, Wire } from '../electronics/schematic.jsx';
import { InputSwitch, KitStyle, ValueTag } from '../logic/circuitKit.jsx';
import { levelColor } from '../logic/circuitGeom.js';
import { CHIP, LOAD_C, cycleEnergy, dynamicPower, ledgerStep } from './gatesModel.js';

// An inverter driving its load capacitance. The learner clicks the input and drags the supply knob; a
// ledger counts where the energy of each transition goes. While the output holds, nothing flows.

const W = 480;
const H = 320;
const X = 250; // transistor drain/source line
const OUT_Y = 165;
const CAP_X = 404;
const fJ = (e) => `${(e * 1e15).toFixed(2)} fJ`;

function fresh(input, v) {
  const out = 1 - input;
  return { out, fromSupply: 0, heatP: 0, heatN: 0, stored: out ? cycleEnergy(LOAD_C, v) / 2 : 0, cycles: 0, last: null };
}

export default function SwitchingEnergy() {
  const svgRef = useRef(null);
  const [v, setV] = useState(0.8);
  const [input, setInput] = useState(0);
  const [ledger, setLedger] = useState(() => fresh(0, 0.8));
  const [flow, setFlow] = useState(null);

  useEffect(() => {
    if (!flow) return undefined;
    const t = setTimeout(() => setFlow(null), 1500);
    return () => clearTimeout(t);
  }, [flow]);

  const out = 1 - input;
  const e = cycleEnergy(LOAD_C, v);
  const chipW = dynamicPower({ c: LOAD_C, v, f: CHIP.f, alpha: CHIP.alpha, gates: CHIP.gates });
  const toggle = () => {
    const next = 1 - input;
    setInput(next);
    setLedger((l) => ledgerStep(l, next, LOAD_C, v));
    setFlow({ dir: next === 0 ? 'rise' : 'fall', key: Date.now() });
  };
  const changeV = (nv) => {
    const r = Math.round(nv * 100) / 100;
    setV(r);
    setLedger(fresh(input, r));
    setFlow(null);
  };

  const rising = flow?.dir === 'rise';
  const falling = flow?.dir === 'fall';
  const pOn = input === 0;
  const nOn = input === 1;
  const ink = ui.ink;
  const outC = levelColor(out);

  const event =
    ledger.last === 'rise'
      ? `Output rose: the supply gave ${fJ(e)} (C·V²). Half is now stored on C, half became heat in the P-MOSFET.`
      : ledger.last === 'fall'
        ? `Output fell: the ${fJ(e / 2)} stored on C became heat in the N-MOSFET. Nothing came from the supply.`
        : 'Click the input to switch the gate.';

  return (
    <FigureFrame
      title="Holding is free, switching costs C·V²"
      kind="interactive"
      hint="Click the input a few times and watch the energy count. Then drag the supply knob and try again."
      caption="While the output holds a value, one transistor is off and no path joins the supply to ground. Each time the output rises the supply delivers C·V²; half heats the P-MOSFET and half is stored on the load, which heats the N-MOSFET when the output falls. Lower the supply and the energy falls with its square."
      illustrative="ideal switches with no leakage and no brief both-on current; C = 1 fF is the chapter's round number, not a real process."
      description={`Inverter at VDD = ${v.toFixed(2)} V driving C = 1 fF. Input ${input}, output ${out}. Energy per charge-and-discharge cycle C·V² = ${fJ(e)}. Since the last reset: ${fJ(ledger.fromSupply)} from the supply, ${fJ(ledger.heatP)} heat in the P-MOSFET, ${fJ(ledger.heatN)} heat in the N-MOSFET, ${fJ(ledger.stored)} stored on C. A billion such gates switching on 10 % of cycles at 2 GHz would use ${chipW.toFixed(0)} W.`}
      controls={
        <>
          <Readout label="Energy per cycle, C·V²" value={fJ(e)} />
          <Readout label="10⁹ gates, α = 0.1, 2 GHz" value={`${chipW.toFixed(0)} W`} />
        </>
      }
    >
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="CMOS inverter charging and discharging its load capacitor">
        <KitStyle />
        {/* supply knob */}
        <Label x={40} y={34} anchor="middle" weight={800} color={ui.accent}>
          supply
        </Label>
        <ValueKnob
          svgRef={svgRef}
          x={40}
          y={150}
          length={190}
          axis="y"
          scale="linear"
          value={v}
          min={0.4}
          max={1.2}
          step={0.05}
          onChange={changeV}
          label="Supply voltage"
          valueText={`${v.toFixed(2)} volts`}
        />
        <Label x={58} y={154} weight={700} color={ui.ink}>
          {v.toFixed(2)} V
        </Label>

        {/* supply rail */}
        <line x1={X - 60} x2={X + 60} y1={36} y2={36} stroke={signal.high} strokeWidth="3" />
        <Label x={X + 66} y={41} weight={800} color={signal.high}>
          VDD
        </Label>
        <Wire pts={[[X, 36], [X, 62]]} color={rising ? ui.accent : ink} amps={rising ? 1e-3 : 0} />
        <Mosfet x={X - 20} y={96} type="p" lead={34} on={pOn ? 1 : 0} />
        <Label x={X + 10} y={100} weight={700} color={pOn ? ui.accent : ui.ink2}>
          P-MOSFET {pOn ? 'on' : 'off'}
        </Label>
        <Wire pts={[[X, 130], [X, OUT_Y], [CAP_X, OUT_Y], [CAP_X, OUT_Y + 26]]} color={rising || falling ? ui.accent : outC} amps={rising ? 1e-3 : falling ? -1e-3 : 0} />
        <Wire pts={[[X, OUT_Y], [X, 200]]} color={falling ? ui.accent : outC} amps={falling ? 1e-3 : 0} />
        <Mosfet x={X - 20} y={234} type="n" lead={34} on={nOn ? 1 : 0} />
        <Label x={X + 10} y={238} weight={700} color={nOn ? ui.accent : ui.ink2}>
          N-MOSFET {nOn ? 'on' : 'off'}
        </Label>
        <Wire pts={[[X, 268], [X, 280]]} color={falling ? ui.accent : ink} amps={falling ? 1e-3 : 0} />
        <Ground x={X} y={280} />

        {/* gates tied to the input */}
        <Wire pts={[[X - 54, 96], [X - 54, 234]]} color={levelColor(input)} />
        <Wire pts={[[150, OUT_Y], [X - 54, OUT_Y]]} color={levelColor(input)} />
        <circle cx={X - 54} cy={OUT_Y} r="3.6" fill={levelColor(input)} />
        <InputSwitch x={136} y={OUT_Y} value={input} label="in" name="Inverter input" onToggle={toggle} />

        {/* output and load */}
        <circle cx={X} cy={OUT_Y} r="3.6" fill={outC} />
        <ValueTag x={X + 36} y={OUT_Y - 16} value={out} size={18} />
        <Label x={X + 50} y={OUT_Y - 11} weight={800} color={ui.ink}>
          out
        </Label>
        <Capacitor x1={CAP_X} y1={OUT_Y + 26} x2={CAP_X} y2={OUT_Y + 76} />
        <Ground x={CAP_X} y={OUT_Y + 76} />
        <Label x={CAP_X} y={OUT_Y + 114} anchor="middle" weight={700} color={ui.ink}>
          load C = 1 fF
        </Label>
        {!flow && (
          <Label x={X + 10} y={OUT_Y + 26} size={11.5} weight={700} color={ui.ok}>
            holding: no current
          </Label>
        )}
      </SchematicSvg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">Energy count at {v.toFixed(2)} V</p>
        <p>
          From the supply <b className="fk-num">{fJ(ledger.fromSupply)}</b> · heat in P-MOSFET <b className="fk-num">{fJ(ledger.heatP)}</b> · heat in N-MOSFET{' '}
          <b className="fk-num">{fJ(ledger.heatN)}</b> · stored on C <b className="fk-num">{fJ(ledger.stored)}</b>
        </p>
        <p className="fk-panel__meta">{event}</p>
      </div>
    </FigureFrame>
  );
}
