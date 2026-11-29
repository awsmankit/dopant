import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Mosfet, Ground, ValueKnob, Label, Sub, SchematicSvg, SplitStage } from '../electronics/schematic.jsx';
import { IRLZ44N, LOAD, gateDrive } from './switchModel.js';

// Aha: crossing the threshold (1 to 2 V) is not the same as being on. The datasheet only promises a
// resistance at 4, 5 and 10 V; between threshold and 4 V the part probably conducts, but nothing is
// guaranteed, so a 3.3 V pin is a gamble.
const WC = 250;
const WP = 420;
const H = 340;
const VMAX = 12;
const P = { l: 56, r: 400, t: 40, b: 270 };
const x = linear([0, VMAX], [P.l, P.r]);
const y = linear([0, 0.04], [P.b, P.t]);

const STATE = {
  off: { tone: 'ok', title: 'Off', text: 'Below 1.0 V every IRLZ44N is off: no channel, only leakage.' },
  edge: { tone: 'bad', title: 'At the threshold', text: 'Between 1.0 and 2.0 V some parts just begin to conduct (250 µA, the threshold test current) and others are still off. Nowhere near on for a 5 A load.' },
  unspecified: { tone: 'bad', title: 'Past threshold, but no promise', text: 'Every part has a channel here, and most will conduct well, but the datasheet gives no resistance below 4 V. You cannot design on "probably".' },
  on: { tone: 'ok', title: 'On, with a guaranteed resistance', text: '' },
};

const fmt = (v, d = 1) => `${v.toFixed(d)} V`;

export default function MosfetGateDrive() {
  const cRef = useRef(null);
  const pRef = useRef(null);
  const [vgs, setVgs] = useState(3.3);
  const g = gateDrive(vgs);
  const st = STATE[g.state];
  const on = g.state === 'on';
  const set = (v) => setVgs(Math.min(VMAX, Math.max(0, Math.round(v * 10) / 10)));
  const loadAmps = on ? LOAD.amps : 0;
  const spec = IRLZ44N.rdsSpec;
  // guaranteed resistance as steps: each test point's promise holds up to the next one
  const steps = spec.map((s, k) => ({ from: s.vgs, to: k + 1 < spec.length ? spec[k + 1].vgs : VMAX, rds: s.rds }));

  return (
    <FigureFrame
      title="Threshold is not on: what the IRLZ44N datasheet promises"
      kind="interactive"
      hint="Drag the gate voltage up from 0 V (on the circuit or along the plot) and watch when a resistance is actually promised."
      caption="The threshold (1 to 2 V) is where the channel just starts. A resistance is only guaranteed at 4 V and above, so this logic-level part is fine from a 5 V pin (0.025 Ω, 0.625 W at 5 A) but not specified from a 3.3 V one."
      illustrative="the plot shows only the datasheet's maximum values at 25 °C (measured at 21 to 25 A); between test points the promise of the next lower test voltage applies, because more gate voltage only lowers the resistance. Heating raises the resistance."
      description={`An IRLZ44N switches a 12 V, 2.4 Ω (5 A) load. Gate-source voltage ${fmt(vgs)}: ${st.title}.${on ? ` Guaranteed RDS(on) at most ${g.rds} Ω (tested at ${g.specAt} V), ${g.drop.toFixed(3)} V across the switch, ${g.loss.toFixed(3)} W of heat, a ${g.rise.toFixed(1)} °C rise with no heatsink.` : ''}`}
      controls={
        <>
          <Readout label="Gate voltage" value={fmt(vgs)} />
          <Readout label="RDS(on), guaranteed" value={on ? `${(g.rds * 1e3).toFixed(0)} mΩ` : g.state === 'off' ? 'off' : 'not specified'} tone={on ? 'good' : 'bad'} />
          <Readout label="Heat at 5 A" value={on ? `${g.loss.toFixed(3)} W` : '?'} />
          <Readout label="Rise, no heatsink" value={on ? `${g.rise.toFixed(1)} °C` : '?'} />
          <Button onClick={() => set(3.3)}>3.3 V pin</Button>
          <Button onClick={() => set(5)}>5 V pin</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={cRef} width={WC} height={H} inSplit label="Low-side IRLZ44N switching a 5 A load">
          <Label x={170} y={26} anchor="middle" size={13} color={ui.ink} weight={700}>+12 V</Label>
          <Wire pts={[[130, 36], [210, 36]]} />
          <Wire pts={[[170, 36], [170, 60]]} amps={loadAmps} />
          <Resistor x1={170} y1={60} x2={170} y2={140} body={50} />
          <Label x={186} y={96} size={12} color={ui.ink} weight={700}>load</Label>
          <Label x={186} y={112} size={11}>2.4 Ω, 5 A</Label>
          <Wire pts={[[170, 140], [170, 156]]} amps={loadAmps} />
          <Mosfet x={150} y={190} type="n" on={on ? 1 : g.state === 'unspecified' ? 0.5 : g.state === 'edge' ? 0.15 : 0} />
          <Label x={178} y={186} size={11.5} color={ui.ink} weight={700}>IRLZ44N</Label>
          <Wire pts={[[170, 224], [170, 290]]} amps={loadAmps} />
          <Ground x={170} y={290} />
          <Wire pts={[[60, 190], [120, 190]]} />
          <circle cx={60} cy={190} r="5" fill={ui.accent} stroke={ui.ink} strokeWidth="1.5" />
          <Label x={64} y={174} size={13} color={ui.accent} weight={700}>V<Sub>GS</Sub> {fmt(vgs)}</Label>
          <ValueKnob
            svgRef={cRef}
            x={40}
            y={250}
            length={110}
            value={vgs}
            min={0}
            max={VMAX}
            scale="linear"
            step={0.1}
            onChange={set}
            label="Gate-source voltage"
            valueText={`${fmt(vgs)}, ${st.title}`}
          />
          <Label x={58} y={240} size={10.5}>gate</Label>
          <Label x={58} y={254} size={10.5}>voltage</Label>
          <Label x={58} y={268} size={10.5}>(drag)</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={pRef} width={WP} height={H} inSplit label="Guaranteed on-resistance against gate voltage">
          <rect x={x(IRLZ44N.vthMin)} y={P.t} width={x(IRLZ44N.vthMax) - x(IRLZ44N.vthMin)} height={P.b - P.t} fill={ui.accent} opacity="0.13" />
          <rect x={x(IRLZ44N.vthMax)} y={P.t} width={x(spec[0].vgs) - x(IRLZ44N.vthMax)} height={P.b - P.t} fill={ui.bad} opacity="0.08" />
          <rect x={x(spec[0].vgs)} y={P.t} width={P.r - x(spec[0].vgs)} height={P.b - P.t} fill={ui.ok} opacity="0.09" />
          {[0, 10, 20, 30, 40].map((m) => (
            <g key={m}>
              <line x1={P.l} x2={P.r} y1={y(m / 1e3)} y2={y(m / 1e3)} stroke={ui.grid} />
              <Label x={P.l - 6} y={y(m / 1e3) + 4} anchor="end" size={10.5}>{m} mΩ</Label>
            </g>
          ))}
          {[0, 2, 4, 6, 8, 10, 12].map((v) => (
            <Label key={v} x={x(v)} y={P.b + 16} anchor="middle" size={10.5}>{v} V</Label>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 36} anchor="middle" size={11.5}>gate-source voltage V<Sub>GS</Sub></Label>
          <Label x={P.l} y={P.t - 12} size={11.5} color={ui.ink}>maximum R<Sub>DS(on)</Sub> the datasheet promises</Label>
          <Label x={x(1) + 3} y={P.b - 12} size={10.5} color={ui.accent} weight={700}>threshold 1 to 2 V</Label>
          <Label x={(x(2) + x(4)) / 2} y={P.t + 16} anchor="middle" size={10.5} color={ui.bad} weight={700}>no promise</Label>
          <Label x={x(8)} y={P.t + 16} anchor="middle" size={10.5} color={ui.ok} weight={700}>guaranteed</Label>
          {steps.map((s) => (
            <g key={s.from}>
              <line x1={x(s.from)} x2={x(s.to)} y1={y(s.rds)} y2={y(s.rds)} stroke={ui.ink} strokeWidth="2.4" />
              <circle cx={x(s.from)} cy={y(s.rds)} r="4.5" fill={ui.ink} />
              <Label x={s.to === VMAX ? x(s.to) : x(s.from) + 6} y={y(s.rds) + (s.to === VMAX ? 18 : -7)} anchor={s.to === VMAX ? 'end' : 'start'} size={10.5} color={ui.ink}>{(s.rds * 1e3).toFixed(0)} mΩ at {s.from} V</Label>
            </g>
          ))}
          <line x1={x(vgs)} x2={x(vgs)} y1={P.t} y2={P.b} stroke={ui.accent} strokeWidth="2" strokeDasharray="4 3" />
          <DragHandle
            svgRef={pRef}
            x={x(vgs)}
            y={on ? y(g.rds) : P.t + 44}
            axis="x"
            label="Gate-source voltage"
            valueText={`${fmt(vgs)}, ${st.title}`}
            onDrag={(p) => set(x.invert(Math.min(P.r, Math.max(P.l, p.x))))}
            onStep={(dir, big) => set(vgs + dir * (big ? 1 : 0.1))}
          />
          {!on && (
            <Label x={x(vgs) + (vgs > 8 ? -16 : 16)} y={P.t + 48} anchor={vgs > 8 ? 'end' : 'start'} size={11.5} color={ui.bad} weight={700}>
              {g.state === 'off' ? 'off' : 'no promised value'}
            </Label>
          )}
        </SchematicSvg>
      </SplitStage>
      <div className={`fk-panel fk-panel--${st.tone}`} aria-live="polite">
        <p className="fk-panel__title">{fmt(vgs)}: {st.title}</p>
        <p>
          {on
            ? `At most ${(g.rds * 1e3).toFixed(0)} mΩ (tested at ${g.specAt} V). At 5 A that is ${g.drop.toFixed(3)} V across the switch and ${g.loss.toFixed(3)} W of heat: a ${g.rise.toFixed(1)} °C rise with no heatsink (62 °C/W).`
            : st.text}
        </p>
      </div>
    </FigureFrame>
  );
}
