import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp, perDiv } from './scopeModel.js';
import { LEVELS, noiseMarginHigh, noiseMarginLow, zone, ringingWave, ringExtremes, EDGES } from './logicLevelsModel.js';

const { vil, vih, vol, voh, absMax } = LEVELS;
const ZONE_FILL = { low: signal.low, undefined: ui.bad, high: signal.high };
const OS_MAX = 0.8;

export default function LogicLevelsNoiseMargin() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [os, setOs] = useState(0.25);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 12 : 12;
  const L = scopeLayout(
    narrow
      ? { x: 168, y: 20, w: 240, h: 290, divX: 10, divY: 8, tDiv: 10e-9, vDiv: 1, vMid: 3 }
      : { x: 330, y: 20, w: 430, h: 300, divX: 10, divY: 8, tDiv: 10e-9, vDiv: 1, vMid: 3 },
  );
  const c1 = narrow ? 30 : 64; // input column x
  const c2 = narrow ? 96 : 190; // output column x
  const cw = narrow ? 34 : 56;
  const H = L.y + L.h + 64;

  const swing = voh - vol;
  const ex = ringExtremes(os);
  const pts = sample((t) => ringingWave(t, os), L.t0, L.t1, 800);
  // what the receiver sees along time
  const strip = [];
  pts.forEach(([t, v], i) => {
    const z = zone(v);
    if (!i || strip[strip.length - 1].z !== z) strip.push({ t0: t, z });
    strip[strip.length - 1].t1 = t;
  });
  const badBands = strip.filter((s) => s.z === 'undefined' && s.t1 - s.t0 > 0.15e-9).length;
  const expectedTransits = 2; // a clean pair of edges crosses the undefined band exactly twice
  const glitchy = badBands > expectedTransits;
  const hiFail = zone(ex.riseDip) !== 'high';
  const loFail = zone(ex.fallBump) !== 'low';

  const band = (lo, hi, z, x0, x1, op) => (
    <rect x={x0} y={L.vy(hi)} width={x1 - x0} height={L.vy(lo) - L.vy(hi)} fill={ZONE_FILL[z]} opacity={op} />
  );
  const yt = (v) => L.vy(v) + 4;

  return (
    <FigureFrame
      title="Logic levels are voltage ranges, and noise margin is the gap"
      kind="interactive"
      hint="Drag the overshoot peak up to add ringing, and watch where the receiver stops being sure."
      caption="The driver promises at most 0.9 V for a 0 and at least 4.2 V for a 1; the input needs below 1.5 V or above 3.0 V. The gaps, 0.6 V and 1.2 V, are the noise margins. Ringing eats them: the low side, with its smaller margin, is the first to bounce into the undefined band."
      description={`ATmega328P at 5 V: inputs read low below 1.5 V and high above 3.0 V, undefined between. Outputs guarantee at most 0.9 V low and at least 4.2 V high at 20 mA. Noise margins: high ${noiseMarginHigh().toFixed(1)} V, low ${noiseMarginLow().toFixed(1)} V. The waveform rises from 0.9 V to 4.2 V and falls back with ${Math.round(os * 100)} % ringing: it peaks at ${ex.risePeak.toFixed(2)} V, rings back to ${ex.riseDip.toFixed(2)} V after the rising edge and up to ${ex.fallBump.toFixed(2)} V after the falling edge. ${loFail || hiFail ? 'The ring-back enters the undefined band, so the input may see extra edges.' : 'Both ring-backs stay inside the valid zones.'}`}
      controls={
        <>
          <Button onClick={() => setOs(0)}>No ringing</Button>
          <Button onClick={() => setOs(0.5)}>Long ground lead</Button>
          <Readout label="Overshoot" value={`${Math.round(os * 100)} %, peak ${ex.risePeak.toFixed(2)} V`} tone={ex.risePeak > absMax ? 'bad' : undefined} />
          <Readout label="Low after falling edge" value={`up to ${ex.fallBump.toFixed(2)} V (limit 1.5)`} tone={loFail ? 'bad' : 'good'} />
          <Readout label="High after rising edge" value={`down to ${ex.riseDip.toFixed(2)} V (limit 3.0)`} tone={hiFail ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Logic level zones and a ringing edge">
        {/* receiver zones on the left */}
        <text x={c1 + cw / 2} y={L.y - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>input</text>
        <text x={c2 + cw / 2} y={L.y - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>output</text>
        {band(0, vil, 'low', c1, c1 + cw, 0.25)}
        {band(vil, vih, 'undefined', c1, c1 + cw, 0.18)}
        {band(vih, 5, 'high', c1, c1 + cw, 0.25)}
        <text x={c1 + cw / 2} y={yt(0.75)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={signal.low}>0</text>
        <text x={c1 + cw / 2} y={yt(2.25)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.bad}>?</text>
        <text x={c1 + cw / 2} y={yt(4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={signal.high}>1</text>
        {band(0, vol, 'low', c2, c2 + cw, 0.45)}
        {band(voh, 5, 'high', c2, c2 + cw, 0.45)}
        <text x={c2 + cw / 2} y={yt(vol / 2)} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">0</text>
        <text x={c2 + cw / 2} y={yt(4.6)} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">1</text>
        {[0, 5].map((v) => (
          <text key={v} x={c1 - 6} y={yt(v)} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v} V</text>
        ))}
        {[
          [vil, `VIL ${vil} V`],
          [vih, `VIH ${vih.toFixed(1)} V`],
        ].map(([v, t]) => (
          <g key={t}>
            <line x1={c1 - 3} x2={c1 + cw} y1={L.vy(v)} y2={L.vy(v)} stroke={ui.ink} />
            {!narrow && <text x={c1 - 6} y={yt(v)} textAnchor="end" fontSize={fs - 1} fill={ui.ink}>{t}</text>}
          </g>
        ))}
        {[
          [vol, `VOL ${vol} V`],
          [voh, `VOH ${voh} V`],
        ].map(([v, t]) => (
          <g key={t}>
            <line x1={c2} x2={c2 + cw + 3} y1={L.vy(v)} y2={L.vy(v)} stroke={ui.ink} />
            {!narrow && <text x={c2 + cw + 6} y={yt(v)} fontSize={fs - 1} fill={ui.ink}>{t}</text>}
          </g>
        ))}
        {/* noise-margin brackets between the columns */}
        {[
          [vol, vil, `${noiseMarginLow().toFixed(1)} V`, signal.low],
          [vih, voh, `${noiseMarginHigh().toFixed(1)} V`, signal.high],
        ].map(([a, b, t, col]) => {
          const x = (c1 + cw + c2) / 2;
          return (
            <g key={t}>
              <line x1={x} x2={x} y1={L.vy(a)} y2={L.vy(b)} stroke={col} strokeWidth="2" />
              <line x1={x - 5} x2={x + 5} y1={L.vy(a)} y2={L.vy(a)} stroke={col} strokeWidth="2" />
              <line x1={x - 5} x2={x + 5} y1={L.vy(b)} y2={L.vy(b)} stroke={col} strokeWidth="2" />
              <line x1={c1 + cw} x2={c2} y1={L.vy(a === vol ? vil : vih)} y2={L.vy(a === vol ? vil : vih)} stroke={ui.ink2} strokeDasharray="2 3" />
              <line x1={c1 + cw} x2={c2} y1={L.vy(a === vol ? vol : voh)} y2={L.vy(a === vol ? vol : voh)} stroke={ui.ink2} strokeDasharray="2 3" />
              <Label x={x} y={(L.vy(a) + L.vy(b)) / 2 + 4} fs={fs - 1} color={col} anchor="middle" halo={ui.paper} weight={800}>{t}</Label>
            </g>
          );
        })}
        <text x={(c1 + cw + c2) / 2} y={L.y + L.h + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>noise margins</text>

        {/* the scope */}
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]} settings={[perDiv(1, 'V'), perDiv(L.tDiv, 's')]}>
          {band(-1, vil, 'low', L.x, L.x + L.w, 0.08)}
          {band(vil, vih, 'undefined', L.x, L.x + L.w, 0.12)}
          {band(vih, 7, 'high', L.x, L.x + L.w, 0.08)}
          <line x1={L.x} x2={L.x + L.w} y1={L.vy(absMax)} y2={L.vy(absMax)} stroke={ui.bad} strokeDasharray="6 4" />
          <Trace L={L} points={pts} color={ui.ink} width={2.4} />
        </ScopeScreen>
        <Label x={L.x + L.w - 4} y={L.vy(absMax) - 5} fs={fs - 1} color={ui.bad} anchor="end">absolute max 5.5 V</Label>
        <Label x={L.x + L.w - 4} y={L.vy((vil + vih) / 2) + 4} fs={fs - 1} color={ui.bad} anchor="end">undefined</Label>
        {/* what the receiver decides, along time */}
        {strip.map((s) => (
          <rect key={s.t0} x={L.tx(s.t0)} y={L.y + L.h + 26} width={Math.max(1, L.tx(s.t1) - L.tx(s.t0))} height="12" fill={ZONE_FILL[s.z]} opacity={s.z === 'undefined' ? 0.9 : 0.6} />
        ))}
        <text x={L.x} y={L.y + L.h + 54} fontSize={fs - 1} fill={glitchy ? ui.bad : ui.ink2} fontWeight={glitchy ? 700 : 400}>
          {narrow ? (glitchy ? 'extra trips through "?": false edges' : 'input reads 0, 1, 0') : glitchy ? 'input reads: extra trips through "?" — it may see false edges' : 'input reads: 0, then 1, then 0 (blue 0, orange 1, red unsure)'}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={L.tx(EDGES.rise + 5e-9)}
          y={L.vy(ex.risePeak)}
          axis="y"
          label="Ringing: overshoot peak"
          valueText={`${Math.round(os * 100)} percent overshoot`}
          onDrag={(p) => setOs(Math.round(clamp((L.vy.invert(p.y) - voh) / swing, 0, OS_MAX) * 100) / 100)}
          onStep={(dir, big) => setOs(clamp(Math.round((os + dir * (big ? 0.1 : 0.02)) * 100) / 100, 0, OS_MAX))}
        />
      </svg>
    </FigureFrame>
  );
}
