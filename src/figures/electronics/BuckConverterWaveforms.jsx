import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Inductor, Battery, Ground, Dot, Switch, ValueKnob, Label, Sub, SchematicSvg, SplitStage } from './schematic.jsx';
import { BUCK, dutyCycle, buckPeriod } from './buckConverter.js';
import { volts } from './format.js';

// Aha: the output is just the AVERAGE of the switch node, so Vout = D × Vin. Drag the switch-off edge
// and the output follows; the inductor current ramps up while the switch is on and down while it is
// off, around an average equal to the load current.
const WC = 330;
const WP = 450;
const H = 450;
const P = { l: 62, r: 430 };
const TA = { t: 40, b: 120 }; // switch node
const TB = { t: 170, b: 290 }; // inductor current
const TC = { t: 340, b: 410 }; // output ripple
const PERIODS = 2;
const fmtA = (a) => `${a.toFixed(3)} A`;

export default function BuckConverterWaveforms() {
  const circuitRef = useRef(null);
  const plotRef = useRef(null);
  const [d, setD] = useState(dutyCycle(BUCK.vout, BUCK.vin));
  const [l, setL] = useState(BUCK.l);
  const [iout, setIout] = useState(BUCK.iout);
  const p = useMemo(() => buckPeriod({ ...BUCK, d, l, iout }, 240), [d, l, iout]);
  const { vout } = p;
  const T = p.T;
  const x = linear([0, PERIODS * T], [P.l, P.r]);
  const ya = linear([0, BUCK.vin], [TA.b, TA.t]);
  const yb = linear([0, 4.5], [TB.b, TB.t]);
  const yc = linear([-0.008, 0.008], [TC.b, TC.t]);
  const series = (ys, sy) => {
    const parts = [];
    for (let k = 0; k < PERIODS; k++) {
      p.t.forEach((t, j) => parts.push(`${parts.length ? 'L' : 'M'}${x(t + k * T).toFixed(1)},${sy(ys[j]).toFixed(1)}`));
    }
    return parts.join('');
  };
  const swPath = series(p.vsw, ya);
  const ilPath = series(p.il.map((i) => Math.max(0, i)), yb);
  const ripPath = series(p.ripple.map((v) => Math.max(-0.008, Math.min(0.008, v))), yc);
  const edgeX = x(d * T);
  const clampD = (v) => Math.min(0.92, Math.max(0.08, Math.round(v * 400) / 400));
  const tNs = (k) => `${Math.round((k * T) / 1e-9)} ns`;

  return (
    <FigureFrame
      title="Inside a buck converter: duty cycle, inductor current, ripple"
      kind="interactive"
      hint="Drag the orange edge of the switch-node pulse left and right. Then drag the inductor's knob and watch the ripple."
      caption="The switch connects the inductor to 12 V for a fraction D of each cycle, so the switch node is a pulse train whose average is D × 12 V, and the inductor and capacitor smooth it to that average. The inductor current ramps up while the switch is on and down while it is off; a bigger inductor gives a smaller ripple."
      illustrative="Ideal, lossless converter at a fixed 2.5 MHz in continuous conduction, with the chapter's 22 µF output capacitor and an assumed 5 mΩ ESR. A real controller adjusts D itself to hold 3.3 V."
      description={`Duty cycle ${(d * 100).toFixed(1)} % of a 400 ns period from 12 V, so the output is ${volts(vout)}. Inductor ${(l * 1e6).toFixed(1)} µH, load ${iout.toFixed(2)} A. Inductor current ripple ${fmtA(p.dI)} peak to peak, peak ${fmtA(p.peak)}. Output ripple ${(p.ripplePP * 1e3).toFixed(1)} mV peak to peak.${p.ccm ? '' : ' The load is below half the ripple, so a real converter would leave continuous conduction.'}`}
      controls={
        <>
          <Readout label="Duty cycle D" value={`${(d * 100).toFixed(1)} %`} />
          <Readout label="Output = D × 12 V" value={volts(vout)} />
          <Readout label="Inductor ripple" value={`${fmtA(p.dI)} p-p`} />
          <Readout label="Output ripple" value={`${(p.ripplePP * 1e3).toFixed(1)} mV p-p`} />
          <Button onClick={() => { setD(dutyCycle(BUCK.vout, BUCK.vin)); setL(BUCK.l); setIout(BUCK.iout); }}>The TPS62130 example</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={circuitRef} width={WC} height={H} inSplit label="Buck converter power stage">
          <Wire pts={[[40, 190], [40, 80], [86, 80]]} />
          <Switch x1={86} y={80} x2={130} closed />
          <Label x={108} y={58} anchor="middle" size={11} color={ui.ink2}>high-side switch</Label>
          <Wire pts={[[130, 80], [160, 80]]} />
          <Dot x={160} y={80} />
          <Label x={160} y={66} anchor="middle" size={12} color={ui.accent} weight={700}>SW</Label>
          <Wire pts={[[160, 80], [160, 180]]} />
          <g stroke={ui.ink} strokeWidth="2.2" strokeLinecap="round" fill={ui.paper}>
            <path d="M160,180 L148,206" />
            <circle cx="160" cy="180" r="3.5" />
            <circle cx="160" cy="214" r="3.5" />
          </g>
          <Label x={150} y={244} anchor="end" size={11} color={ui.ink2}>low-side</Label>
          <Label x={150} y={258} anchor="end" size={11} color={ui.ink2}>switch</Label>
          <Wire pts={[[160, 214], [160, 330]]} />
          <Inductor x1={160} y1={80} x2={250} y2={80} body={64} />
          <Label x={205} y={62} anchor="middle" size={13} color={ui.ink} weight={700}>L {(l * 1e6).toFixed(1)} µH</Label>
          <ValueKnob svgRef={circuitRef} x={205} y={104} axis="x" length={80} value={l} min={1e-6} max={10e-6} onChange={setL} label="Inductance" valueText={`${(l * 1e6).toFixed(1)} microhenries, ripple ${fmtA(p.dI)}`} />
          <Wire pts={[[250, 80], [300, 80], [300, 170]]} amps={iout} />
          <Dot x={250} y={80} />
          <Wire pts={[[250, 80], [250, 180]]} />
          <Capacitor x1={250} y1={180} x2={250} y2={210} plate={28} />
          <Wire pts={[[250, 210], [250, 330]]} />
          <Label x={232} y={200} anchor="end" size={11}>22 µF</Label>
          <Resistor x1={300} y1={170} x2={300} y2={250} body={46} />
          <Wire pts={[[300, 250], [300, 330], [40, 330], [40, 210]]} amps={iout} />
          <Battery x={40} y={200} />
          <Label x={50} y={240} size={13} color={ui.ink} weight={700}>12 V</Label>
          <Ground x={200} y={330} />
          <Label x={WC - 4} y={44} anchor="end" size={12} color={ui.ink} weight={700}>V<Sub>out</Sub></Label>
          <Label x={WC - 4} y={62} anchor="end" size={12} color={ui.accent} weight={700}>{volts(vout)}</Label>
          <Label x={WC / 2} y={382} anchor="middle" size={12} color={ui.ink} weight={700}>load current {iout.toFixed(2)} A</Label>
          <ValueKnob svgRef={circuitRef} x={WC / 2} y={404} axis="x" length={200} value={iout} min={0.25} max={3} scale="linear" step={0.05} onChange={setIout} label="Load current" valueText={`${iout.toFixed(2)} amps`} />
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="Switch node voltage, inductor current and output ripple against time">
          {Array.from({ length: PERIODS * 2 + 1 }, (_, k) => (
            <g key={k}>
              <line x1={x((k * T) / 2)} x2={x((k * T) / 2)} y1={TA.t - 8} y2={TC.b} stroke={ui.grid} />
              <Label x={x((k * T) / 2)} y={TC.b + 16} anchor="middle" size={10.5}>{tNs(k / 2)}</Label>
            </g>
          ))}
          <Label x={(P.l + P.r) / 2} y={TC.b + 34} anchor="middle" size={12}>time (one cycle = 400 ns at 2.5 MHz)</Label>

          {/* switch node */}
          <Label x={P.l} y={TA.t - 14} size={12} color={ui.ink} weight={700}>switch node (SW)</Label>
          {[0, 12].map((v) => (
            <Label key={v} x={P.l - 6} y={ya(v) + 4} anchor="end" size={10.5}>{v} V</Label>
          ))}
          <path d={swPath} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          <line x1={P.l} x2={P.r} y1={ya(vout)} y2={ya(vout)} stroke={ui.accent} strokeDasharray="6 4" strokeWidth="1.6" />
          <Label x={P.r} y={ya(vout) - 5} anchor="end" size={11} color={ui.accent} weight={700}>average {volts(vout)} = output</Label>
          <line x1={edgeX} x2={edgeX} y1={ya(BUCK.vin)} y2={ya(0)} stroke={ui.accent} strokeWidth="3" />
          <DragHandle
            svgRef={plotRef}
            x={edgeX}
            y={ya(BUCK.vin / 2)}
            axis="x"
            label="Switch-off edge (duty cycle)"
            valueText={`duty cycle ${(d * 100).toFixed(1)} percent, output ${volts(vout)}`}
            onDrag={(q) => setD(clampD(x.invert(q.x) / T))}
            onStep={(dir, big) => setD(clampD(d + dir * (big ? 0.05 : 0.005)))}
          />
          <Label x={(P.l + edgeX) / 2} y={TA.t + 14} anchor="middle" size={10.5} color={ui.ink}>on {(d * 100).toFixed(1)} %</Label>

          {/* inductor current */}
          <Label x={P.l} y={TB.t - 12} size={12} color={ui.ink} weight={700}>inductor current</Label>
          {[0, 1, 2, 3, 4].map((a) => (
            <g key={a}>
              <line x1={P.l} x2={P.r} y1={yb(a)} y2={yb(a)} stroke={ui.grid} />
              <Label x={P.l - 6} y={yb(a) + 4} anchor="end" size={10.5}>{a} A</Label>
            </g>
          ))}
          <line x1={P.l} x2={P.r} y1={yb(iout)} y2={yb(iout)} stroke={ui.blue} strokeDasharray="6 4" strokeWidth="1.4" />
          <Label x={P.r} y={yb(iout) + 15} anchor="end" size={11} color={ui.blue}>average = load current {iout.toFixed(2)} A</Label>
          <path d={ilPath} fill="none" stroke={ui.blue} strokeWidth="2.4" />
          <Label x={x(d * T) + 6} y={yb(Math.min(4.4, p.peak)) - 6} size={11} color={ui.blue} weight={700}>{fmtA(p.dI)} p-p</Label>
          {!p.ccm && (
            <Label x={(P.l + P.r) / 2} y={TB.b - 8} anchor="middle" size={11} color={ui.bad} weight={700}>
              load below half the ripple: a real converter leaves this mode here
            </Label>
          )}

          {/* output ripple */}
          <Label x={P.l} y={TC.t - 12} size={12} color={ui.ink} weight={700}>output ripple around {volts(vout)} (magnified)</Label>
          {[-0.008, 0, 0.008].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={P.r} y1={yc(v)} y2={yc(v)} stroke={ui.grid} />
              <Label x={P.l - 6} y={yc(v) + 4} anchor="end" size={10.5}>{v > 0 ? '+' : ''}{(v * 1e3).toFixed(0)} mV</Label>
            </g>
          ))}
          <path d={ripPath} fill="none" stroke={ui.ok} strokeWidth="2.2" />
          <Label x={P.r} y={TC.t - 12} anchor="end" size={11} color={ui.ok} weight={700}>{(p.ripplePP * 1e3).toFixed(1)} mV p-p</Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
