import { useEffect, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Battery, Ground, Dot, ValueKnob, Label, SchematicSvg, SplitStage } from './schematic.jsx';
import { RC_DEFAULT, RC_LIMITS, timeConstant, stepResponse, fractionAfter, curvePoints, rcCurrent } from './rcModel.js';
import { ohms, farads, seconds, volts, amps } from './format.js';

// Aha: the curve always has the same shape. After one time constant τ = RC the capacitor has covered
// 63.2 % of the gap, after five 99.3 %. R and C only decide how long τ is in seconds: drag them and
// watch the time labels under the axis stretch, while the curve stays put.
const WC = 392; // circuit panel
const WP = 350; // plot panel
const H = 420;
const V = RC_DEFAULT.v;
const N_MAX = 6;
const PLAY_MS = 3200; // one run of 6 τ, slowed or sped up to this many milliseconds
const P = { l: 50, r: 298, t: 62, b: 326 };
const x = linear([0, N_MAX], [P.l, P.r]);
const y = linear([0, V], [P.b, P.t]);
const pathOf = (pts) => pts.map(([n, v], i) => `${i ? 'L' : 'M'}${x(n).toFixed(1)},${y(v).toFixed(1)}`).join('');

// Circuit geometry
const XB = 46;
const YT = 92;
const YB = 330;
const XS = 150; // switch contacts
const YA = 132; // charge contact
const YD = 196; // discharge contact
const XP = 196; // switch pivot
const YP = 164;
const XC = 320; // capacitor column

export default function RcChargePlot() {
  const svgRef = useRef(null);
  const plotRef = useRef(null);
  const reduced = useReducedMotion();
  const [r, setR] = useState(RC_DEFAULT.r);
  const [c, setC] = useState(RC_DEFAULT.c);
  const [charging, setCharging] = useState(false);
  const [run, setRun] = useState({ v0: 0, target: 0 });
  const [n, setN] = useState(N_MAX); // time elapsed in this run, in time constants
  const [probeN, setProbeN] = useState(1);
  const tau = timeConstant(r, c);
  const vc = stepResponse(n, run.v0, run.target, 1);
  const iNow = rcCurrent(run.target, vc, r);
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
    // restart the clock only when a new run begins
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, reduced]);

  const flip = () => {
    const nextCharging = !charging;
    setCharging(nextCharging);
    setRun({ v0: vc, target: nextCharging ? V : 0 });
    setN(reduced ? N_MAX : 0); // reduced motion: show the finished curve at once
  };

  const refCharge = useMemo(() => pathOf(curvePoints(0, V, N_MAX)), []);
  const refDischarge = useMemo(() => pathOf(curvePoints(V, 0, N_MAX)), []);
  const live = useMemo(() => {
    const pts = curvePoints(run.v0, run.target, N_MAX, 240).filter(([k]) => k <= n + 1e-9);
    pts.push([n, stepResponse(n, run.v0, run.target, 1)]);
    return pathOf(pts);
  }, [run, n]);

  // the draggable probe rides on the full curve for the switch's current position
  const probeOnCharge = charging || run.v0 === 0;
  const probeV = probeOnCharge ? stepResponse(probeN, 0, V, 1) : stepResponse(probeN, V, 0, 1);
  const probePct = fractionAfter(probeN) * 100;
  const clampN = (k) => Math.min(N_MAX, Math.max(0.05, Number(k.toFixed(2))));
  const leverEnd = charging ? [XS + 4, YA + 3] : [XS + 4, YD - 3];

  return (
    <FigureFrame
      title="Charging a capacitor through a resistor"
      kind="interactive"
      hint="Click the switch to charge, then click again to discharge. Drag R or C and watch the time labels stretch."
      caption={`The curve always has the same shape: after one time constant τ = R × C the capacitor has covered 63.2 % of the way, after five 99.3 %. R and C only set how long τ is. Here τ = ${seconds(tau)}.`}
      description={`Circuit: a 5 V battery, a switch that connects R either to the battery (charge) or to ground (discharge), R = ${ohms(r)} and C = ${farads(c)} to ground, so τ = ${seconds(tau)}. Plot of capacitor voltage against time from 0 to 6 τ: the charging curve reaches 3.16 V (63.2 %) at 1 τ and 4.97 V (99.3 %) at 5 τ; the discharging curve falls to 1.84 V at 1 τ. The switch is set to ${charging ? 'charge' : 'discharge'} and the capacitor is at ${volts(vc)}. The probe is at ${probeN.toFixed(2)} τ = ${seconds(probeN * tau)}, ${probePct.toFixed(1)} % of the way.`}
      controls={
        <>
          <Readout label="τ = R × C" value={seconds(tau)} />
          <Readout label="Capacitor" value={volts(vc)} />
          <Readout label="Current in R" value={amps(iNow)} />
          <Readout label={`Probe at ${probeN.toFixed(2)} τ`} value={`${seconds(probeN * tau)}, ${volts(probeV)}`} />
          <Button onClick={flip} primary>{charging ? 'Discharge' : 'Charge'}</Button>
        </>
      }
    >
      <SplitStage>
      <SchematicSvg svgRef={svgRef} width={WC} height={H} inSplit label="RC circuit with a switch">
        {/* ---------- circuit ---------- */}
        <Wire pts={[[XB, 222], [XB, YT], [XS, YT], [XS, YA]]} amps={charging && playing ? iNow : 0} />
        <Wire pts={[[XS, YD], [XS, YB]]} amps={!charging && playing ? -iNow : 0} />
        <Wire pts={[[XP, YP], [214, YP]]} amps={playing ? iNow : 0} />
        <Resistor x1={214} y1={YP} x2={300} y2={YP} body={52} />
        <Wire pts={[[300, YP], [XC, YP], [XC, 230]]} amps={playing ? iNow : 0} />
        <Capacitor x1={XC} y1={230} x2={XC} y2={262} plate={34} />
        <Wire pts={[[XC, 262], [XC, YB], [XB, YB], [XB, 238]]} amps={charging && playing ? iNow : 0} />
        <Battery x={XB} y={230} />
        <Label x={XB - 22} y={262} anchor="middle" size={14} color={ui.ink} weight={700}>5 V</Label>
        <Ground x={230} y={YB} />
        <Dot x={XC} y={YP} />

        {/* switch: a two-way lever, clickable and keyboard-operable */}
        <g
          role="button"
          tabIndex={0}
          aria-label={`Switch, now set to ${charging ? 'charge' : 'discharge'}. Press to flip.`}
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
          <circle className="fk-drag__focus" cx={XP - 22} cy={YP} r="40" fill="none" stroke={ui.accent} strokeWidth="2" />
        </g>
        <Label x={XS - 8} y={YA - 8} anchor="end" size={12} color={charging ? ui.accent : ui.ink2} weight={charging ? 700 : 400}>charge</Label>
        <Label x={XS - 8} y={YD + 18} anchor="end" size={12} color={!charging ? ui.accent : ui.ink2} weight={!charging ? 700 : 400}>discharge</Label>
        <Label x={XS + 10} y={YD + 42} size={12} color={ui.accent}>click the switch</Label>

        {/* part labels + knobs */}
        <Label x={257} y={YP - 20} anchor="middle" size={14} color={ui.ink} weight={700}>R {ohms(r)}</Label>
        <ValueKnob svgRef={svgRef} x={257} y={YP + 26} axis="x" length={88} value={r} min={RC_LIMITS.rMin} max={RC_LIMITS.rMax} onChange={setR} label="Resistance R" valueText={`${ohms(r)}, tau ${seconds(tau)}`} />
        <Label x={XC - 26} y={284} anchor="end" size={14} color={ui.ink} weight={700}>C {farads(c)}</Label>
        <ValueKnob svgRef={svgRef} x={XC + 38} y={252} length={110} value={c} min={RC_LIMITS.cMin} max={RC_LIMITS.cMax} onChange={setC} label="Capacitance C" valueText={`${farads(c)}, tau ${seconds(tau)}`} />
        <Label x={XC + 12} y={YP - 10} size={13} color={ui.accent} weight={700}>{volts(vc)}</Label>
        <Label x={WC / 2} y={H - 40} anchor="middle" size={15} color={ui.ink} weight={700}>
          τ = R × C = {ohms(r)} × {farads(c)} = {seconds(tau)}
        </Label>

      </SchematicSvg>
      <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="Capacitor voltage against time">
        {/* ---------- plot ---------- */}
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={P.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <Label x={P.l - 8} y={y(v) + 4} anchor="end" size={11}>{v} V</Label>
          </g>
        ))}
        {Array.from({ length: N_MAX + 1 }, (_, k) => (
          <g key={k}>
            <line x1={x(k)} x2={x(k)} y1={P.t} y2={P.b} stroke={ui.grid} />
            <Label x={x(k)} y={P.b + 16} anchor="middle" size={11} color={ui.ink}>{k ? `${k} τ` : '0'}</Label>
            {k > 0 && (
              <Label x={x(k)} y={P.b + 31} anchor="middle" size={10.5} color={ui.accent}>{seconds(k * tau)}</Label>
            )}
          </g>
        ))}
        <Label x={(P.l + P.r) / 2} y={P.b + 52} anchor="middle" size={12}>time (in τ, and in real seconds)</Label>
        <Label x={P.l} y={P.t - 12} size={12}>capacitor voltage</Label>

        {[
          [fractionAfter(1) * V, '63.2 %'],
          [fractionAfter(5) * V, '99.3 %'],
        ].map(([v, t]) => (
          <g key={t}>
            <line x1={P.l} x2={P.r} y1={y(v)} y2={y(v)} stroke={ui.ink2} strokeDasharray="5 4" />
            <Label x={P.r + 4} y={y(v) + 4} size={11}>{t}</Label>
          </g>
        ))}
        <path d={refCharge} fill="none" stroke={ui.ink} strokeOpacity={probeOnCharge ? 0.55 : 0.2} strokeWidth="1.8" strokeDasharray="2 3" />
        <path d={refDischarge} fill="none" stroke={ui.blue} strokeOpacity={probeOnCharge ? 0.2 : 0.55} strokeWidth="1.8" strokeDasharray="2 3" />
        {[1, 2, 3, 5].map((k) => (
          <g key={k}>
            <circle cx={x(k)} cy={y(stepResponse(k, 0, V, 1))} r="3.2" fill={ui.ink} opacity={probeOnCharge ? 0.8 : 0.3} />
            <circle cx={x(k)} cy={y(stepResponse(k, V, 0, 1))} r="3.2" fill={ui.blue} opacity={probeOnCharge ? 0.3 : 0.8} />
          </g>
        ))}
        <Label x={x(1) - 8} y={y(stepResponse(1, 0, V, 1)) - 8} anchor="end" size={11} color={ui.ink}>3.16 V</Label>
        <Label x={x(1) + 6} y={y(stepResponse(1, V, 0, 1)) + 16} size={11} color={ui.blue}>1.84 V</Label>

        <path d={live} fill="none" stroke={ui.accent} strokeWidth="3" strokeLinecap="round" />
        <circle cx={x(n)} cy={y(vc)} r="4.5" fill={ui.accent} />

        {/* probe: drag along the curve to read a time and a percentage */}
        <line x1={x(probeN)} x2={x(probeN)} y1={y(probeV)} y2={P.b} stroke={ui.accent} strokeDasharray="3 3" />
        <DragHandle
          svgRef={plotRef}
          x={x(probeN)}
          y={y(probeV)}
          axis="x"
          label="Probe along the curve"
          valueText={`${probeN.toFixed(2)} time constants, ${seconds(probeN * tau)}, ${probePct.toFixed(1)} percent`}
          onDrag={(p) => setProbeN(clampN(x.invert(p.x)))}
          onStep={(dir, big) => setProbeN(clampN(probeN + dir * (big ? 1 : 0.1)))}
        />
        <Label x={x(probeN) + (probeN > 3 ? -14 : 14)} y={y(probeV) + (probeOnCharge ? 22 : -14)} anchor={probeN > 3 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
          {probePct.toFixed(1)} % at {seconds(probeN * tau)}
        </Label>
      </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
