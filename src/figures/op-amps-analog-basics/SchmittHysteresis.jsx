import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, ValueKnob } from '../electronics/schematic.jsx';
import { ohms } from '../electronics/format.js';
import { schmittThresholds, noisyTriangle, runComparator, runSchmitt } from './opampModel.js';

// Aha: a plain comparator flips back and forth every time noise crosses its one threshold. A little
// positive feedback (Rf) splits the threshold in two; noise smaller than the gap can no longer flip it.
// Make the gap too wide and the signal never reaches it.

const VREF = 2.5;
const R1 = 10e3;
const RF_OPTIONS = [Infinity, 1e6, 470e3, 220e3, 100e3, 47e3, 22e3, 10e3];
const W = 640;
const H = 440;
const M = { l: 52, r: 74 };
const xs = linear([0, 479], [M.l, W - M.r]);
const ys = linear([1, 4], [214, 30]);
const STRIP = 34;

const th = (rf) => schmittThresholds({ vref: VREF, r1: R1, rf, vhigh: 5, vlow: 0 });
const rfText = (rf) => (Number.isFinite(rf) ? ohms(rf) : 'none');

function Strip({ y, levels, edges, title, good }) {
  // draw as steps
  const step = [];
  levels.forEach((l, k) => {
    const yy = y + (l ? 0 : STRIP);
    if (k) step.push(`${xs(k)},${y + (levels[k - 1] ? 0 : STRIP)}`);
    step.push(`${xs(k)},${yy}`);
  });
  return (
    <g>
      <Label x={M.l} y={y - 10} size={12.5} color={ui.ink} weight={700}>{title}</Label>
      <Label x={W - M.r} y={y - 10} anchor="end" size={12.5} color={good ? ui.ok : ui.bad} weight={700}>
        {edges} {edges === 1 ? 'switch' : 'switches'}
      </Label>
      <line x1={M.l} x2={W - M.r} y1={y + STRIP} y2={y + STRIP} stroke={ui.grid} />
      <Label x={M.l - 6} y={y + 4} anchor="end" size={11}>5 V</Label>
      <Label x={M.l - 6} y={y + STRIP + 4} anchor="end" size={11}>0 V</Label>
      <polyline points={step.join(' ')} fill="none" stroke={signal.high} strokeWidth="2.4" strokeLinejoin="round" />
    </g>
  );
}

export default function SchmittHysteresis() {
  const svgRef = useRef(null);
  const [rf, setRf] = useState(100e3);
  const [noise, setNoise] = useState(0.15);
  const t = th(rf);
  const samples = useMemo(() => noisyTriangle({ noise }), [noise]);
  const plain = runComparator(samples, VREF);
  const schmitt = runSchmitt(samples, t);
  const neverSwitches = t.upper > 3.5;

  const input = samples.map((v, k) => `${xs(k)},${ys(v)}`).join(' ');
  const nearest = (y) => {
    const v = ys.invert(y);
    return RF_OPTIONS.reduce((b, o) => (Math.abs(th(o).upper - v) < Math.abs(th(b).upper - v) ? o : b), RF_OPTIONS[0]);
  };
  const stepRf = (dir) => {
    const i = RF_OPTIONS.indexOf(rf);
    setRf(RF_OPTIONS[Math.min(RF_OPTIONS.length - 1, Math.max(0, i + dir))]);
  };

  return (
    <FigureFrame
      title="Hysteresis stops the chatter"
      kind="interactive"
      hint="Drag the orange dot on the upper threshold to open the gap, and drag the noise knob on the right."
      caption="With one threshold, every wobble of noise near 2.5 V flips the output. Positive feedback through Rf gives two thresholds; noise smaller than the gap between them cannot flip the output back."
      description={`Rf ${rfText(rf)}: thresholds ${t.upper.toFixed(3)} V and ${t.lower.toFixed(3)} V, a gap of ${t.width.toFixed(3)} V. Noise ±${noise.toFixed(2)} V. The plain comparator switches ${plain.edges} times; the Schmitt trigger ${schmitt.edges} times.`}
      controls={
        <>
          <Readout label="Rf" value={rfText(rf)} />
          <Readout label="Thresholds" value={t.width ? `${t.lower.toFixed(3)} V and ${t.upper.toFixed(3)} V` : '2.5 V (one)'} />
          <Readout label="Gap (hysteresis)" value={`${t.width.toFixed(3)} V`} tone={schmitt.edges === 2 ? 'good' : 'bad'} />
          <Button onClick={() => { setRf(100e3); setNoise(0.15); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Noisy input with two thresholds, and the outputs of a plain comparator and a Schmitt trigger">
        {[1, 2, 3, 4].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <Label x={M.l - 6} y={ys(v) + 4} anchor="end" size={11}>{v} V</Label>
          </g>
        ))}
        <Label x={M.l} y={18} size={12.5} color={ui.blue} weight={700}>input (slow ramp up and down, plus noise)</Label>
        {t.width > 0 && <rect x={M.l} y={ys(t.upper)} width={W - M.l - M.r} height={ys(t.lower) - ys(t.upper)} fill={ui.accent} opacity="0.1" />}
        <polyline points={input} fill="none" stroke={ui.blue} strokeWidth="1.6" />
        <line x1={M.l} x2={W - M.r} y1={ys(VREF)} y2={ys(VREF)} stroke={ui.ink2} strokeDasharray="2 4" />
        <line x1={M.l} x2={W - M.r} y1={ys(t.upper)} y2={ys(t.upper)} stroke={ui.accent} strokeWidth="1.8" strokeDasharray="7 4" />
        <line x1={M.l} x2={W - M.r} y1={ys(t.lower)} y2={ys(t.lower)} stroke={ui.accent} strokeWidth="1.8" strokeDasharray="7 4" />
        {t.width > 0.08 && (
          <>
            <Label x={xs(10)} y={ys(t.upper) - 5} size={11.5} color={ui.accent} weight={700}>{t.upper.toFixed(3)} V</Label>
            <Label x={xs(10)} y={ys(t.lower) + 14} size={11.5} color={ui.accent} weight={700}>{t.lower.toFixed(3)} V</Label>
          </>
        )}
        {neverSwitches && (
          <Label x={xs(240)} y={ys(1.6)} anchor="middle" size={12} color={ui.bad} weight={700}>gap too wide: the input never reaches the upper threshold</Label>
        )}

        <DragHandle
          svgRef={svgRef}
          x={xs(400)}
          y={ys(t.upper)}
          axis="y"
          label="Upper threshold (sets Rf)"
          valueText={`Rf ${rfText(rf)}, upper threshold ${t.upper.toFixed(3)} V`}
          onDrag={({ y }) => setRf(nearest(y))}
          onStep={(dir) => stepRf(dir)}
        />

        <ValueKnob
          svgRef={svgRef}
          x={W - 36}
          y={ys(2.5)}
          length={110}
          value={noise}
          min={0}
          max={0.3}
          scale="linear"
          step={0.01}
          onChange={setNoise}
          label="Noise amplitude"
          valueText={`±${noise.toFixed(2)} V`}
          color={ui.blue}
        />
        <Label x={W - 36} y={ys(2.5) - 66} anchor="middle" size={11.5} color={ui.blue} weight={700}>noise</Label>
        <Label x={W - 36} y={ys(2.5) + 76} anchor="middle" size={11.5} color={ui.blue} weight={700}>±{noise.toFixed(2)} V</Label>

        <Strip y={266} levels={plain.levels} edges={plain.edges} title="Plain comparator, one threshold at 2.5 V" good={plain.edges <= 2} />
        <Strip y={364} levels={schmitt.levels} edges={schmitt.edges} title={`With hysteresis (Rf ${rfText(rf)})`} good={schmitt.edges === 2} />
        <Label x={W / 2} y={H - 8} anchor="middle" size={11}>The input goes to the (−) pin, so the output is high while the input is low.</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
