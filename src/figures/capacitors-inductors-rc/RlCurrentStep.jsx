import { useEffect, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Inductor, Battery, Ground, Dot, ValueKnob, Label, SchematicSvg, SplitStage } from '../electronics/schematic.jsx';
import { ohms, seconds, volts, amps } from '../electronics/format.js';
import { coilVoltage, inductorEnergy, rlCurrent, rlTau } from './capModel.js';

// Aha: an inductor will not let its current jump. Flip the switch and the current creeps toward
// V / R with the time constant τ = L / R, while the coil's voltage is what jumps instead. It is the
// capacitor's rule with voltage and current swapped.

const V = 5;
const WC = 360;
const WP = 360;
const H = 420;
const N_MAX = 6;
const PLAY_MS = 3000;
const P = { l: 54, r: 330 };
const xn = linear([0, N_MAX], [P.l, P.r]);
const henries = (l) => (l >= 1 ? `${Number(l.toPrecision(3))} H` : `${Number((l * 1e3).toPrecision(3))} mH`);
const energy = (e) => (e >= 1e-3 ? `${Number((e * 1e3).toPrecision(3))} mJ` : `${Number((e * 1e6).toPrecision(3))} µJ`);

// circuit geometry
const XB = 46;
const YT = 90;
const YB = 330;
const XS = 150;
const YA = 130;
const YD = 194;
const XP = 196;
const YP = 162;
const XL = 316;

export default function RlCurrentStep() {
  const svgRef = useRef(null);
  const plotRef = useRef(null);
  const reduced = useReducedMotion();
  const [l, setL] = useState(0.1); // the chapter's 100 mH
  const [r, setR] = useState(50); // and 50 Ω: τ = 2 ms
  const [on, setOn] = useState(true); // start with the finished switch-on curve on show
  const [run, setRun] = useState({ i0: 0, target: 1 });
  const [n, setN] = useState(N_MAX);
  const [opened, setOpened] = useState(false);
  const tau = rlTau(l, r);
  const iMax = V / r;
  // current is tracked as a fraction of V / R, so it stays put when R or L is dragged
  const frac = rlCurrent(n, run.i0, run.target);
  const i = frac * iMax;
  const vl = coilVoltage(on ? V : 0, i, r);
  const playing = n < N_MAX;

  useEffect(() => {
    if (n >= N_MAX || reduced) return undefined;
    const start = performance.now() - (n / N_MAX) * PLAY_MS;
    let raf = requestAnimationFrame(function tick(now) {
      const next = Math.min(N_MAX, ((now - start) / PLAY_MS) * N_MAX);
      setN(next);
      if (next < N_MAX) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
    // restart only when a new run begins
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, reduced]);

  const flip = () => {
    const next = !on;
    setOpened(false);
    setOn(next);
    setRun({ i0: frac, target: next ? 1 : 0 });
    setN(reduced ? N_MAX : 0);
  };

  // plots: current (top) and coil voltage (bottom), against time in τ
  const yi = linear([0, 1], [170, 50]);
  const yv = linear([-V, V], [370, 230]);
  const trace = (fn) => {
    const pts = [];
    for (let k = 0; k <= 240; k++) {
      const m = (N_MAX * k) / 240;
      if (m > n + 1e-9) break;
      pts.push(`${xn(m).toFixed(1)},${fn(m).toFixed(1)}`);
    }
    pts.push(`${xn(n).toFixed(1)},${fn(n).toFixed(1)}`);
    return pts.join(' ');
  };
  const iPath = useMemo(() => trace((m) => yi(rlCurrent(m, run.i0, run.target))), [run, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const vPath = useMemo(
    () => trace((m) => yv(coilVoltage(run.target ? V : 0, rlCurrent(m, run.i0, run.target), V))), // current in units of V / R
    [run, n], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const leverEnd = on ? [XS + 4, YA + 3] : [XS + 4, YD - 3];

  return (
    <FigureFrame
      title="An inductor will not let its current jump"
      kind="interactive"
      hint="Click the switch to connect the coil to 5 V, then click again. Drag L or R and watch τ change."
      caption={`The current creeps toward V / R with the time constant τ = L / R (here ${seconds(tau)}); it reaches 63 % after one τ. The coil's voltage jumps instead: V = L × (how fast I changes). It is the capacitor's rule with voltage and current swapped.`}
      description={`Circuit: a 5 V battery, a two-way switch that connects R and L either to the battery or to ground, R = ${ohms(r)}, L = ${henries(l)}, so τ = ${seconds(tau)} and the final current is ${amps(iMax)}. The switch is ${on ? 'on' : 'off'}; the current is ${amps(i)} and the coil voltage is ${volts(vl)}. Stored energy ½ L I² = ${energy(inductorEnergy(l, i))}.`}
      controls={
        <>
          <Readout label="τ = L / R" value={seconds(tau)} />
          <Readout label="Current" value={amps(i)} />
          <Readout label="Coil voltage" value={volts(vl)} />
          <Readout label="Energy ½ L I²" value={energy(inductorEnergy(l, i))} />
          <Button onClick={flip} primary>{on ? 'Switch off' : 'Switch on'}</Button>
          <Button onClick={() => setOpened(true)} disabled={!on || opened}>Just cut the wire</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={svgRef} width={WC} height={H} inSplit label="RL circuit with a two-way switch">
          <Wire pts={[[XB, 222], [XB, YT], [XS, YT], [XS, YA]]} amps={on && playing ? i : 0} />
          <Wire pts={[[XS, YD], [XS, YB]]} amps={!on && playing ? -i : 0} />
          <Wire pts={[[XP, YP], [206, YP]]} amps={playing ? i : 0} />
          <Resistor x1={206} y1={YP} x2={290} y2={YP} body={50} />
          <Wire pts={[[290, YP], [XL, YP], [XL, 200]]} amps={playing ? i : 0} />
          <Inductor x1={XL} y1={200} x2={XL} y2={280} body={60} loops={4} />
          <Wire pts={[[XL, 280], [XL, YB], [XB, YB], [XB, 238]]} amps={on && playing ? i : 0} />
          <Battery x={XB} y={230} />
          <Label x={XB - 22} y={262} anchor="middle" size={14} color={ui.ink} weight={700}>5 V</Label>
          <Ground x={230} y={YB} />
          <Dot x={XL} y={YP} />

          <g
            role="button"
            tabIndex={0}
            aria-label={`Switch, now ${on ? 'on' : 'off'}. Press to flip.`}
            onClick={flip}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                flip();
              }
            }}
            style={{ cursor: 'pointer' }}
            className="fk-drag"
          >
            <rect x={XS - 30} y={YA - 26} width={XP - XS + 46} height={YD - YA + 52} rx="12" fill={ui.accent} opacity="0.1" />
            <line x1={XP} y1={YP} x2={leverEnd[0]} y2={leverEnd[1]} stroke={ui.accent} strokeWidth="3.4" strokeLinecap="round" style={{ transition: reduced ? 'none' : 'all 150ms' }} />
            {[[XS, YA], [XS, YD], [XP, YP]].map(([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
            ))}
          </g>
          <Label x={XS - 8} y={YA - 8} anchor="end" size={12} color={on ? ui.accent : ui.ink2} weight={on ? 700 : 400}>on</Label>
          <Label x={XS - 8} y={YD + 18} anchor="end" size={12} color={!on ? ui.accent : ui.ink2} weight={!on ? 700 : 400}>off</Label>
          <Label x={XS + 10} y={YD + 42} size={12} color={ui.accent}>click the switch</Label>

          <Label x={248} y={YP - 20} anchor="middle" size={14} color={ui.ink} weight={700}>R {ohms(r)}</Label>
          <ValueKnob svgRef={svgRef} x={248} y={YP + 26} axis="x" length={80} value={r} min={10} max={1000} onChange={setR} label="Resistance R" valueText={`${ohms(r)}, tau ${seconds(rlTau(l, r))}`} />
          <Label x={XL - 22} y={300} anchor="end" size={14} color={ui.ink} weight={700}>L {henries(l)}</Label>
          <ValueKnob svgRef={svgRef} x={XL + 30} y={240} length={100} value={l} min={1e-3} max={1} onChange={setL} label="Inductance L" valueText={`${henries(l)}, tau ${seconds(rlTau(l, r))}`} />
          <Label x={WC / 2} y={H - 40} anchor="middle" size={15} color={ui.ink} weight={700}>
            τ = L / R = {henries(l)} / {ohms(r)} = {seconds(tau)}
          </Label>
          {opened && (
            <g>
              <rect x={14} y={14} width={WC - 28} height={58} rx="10" fill="#fbe7e2" stroke={ui.bad} strokeWidth="2" />
              <Label x={WC / 2} y={38} anchor="middle" size={13} color={ui.bad} weight={700}>Cut it, and the current has nowhere to go.</Label>
              <Label x={WC / 2} y={58} anchor="middle" size={12} color={ui.bad}>L × dI/dt becomes huge: a spark across the gap.</Label>
            </g>
          )}
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="Current and coil voltage against time">
          {[0, 0.5, 1].map((k) => (
            <g key={`i${k}`}>
              <line x1={P.l} x2={P.r} y1={yi(k)} y2={yi(k)} stroke={ui.grid} />
              <Label x={P.l - 6} y={yi(k) + 4} anchor="end" size={11}>{amps(k * iMax)}</Label>
            </g>
          ))}
          <line x1={P.l} x2={P.r} y1={yi(1 - Math.exp(-1))} y2={yi(1 - Math.exp(-1))} stroke={ui.ink2} strokeDasharray="5 4" />
          <Label x={P.r + 2} y={yi(1 - Math.exp(-1)) + 4} size={10.5}>63 %</Label>
          <Label x={P.l} y={34} size={12} color={ui.ink} weight={700}>current through the coil</Label>
          <polyline points={iPath} fill="none" stroke={ui.accent} strokeWidth="3" strokeLinejoin="round" />

          {[-5, 0, 5].map((k) => (
            <g key={`v${k}`}>
              <line x1={P.l} x2={P.r} y1={yv(k)} y2={yv(k)} stroke={k === 0 ? ui.ink2 : ui.grid} />
              <Label x={P.l - 6} y={yv(k) + 4} anchor="end" size={11}>{k} V</Label>
            </g>
          ))}
          <Label x={P.l} y={216} size={12} color={ui.ink} weight={700}>voltage across the coil</Label>
          <polyline points={vPath} fill="none" stroke={ui.blue} strokeWidth="3" strokeLinejoin="round" />

          {Array.from({ length: N_MAX + 1 }, (_, k) => (
            <g key={k}>
              <line x1={xn(k)} x2={xn(k)} y1={46} y2={374} stroke={ui.grid} strokeOpacity="0.6" />
              <Label x={xn(k)} y={390} anchor="middle" size={11} color={ui.ink}>{k ? `${k} τ` : '0'}</Label>
              {k > 0 && k % 2 === 0 && <Label x={xn(k)} y={405} anchor="middle" size={10.5} color={ui.accent}>{seconds(k * tau)}</Label>}
            </g>
          ))}
          <circle cx={xn(n)} cy={yi(frac)} r="4.5" fill={ui.accent} />
          <circle cx={xn(n)} cy={yv(vl)} r="4.5" fill={ui.blue} />
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
