import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { si } from '../kit/scales.js';
import { ScopeScreen, Trace, TriggerLevel, TriggerPoint, Bracket, Label } from '../signals/Scope.jsx';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { scopeLayout, sample, clamp } from '../signals/scopeModel.js';
import Knob from './Knob.jsx';
import { SQ, T_DIVS, V_DIVS, squareAt, squareRange, triggerTime, screenSpan } from './scopeLessonsModel.js';

// A 1 MHz, 0 to 3.3 V square wave on a scope. The learner turns the volts/div and time/div knobs, drags
// the trigger level arrow, and switches coupling and slope. Above or below the wave the trigger never
// fires, and the auto-mode sweeps no longer line up.

const T = 1 / SQ.f;
const vFmt = (v) => `${si(v, 'V')}/div`;
const tFmt = (t) => `${si(t, 's')}/div`;
const UNTRIGGERED = [0, 0.37, 0.71, 0.18, 0.56, 0.86]; // phases of overlaid free-running sweeps

export default function ScopeControls() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [ti, setTi] = useState(1);
  const [vi, setVi] = useState(1);
  const [coupling, setCoupling] = useState('dc');
  const [slope, setSlope] = useState('rising');
  const [level, setLevel] = useState(1.65);
  const tDiv = T_DIVS[ti];
  const vDiv = V_DIVS[vi];

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout(
    narrow
      ? { x: 34, y: 26, w: 352, h: 282, tDiv, vDiv, tLeft: -5 * tDiv }
      : { x: 50, y: 26, w: 520, h: 400, tDiv, vDiv, tLeft: -5 * tDiv },
  );
  const knobs = narrow
    ? [{ x: 105, y: L.y + L.h + 100 }, { x: 315, y: L.y + L.h + 100 }]
    : [{ x: 685, y: 120 }, { x: 685, y: 300 }];
  const H = narrow ? L.y + L.h + 160 : L.y + L.h + 40;

  const tTrig = triggerTime(level, slope, coupling);
  const [lo, hi] = squareRange(coupling);
  const n = 1400;
  const traces = tTrig === null
    ? UNTRIGGERED.map((ph) => sample((t) => squareAt(t + ph * T, coupling), L.t0, L.t1, n))
    : [sample((t) => squareAt(t + tTrig, coupling), L.t0, L.t1, n)];
  const clipped = hi > L.vMax + 1e-9 || lo < L.vMin - 1e-9;
  const span = screenSpan(tDiv, vDiv);
  const periodDivs = T / tDiv;
  // one period bracketed from the trigger point (or centred if it does not fit on the right half)
  const b0 = periodDivs <= 5 ? 0 : periodDivs <= 10 ? -T / 2 : null;
  const by = L.vy(Math.max(lo, L.vMin)) + (narrow ? 22 : 24);

  const periodText = `${narrow ? '' : '1 period = '}${periodDivs.toFixed(periodDivs < 2 ? 1 : 0)} div × ${si(tDiv, 's')} = 1 µs`;
  const slopeSym = slope === 'rising' ? '↑' : '↓';
  const trigText = tTrig === null ? 'Not triggered' : `Stable, ${slope} edge at ${level.toFixed(2)} V`;

  return (
    <FigureFrame
      title="The scope draws volts against time"
      kind="interactive"
      hint="Drag the orange T arrow above the top of the wave, then back. Turn the two knobs to rescale the screen."
      caption="The knobs say how many volts and seconds one grid square is worth, so the same wave can fill the screen or shrink to a sliver. The trigger starts every sweep where the wave crosses its level. Move the level off the wave and the sweeps start at random points, so the picture smears."
      illustrative="the edges are drawn 25 ns wide, and an untriggered scope is shown as six overlaid sweeps."
      description={`A 1 MHz, 0 to 3.3 V square wave on a 10 by 8 division screen at ${vFmt(vDiv)} and ${tFmt(tDiv)}, so the screen spans ${si(span.volts, 'V')} by ${si(span.time, 's')}. Coupling ${coupling.toUpperCase()}. Trigger: ${trigText}. ${clipped ? 'The wave runs off the screen.' : ''}`}
      controls={
        <>
          <Segmented label="Coupling" value={coupling} onChange={setCoupling} options={[{ value: 'dc', label: 'DC' }, { value: 'ac', label: 'AC' }]} />
          <Segmented label="Trigger slope" value={slope} onChange={setSlope} options={[{ value: 'rising', label: 'Rising ↑' }, { value: 'falling', label: 'Falling ↓' }]} />
          <Readout label="Trigger" value={tTrig === null ? 'not triggered' : 'stable'} tone={tTrig === null ? 'bad' : 'good'} />
          <Readout label="Screen" value={`${si(span.time, 's')} × ${si(span.volts, 'V')}`} />
          <Button onClick={() => { setTi(1); setVi(1); setCoupling('dc'); setSlope('rising'); setLevel(1.65); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Oscilloscope screen with knobs and a trigger level">
        <ScopeScreen
          L={L}
          fs={fs}
          zeros={[{ v: 0, label: '1' }]}
          settings={[`CH1 ${vFmt(vDiv)} ${coupling.toUpperCase()}`, tFmt(tDiv), { text: `Trig ${slopeSym} ${level.toFixed(2)} V`, color: tTrig === null ? ui.bad : ui.accent }]}
        >
          {traces.map((pts, i) => (
            <Trace key={i} L={L} points={pts} color={ui.ink} width={2.2} opacity={tTrig === null ? 0.45 : 1} />
          ))}
          {tTrig !== null && b0 !== null && (
            <>
              <Bracket x1={L.tx(b0)} x2={L.tx(b0 + T)} y={by} color={ui.blue} fs={fs} tick={5} />
              <Label x={clamp(L.tx(b0 + T / 2), L.x + periodText.length * fs * 0.3, L.x + L.w - periodText.length * fs * 0.3)} y={by + fs + 4} fs={fs} anchor="middle" color={ui.blue} weight={700}>
                {periodText}
              </Label>
            </>
          )}
          {tTrig === null && (
            <Label x={L.x + L.w / 2} y={L.y + 26} fs={fs + 2} anchor="middle" color={ui.bad} weight={800}>
              {narrow ? 'Not triggered' : 'Not triggered: the level never meets the wave'}
            </Label>
          )}
          {clipped && (
            <Label x={L.x + 8} y={L.y + L.h - 10} fs={fs} color={ui.bad} weight={700}>
              The wave runs off the screen: turn volts/div up
            </Label>
          )}
          {coupling === 'ac' && (
            <Label x={L.x + 8} y={L.vy(0) - 8} fs={fs - 1} color={ui.ink2} weight={600}>
              AC: the 1.65 V average is removed
            </Label>
          )}
        </ScopeScreen>
        <TriggerPoint L={L} t={0} />
        <TriggerLevel svgRef={svgRef} L={L} level={level} onChange={(v) => setLevel(Math.round(v * 20) / 20)} step={0.05} fs={fs} />
        <Knob x={knobs[0].x} y={knobs[0].y} label="VOLTS/DIV" options={V_DIVS} index={vi} onChange={(i) => { setVi(i); setLevel((l) => clamp(l, -3.9 * V_DIVS[i], 3.9 * V_DIVS[i])); }} format={vFmt} fs={fs} />
        <Knob x={knobs[1].x} y={knobs[1].y} label="TIME/DIV" options={T_DIVS} index={ti} onChange={setTi} format={tFmt} fs={fs} />
      </svg>
    </FigureFrame>
  );
}
