import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Axes, Curve, Dim, Txt } from './Plot.jsx';
import { plotLayout, samples } from './plotModel.js';
import { sineAt, pushDirection, clamp } from './wavesModel.js';

// DC against AC. The learner drags the DC level, the AC wave's peak (its amplitude) and a time cursor
// that reads both voltages "now". Under each graph a resistor shows which way that voltage pushes
// current: always the same way for DC, forwards then backwards for AC.

const PERIOD = 20e-3;
const T_END = 40e-3;
const V_MAX = 6;
const fmtV = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} V`;
const ms = (t) => `${Math.round(t * 1e3)} ms`;

function PushStrip({ x, y, w, v, fs, label }) {
  const dir = pushDirection(v);
  const mid = x + w / 2;
  const len = (Math.abs(v) / V_MAX) * (w / 2 - 16);
  const zig = Array.from({ length: 7 }, (_, i) => `${mid - 30 + i * 10},${y + (i % 2 ? -7 : 7)}`).join(' ');
  const col = dir > 0 ? ui.accent : dir < 0 ? ui.blue : ui.ink2;
  const text = dir > 0 ? 'pushes current forwards →' : dir < 0 ? '← pushes current backwards' : 'no push at this moment';
  return (
    <g aria-hidden="true">
      <line x1={x} x2={mid - 36} y1={y} y2={y} stroke={ui.ink} strokeWidth="2" />
      <polyline points={`${mid - 36},${y} ${zig} ${mid + 36},${y}`} fill="none" stroke={ui.ink} strokeWidth="2" strokeLinejoin="round" />
      <line x1={mid + 36} x2={x + w} y1={y} y2={y} stroke={ui.ink} strokeWidth="2" />
      <text x={x} y={y - 12} fontSize={fs - 1} fill={ui.ink2}>{label}</text>
      {dir !== 0 && (
        <g stroke={col} fill={col}>
          <line x1={mid - (dir * len) / 2} x2={mid + (dir * len) / 2} y1={y + 18} y2={y + 18} strokeWidth="4" />
          <path d={`M${mid + (dir * len) / 2 + dir * 10},${y + 18} l${-dir * 12},-7 l0,14 Z`} stroke="none" />
        </g>
      )}
      <text x={mid} y={y + 44} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={col}>{text}</text>
    </g>
  );
}

export default function DcAcAmplitude() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [dc, setDc] = useState(3);
  const [peak, setPeak] = useState(4);
  const [tNow, setTNow] = useState(7e-3);

  const fs = narrow ? 14 : 13;
  const W = narrow ? 400 : 760;
  const box = narrow
    ? [{ x: 56, y: 34, w: 318, h: 130 }, { x: 56, y: 316, w: 318, h: 130 }]
    : [{ x: 58, y: 34, w: 300, h: 190 }, { x: 440, y: 34, w: 300, h: 190 }];
  const [Pd, Pa] = box.map((b) => plotLayout({ ...b, t: [0, T_END], v: [-V_MAX, V_MAX] }));
  const stripY = (P) => P.y + P.h + 62;
  const H = stripY(Pa) + 56;

  const ac = (t) => sineAt(t, { peak, period: PERIOD });
  const dcNow = dc;
  const acNow = ac(tNow);
  const tTicks = [0, 10e-3, 20e-3, 30e-3, 40e-3];
  const vTicks = [-6, -3, 0, 3, 6];
  const fmtTick = (v) => `${v}`;

  const timeHandle = (P, name) => (
    <DragHandle
      key={name}
      svgRef={svgRef}
      x={P.sx(tNow)}
      y={P.y + P.h}
      axis="x"
      label={`Time cursor (${name} graph)`}
      valueText={`${ms(tNow)}`}
      onDrag={(p) => setTNow(Math.round(clamp(P.sx.invert(p.x), 0, T_END) * 2e3) / 2e3)}
      onStep={(dir, big) => setTNow(clamp(tNow + dir * (big ? 5e-3 : 1e-3), 0, T_END))}
    >
      <circle r="11" fill={ui.ink} opacity="0.15" className="fk-drag__halo" />
      <path d="M0,-9 L8,0 L0,9 L-8,0 Z" fill={ui.ink} stroke="#fff" strokeWidth="1.5" />
    </DragHandle>
  );

  return (
    <FigureFrame
      title="DC stays put, AC swings both ways"
      kind="interactive"
      hint="Drag the diamond along the time axis and watch which way each voltage pushes current. Drag the orange dots to change the DC level and the AC amplitude."
      caption="DC (direct current) holds one voltage, so current always flows the same way. AC (alternating current) rises, falls through zero and goes negative, so the current flows forwards, then backwards. The amplitude, or peak, is how far the AC wave swings from zero."
      description={`Two graphs of voltage against time from 0 to 40 ms. DC: a flat line at ${fmtV(dc)}. AC: a sine wave with a peak of ${peak.toFixed(1)} V (${(2 * peak).toFixed(1)} V peak to peak) that repeats every 20 ms. At ${ms(tNow)} the DC voltage is ${fmtV(dcNow)} and the AC voltage is ${fmtV(acNow)}.`}
      controls={
        <>
          <Readout label={`DC at ${ms(tNow)}`} value={fmtV(dcNow)} />
          <Readout label={`AC at ${ms(tNow)}`} value={fmtV(acNow)} />
          <Readout label="AC amplitude (peak)" value={`${peak.toFixed(1)} V`} />
          <Readout label="AC peak to peak" value={`${(2 * peak).toFixed(1)} V`} />
          <Button onClick={() => { setDc(3); setPeak(4); setTNow(7e-3); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="DC and AC voltage against time">
        {[[Pd, 'DC: one steady voltage'], [Pa, 'AC: swings above and below zero']].map(([P, title]) => (
          <g key={title}>
            <text x={P.x} y={P.y - 14} fontSize={fs} fontWeight="700" fill={ui.ink}>{title}</text>
            <Axes P={P} tTicks={tTicks} vTicks={vTicks} fmtT={(t) => (t === 0 ? '0' : ms(t))} fmtV={fmtTick} tLabel="time" fs={fs} />
            <text x={P.x - 40} y={P.y + P.h / 2} fontSize={fs - 1} fill={ui.ink2} transform={`rotate(-90 ${P.x - 40} ${P.y + P.h / 2})`} textAnchor="middle">volts</text>
            <line x1={P.sx(tNow)} x2={P.sx(tNow)} y1={P.y} y2={P.y + P.h} stroke={ui.ink} strokeDasharray="4 3" opacity="0.6" />
          </g>
        ))}

        {/* DC */}
        <line x1={Pd.x} x2={Pd.x + Pd.w} y1={Pd.sy(dc)} y2={Pd.sy(dc)} stroke={ui.ink} strokeWidth="2.6" />
        <circle cx={Pd.sx(tNow)} cy={Pd.sy(dc)} r="5" fill={ui.ink} />
        <DragHandle
          svgRef={svgRef}
          x={Pd.sx(32e-3)}
          y={Pd.sy(dc)}
          axis="y"
          label="DC voltage level"
          valueText={`${dc.toFixed(1)} volts`}
          onDrag={(p) => setDc(Math.round(clamp(Pd.sy.invert(p.y), -V_MAX, V_MAX) * 2) / 2)}
          onStep={(dir) => setDc(clamp(dc + dir * 0.5, -V_MAX, V_MAX))}
        />
        <Txt x={Pd.sx(32e-3)} y={Pd.sy(dc) + (dc > 3 ? 26 : -16)} fs={fs - 1} anchor="middle">{fmtV(dc)}</Txt>

        {/* AC */}
        <Curve P={Pa} points={samples(ac, 0, T_END, 300)} />
        <circle cx={Pa.sx(tNow)} cy={Pa.sy(acNow)} r="5" fill={ui.ink} />
        <Dim x1={Pa.sx(25e-3)} x2={Pa.sx(25e-3)} y1={Pa.sy(0)} y2={Pa.sy(-peak)} color={ui.accent} />
        <Txt x={Pa.sx(25e-3) + 6} y={Pa.sy(-peak / 2) + 4} fs={fs - 1} color={ui.accent}>{`amplitude ${peak.toFixed(1)} V`}</Txt>
        <DragHandle
          svgRef={svgRef}
          x={Pa.sx(5e-3)}
          y={Pa.sy(peak)}
          axis="y"
          label="AC amplitude (peak voltage)"
          valueText={`${peak.toFixed(1)} volts`}
          onDrag={(p) => setPeak(Math.round(clamp(Pa.sy.invert(p.y), 0.5, V_MAX) * 2) / 2)}
          onStep={(dir) => setPeak(clamp(peak + dir * 0.5, 0.5, V_MAX))}
        />
        <Txt x={Pa.sx(5e-3) + 14} y={Pa.sy(peak) + (peak > 4.5 ? 18 : -8)} fs={fs - 1} color={ui.accent}>peak</Txt>

        {timeHandle(Pd, 'DC')}
        {timeHandle(Pa, 'AC')}

        <PushStrip x={Pd.x} y={stripY(Pd)} w={Pd.w} v={dcNow} fs={fs} label={`DC at ${ms(tNow)}: ${fmtV(dcNow)} across a resistor`} />
        <PushStrip x={Pa.x} y={stripY(Pa)} w={Pa.w} v={acNow} fs={fs} label={`AC at ${ms(tNow)}: ${fmtV(acNow)} across a resistor`} />
      </svg>
    </FigureFrame>
  );
}
