import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear, log10 } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { hertz } from './opampFormat.js';
import { PARTS, dB, openLoopMag, closedLoopMag, closedLoopBandwidth, openLoopCorner } from './opampModel.js';

// Aha: the op-amp's own gain is huge only at very low frequency and falls 10× per decade. A
// closed-loop gain is flat until it meets that falling line, so its bandwidth is GBW ÷ gain: more gain,
// less bandwidth.

const GAINS = [1, 2, 5, 11, 20, 50, 101, 200, 500, 1001, 2000, 5000, 10000];
const W = 640;
const H = 380;
const M = { l: 70, r: 18, t: 22, b: 52 };
const xs = log10([1, 1e8], [M.l, W - M.r]);
const ys = linear([-20, 140], [H - M.b, M.t]);
const LM = PARTS.LM358B;
const TLV = PARTS.TLV9061;

function curve(fn) {
  const pts = [];
  for (let e = 0; e <= 8.0001; e += 0.04) pts.push(`${xs(10 ** e)},${ys(dB(fn(10 ** e)))}`);
  return pts.join(' ');
}

const times = (g) => `×${g.toLocaleString('en-US')}`;

export default function GainBandwidth() {
  const svgRef = useRef(null);
  const [g, setG] = useState(11);
  const bwLm = closedLoopBandwidth(LM.gbw, g);
  const bwTlv = closedLoopBandwidth(TLV.gbw, g);
  const nearest = (y) => {
    const v = ys.invert(y);
    return GAINS.reduce((b, o) => (Math.abs(dB(o) - v) < Math.abs(dB(b) - v) ? o : b), GAINS[0]);
  };
  const step = (dir, big) => {
    const i = GAINS.indexOf(g);
    setG(GAINS[Math.min(GAINS.length - 1, Math.max(0, i + dir * (big ? 3 : 1)))]);
  };

  return (
    <FigureFrame
      title="More gain, less bandwidth"
      kind="interactive"
      hint="Drag the orange dot up or down to choose the amplifier's gain."
      caption="The black and blue lines are each op-amp's own gain, which falls ten times for every ten times the frequency. Your amplifier's gain stays flat until it meets that line, at GBW ÷ gain. Ten times the gain costs ten times the bandwidth."
      illustrative="single-pole model of each op-amp, using the datasheets' typical DC gain and gain-bandwidth product; real curves bend further near the top."
      description={`Closed-loop gain ${g} (${dB(g).toFixed(1)} dB). With the LM358B (GBW 1.2 MHz) the bandwidth is ${hertz(bwLm)}; with the TLV9061 (GBW 10 MHz) it is ${hertz(bwTlv)}. The LM358B's own gain starts falling at ${hertz(openLoopCorner(LM.aol, LM.gbw))}.`}
      controls={
        <>
          <Readout label="Gain" value={`${g} (${dB(g).toFixed(1)} dB)`} />
          <Readout label="LM358B bandwidth" value={hertz(bwLm)} />
          <Readout label="TLV9061 bandwidth" value={hertz(bwTlv)} tone="good" />
          <Button onClick={() => setG(11)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Gain against frequency for two op-amps and the chosen closed-loop gain">
        <defs>
          <clipPath id="opa-gbw-clip">
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.b - M.t} />
          </clipPath>
        </defs>
        {[0, 20, 40, 60, 80, 100, 120, 140].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <Label x={M.l - 8} y={ys(v) + 4} anchor="end" size={11.5}>{v} dB</Label>
          </g>
        ))}
        {[1, 100, 1e4, 1e6, 1e8].map((v) => (
          <Label key={`x${v}`} x={xs(v)} y={H - M.b + 18} anchor={v === 1e8 ? 'end' : 'middle'} size={11.5}>{hertz(v)}</Label>
        ))}
        {[10, 1e3, 1e5, 1e7].map((v) => (
          <line key={`t${v}`} x1={xs(v)} x2={xs(v)} y1={H - M.b} y2={H - M.b + 5} stroke={ui.ink2} />
        ))}
        <Label x={(M.l + W - M.r) / 2} y={H - 10} anchor="middle" size={12.5} color={ui.ink}>signal frequency</Label>

        <g clipPath="url(#opa-gbw-clip)">
          <polyline points={curve((f) => openLoopMag(f, LM.aol, LM.gbw))} fill="none" stroke={ui.ink} strokeWidth="2.6" />
          <polyline points={curve((f) => openLoopMag(f, TLV.aol, TLV.gbw))} fill="none" stroke={ui.blue} strokeWidth="2.6" strokeDasharray="8 5" />
          <polyline points={curve((f) => closedLoopMag(f, LM.aol, LM.gbw, g))} fill="none" stroke={ui.accent} strokeWidth="3.2" />
          <polyline points={curve((f) => closedLoopMag(f, TLV.aol, TLV.gbw, g))} fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="4 4" />
        </g>
        <Label x={xs(30)} y={ys(dB(LM.aol)) + 18} size={12} color={ui.ink} weight={700}>LM358B on its own (GBW 1.2 MHz)</Label>
        <Label x={xs(30)} y={ys(dB(TLV.aol)) - 8} size={12} color={ui.blue} weight={700}>TLV9061 on its own (GBW 10 MHz)</Label>

        {[
          { bw: bwLm, color: ui.ink, name: 'LM358B' },
          { bw: bwTlv, color: ui.blue, name: 'TLV9061' },
        ].map(({ bw, color, name }, i) => (
          <g key={name}>
            <line x1={xs(bw)} x2={xs(bw)} y1={ys(dB(g))} y2={H - M.b} stroke={color} strokeDasharray="3 3" />
            <circle cx={xs(bw)} cy={ys(dB(g))} r="5" fill={color} />
            <Label x={xs(bw) + (i ? 6 : -6)} y={H - M.b - 8 - (i ? 0 : 16)} anchor={i ? 'start' : 'end'} size={12} color={color} weight={700}>
              {hertz(bw)}
            </Label>
          </g>
        ))}

        <Label x={M.l + 28} y={ys(dB(g)) - 10} size={12.5} color={ui.accent} weight={800}>your amplifier: gain {times(g)}</Label>
        <DragHandle
          svgRef={svgRef}
          x={M.l + 14}
          y={ys(dB(g))}
          axis="y"
          label="Closed-loop gain"
          valueText={`gain ${g}, bandwidth ${hertz(bwLm)} with the LM358B`}
          onDrag={({ y }) => setG(nearest(y))}
          onStep={step}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
