import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { si } from '../kit/scales.js';
import { ScopeScreen, Trace, TriggerPoint, Cursor, Label } from '../signals/Scope.jsx';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { scopeLayout, sample } from '../signals/scopeModel.js';
import { SHOT, shotAt, pulseStats, readCursors } from './scopeLessonsModel.js';

// The chapter's worked screenshot: CH1 1 V/div, 500 ns/div, DC, 10× probe, trigger rising at 2.5 V.
// The learner drags two time cursors onto edges and a voltage cursor onto the overshoot, and the panel
// turns each reading into the chapter's numbers.

const STATS = pulseStats(SHOT.v, SHOT.period, SHOT.high);
const snapT = (t) => Math.round(t / (SHOT.tDiv / 10)) * (SHOT.tDiv / 10);
const snapV = (v) => Math.round(v * 20) / 20;
const us = (t) => `${(t * 1e6).toFixed(2)} µs`;

export default function ScopeScreenshot() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [t1, setT1] = useState(-1.2e-6);
  const [t2, setT2] = useState(0.9e-6);
  const [vc, setVc] = useState(4);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout(
    narrow
      ? { x: 34, y: 34, w: 360, h: 288, tDiv: SHOT.tDiv, vDiv: SHOT.vDiv, tLeft: -5 * SHOT.tDiv, vMid: 3 }
      : { x: 54, y: 36, w: 690, h: 400, tDiv: SHOT.tDiv, vDiv: SHOT.vDiv, tLeft: -5 * SHOT.tDiv, vMid: 3 },
  );
  const H = L.y + L.h + (narrow ? 50 : 34);
  const pts = sample((t) => shotAt(t), L.t0, L.t1, 2400);

  const dt = t2 - t1;
  const read = readCursors(dt);
  const vDivs = vc / SHOT.vDiv;
  const over = vc > SHOT.absMax;

  let title = 'Put the two blue cursors on two rising edges.';
  let body = `They are ${read.divs.toFixed(1)} divisions apart: ${read.divs.toFixed(1)} × 500 ns = ${us(Math.abs(dt))}.`;
  let tone = '';
  if (read.kind === 'period') {
    title = 'One period: 4 divisions × 500 ns = 2 µs';
    body = `Frequency = 1 / 2 µs = ${si(read.f, 'Hz')}. Now put the cursors on a rising and the next falling edge.`;
    tone = ' fk-panel--ok';
  } else if (read.kind === 'high') {
    title = 'High time: 1 division × 500 ns = 500 ns';
    body = `Duty cycle = 500 ns / 2 µs = 25 %. Mean = 0.25 × 5 V = ${STATS.mean} V, RMS = 5 V × √0.25 = ${STATS.rms} V.`;
    tone = ' fk-panel--ok';
  } else if (read.kind === 'two-periods') {
    title = 'Two periods: 8 divisions = 4 µs';
    body = 'Divide by two: one period is 2 µs, so the frequency is 500 kHz.';
  }

  return (
    <FigureFrame
      title="Read a scope screen"
      kind="interactive"
      hint="Drag the two blue cursor tabs at the top onto edges of the wave, and the green tab on the left up to the tip of the overshoot."
      caption="Every number comes from counting squares and multiplying by the settings printed under the screen. Then check it against what the part can take: the 5.6 V peak is above the pin's 5.5 V limit, unless a long ground clip made it."
      illustrative="the ripple after each rising edge is drawn as a damped ring with the chapter's 0.6 V overshoot."
      description={`Pulse train from 0 to 5 V at 1 V per division and 500 ns per division: period 4 divisions (2 µs, 500 kHz), high for 1 division (25 % duty), overshoot to 5.6 V. Time cursors are ${read.divs.toFixed(1)} divisions apart (${us(Math.abs(dt))}). The voltage cursor reads ${vc.toFixed(2)} V.`}
      controls={
        <>
          <Readout label="Δt between cursors" value={`${read.divs.toFixed(1)} div = ${us(Math.abs(dt))}`} />
          <Readout label="1 / Δt" value={Math.abs(dt) > 0 ? si(1 / Math.abs(dt), 'Hz') : '—'} />
          <Readout label="Voltage cursor" value={`${vDivs.toFixed(2)} div = ${vc.toFixed(2)} V`} tone={over ? 'bad' : undefined} />
          <Button onClick={() => { setT1(-1.2e-6); setT2(0.9e-6); setVc(4); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Oscilloscope screenshot with measurement cursors">
        <ScopeScreen
          L={L}
          fs={fs}
          zeros={[{ v: 0, label: '1' }]}
          settings={narrow ? ['CH1 1 V/div DC 10×', '500 ns/div', 'Trig ↑ 2.5 V'] : ['CH1 1 V/div', 'DC', 'probe 10×', '500 ns/div', 'Trig CH1 ↑ 2.5 V']}
        >
          <line x1={L.x} x2={L.x + L.w} y1={L.vy(SHOT.absMax)} y2={L.vy(SHOT.absMax)} stroke={ui.bad} strokeDasharray="3 4" strokeWidth="1.3" />
          <Label x={L.x + L.w - 6} y={L.vy(SHOT.absMax) - 18} fs={fs - 1} anchor="end" color={ui.bad}>pin limit 5.5 V</Label>
          <Trace L={L} points={pts} color={ui.ink} width={2} />
        </ScopeScreen>
        <TriggerPoint L={L} t={0} />
        <Cursor svgRef={svgRef} L={L} axis="t" value={t1} onChange={(t) => setT1(snapT(t))} label="t1" valueText={us(t1)} fs={fs} step={SHOT.tDiv / 10} />
        <Cursor svgRef={svgRef} L={L} axis="t" value={t2} onChange={(t) => setT2(snapT(t))} label="t2" valueText={us(t2)} fs={fs} step={SHOT.tDiv / 10} />
        <Cursor svgRef={svgRef} L={L} axis="v" value={vc} onChange={(v) => setVc(snapV(v))} label="Voltage cursor" valueText={`${vc.toFixed(2)} volts`} color={ui.ok} fs={fs} step={0.05} />
        <Label x={L.x + 36} y={L.vy(vc) - 7} fs={fs - 1} color={over ? ui.bad : ui.ok} weight={700}>
          {`${vc.toFixed(2)} V${over ? ': above the pin limit' : ''}`}
        </Label>
      </svg>
      <div className={`fk-panel${tone}`} aria-live="polite">
        <p className="fk-panel__title">{title}</p>
        <p>{body}</p>
      </div>
    </FigureFrame>
  );
}
