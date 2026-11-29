import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Mosfet, Ground, Capacitor, Dot, ValueKnob, Label, Sub, SchematicSvg, CurrentArrow } from '../electronics/schematic.jsx';
import { amps, seconds } from '../electronics/format.js';
import { DRIVERS, switchTime, currentFor } from './switchModel.js';

// Aha: the gate takes no steady current, but every switch has to push the same 48 nC into it. The
// time to do that is charge ÷ current, so a 20 mA pin needs microseconds and a fast switch needs amps.
const W = 560;
const H = 330;
const I = { min: 1e-3, max: 2 };
const T = { l: 50, r: 520, y: 270 };
const tx = log10([10e-9, 100e-6], [T.l, T.r]);
const SERIES = [1, 1.2, 1.5, 2, 2.4, 3, 4, 4.8, 6, 8];

export default function GateChargeTime() {
  const svgRef = useRef(null);
  const [cur, setCur] = useState(0.02);
  const t = switchTime(cur);
  const setTime = (time) => setCur(Math.min(I.max, Math.max(I.min, Number(currentFor(time).toPrecision(2)))));

  return (
    <FigureFrame
      title="The gate needs charge, not current"
      kind="interactive"
      hint="Drag the driver-current knob on the gate wire, or drag the end of the time bar, and compare a microcontroller pin with a gate-driver chip."
      caption="Once the gate is charged it draws nothing (at most 100 nA of leakage). But each switch must move 48 nC, so the time is the charge divided by the current: 2.4 µs from a 20 mA pin, and 0.48 A to do it in 100 ns."
      illustrative="time = charge ÷ current assumes a constant drive current; a real driver's current falls as the gate voltage rises. The 48 nC is the datasheet maximum at 44 V and 25 A, a worst case for a light load."
      description={`An IRLZ44N gate with a total gate charge of 48 nC, driven with ${amps(cur)}. Time to deliver the charge: ${seconds(t)}. A 20 mA microcontroller pin takes 2.4 µs; switching in 100 ns needs 0.48 A.`}
      controls={
        <>
          <Readout label="Driver current" value={amps(cur)} />
          <Readout label="Time to switch" value={seconds(t)} tone={t <= 200e-9 ? 'good' : undefined} />
          <Readout label="Steady gate current" value="0 (≤ 100 nA leak)" tone="good" />
          {DRIVERS.map((d) => (
            <Button key={d.name} onClick={() => setCur(d.amps)}>{d.name} ({amps(d.amps)})</Button>
          ))}
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A driver charging a MOSFET gate, and the time it takes">
        {/* driver */}
        <rect x={20} y={58} width={92} height={44} rx={6} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
        <Label x={66} y={77} anchor="middle" size={12} color={ui.ink} weight={700}>driver</Label>
        <Label x={66} y={93} anchor="middle" size={11}>0 → 5 V</Label>
        <Wire pts={[[112, 80], [260, 80]]} amps={cur} />
        <CurrentArrow x1={130} y1={64} x2={170} y2={64} width={1.8} />
        <Label x={176} y={60} size={12.5} color={ui.accent} weight={700}>{amps(cur)}</Label>
        <ValueKnob
          svgRef={svgRef}
          x={186}
          y={112}
          axis="x"
          length={140}
          value={cur}
          min={I.min}
          max={I.max}
          series={SERIES}
          onChange={setCur}
          label="Gate driver current"
          valueText={`${amps(cur)}, switches in ${seconds(t)}`}
        />
        <Label x={186} y={140} anchor="middle" size={10.5}>driver current (drag)</Label>
        <Dot x={260} y={80} />
        <Wire pts={[[260, 80], [290, 80]]} />
        <Mosfet x={320} y={80} type="n" lead={30} />
        <Label x={350} y={74} size={12} color={ui.ink} weight={700}>IRLZ44N</Label>
        <Wire pts={[[340, 46], [340, 30]]} />
        <Label x={350} y={36} size={11}>to the load</Label>
        <Wire pts={[[340, 114], [340, 180]]} />
        {/* the gate seen as a capacitor */}
        <Wire pts={[[260, 80], [260, 130]]} color={ui.blue} />
        <Capacitor x1={260} y1={130} x2={260} y2={160} plate={26} color={ui.blue} />
        <Wire pts={[[260, 160], [260, 180], [340, 180]]} color={ui.blue} />
        <Ground x={300} y={180} />
        <Label x={548} y={196} anchor="end" size={12} color={ui.blue} weight={700}>the gate is a capacitor:</Label>
        <Label x={548} y={212} anchor="end" size={12} color={ui.blue}>Q<Sub>g</Sub> = 48 nC to switch</Label>

        {/* time axis */}
        <Label x={T.l} y={T.y - 34} size={12} color={ui.ink} weight={700}>time to deliver 48 nC = Q<Sub>g</Sub> ÷ current</Label>
        <line x1={T.l} x2={T.r} y1={T.y} y2={T.y} stroke={ui.grid} strokeWidth="2" />
        {[10e-9, 100e-9, 1e-6, 10e-6, 100e-6].map((v) => (
          <g key={v}>
            <line x1={tx(v)} x2={tx(v)} y1={T.y - 4} y2={T.y + 4} stroke={ui.ink2} />
            <Label x={tx(v)} y={T.y + 34} anchor="middle" size={10.5}>{seconds(v)}</Label>
          </g>
        ))}
        {DRIVERS.map((d, k) => {
          const xt = tx(switchTime(d.amps));
          return (
            <g key={d.name}>
              <line x1={xt} x2={xt} y1={T.y - 22} y2={T.y + 18} stroke={ui.ink2} strokeDasharray="3 3" />
              <Label x={xt + (k ? -4 : 4)} y={T.y - 14} anchor={k ? 'end' : 'start'} size={10.5}>{k ? 'driver chip' : 'pin'}</Label>
            </g>
          );
        })}
        <rect x={T.l} y={T.y - 7} width={Math.max(2, tx(Math.min(100e-6, Math.max(10e-9, t))) - T.l)} height={14} rx={7} fill={ui.accent} opacity="0.75" />
        <DragHandle
          svgRef={svgRef}
          x={tx(Math.min(100e-6, Math.max(10e-9, t)))}
          y={T.y}
          axis="x"
          label="Time to switch"
          valueText={`${seconds(t)}, needs ${amps(cur)}`}
          onDrag={(p) => setTime(tx.invert(Math.min(T.r, Math.max(T.l, p.x))))}
          onStep={(dir, big) => setTime(t * (dir > 0 ? (big ? 10 : 1.25) : big ? 0.1 : 0.8))}
        />
        <Label x={T.l} y={T.y + 54} size={12.5} color={ui.accent} weight={700}>{seconds(t)} at {amps(cur)}</Label>
      </SchematicSvg>
      <p className="fk-hint" style={{ padding: '0 16px 10px' }} aria-live="polite">
        {cur <= 0.04 ? 'A microcontroller pin: microseconds, slow for a power switch.' : cur >= 0.3 ? 'Gate-driver territory: amps of short pulses for fast switching.' : 'In between: a buffer or small driver.'}
      </p>
    </FigureFrame>
  );
}
