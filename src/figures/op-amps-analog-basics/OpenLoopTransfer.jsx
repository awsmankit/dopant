import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, Wire, Ground } from '../electronics/schematic.jsx';
import { OpAmp, Terminal } from './opampParts.jsx';
import { signedVolts } from './opampFormat.js';
import { PARTS, openLoopOut, diffToReach } from './opampModel.js';

// Aha: with no feedback, the output is A × (V+ − V−) with A = 140,000, so a difference of only
// ±93 µV already drives it to a limit. Outside that sliver the op-amp just says "+ is bigger" or
// "− is bigger": it is a comparator, not an amplifier.

const A = PARTS.LM358B.aol;
const LIMIT = 13; // the chapter's 13 V output swing, taken as ±13 V here
const W = 640;
const H = 360;
const M = { l: 64, r: 22, t: 24, b: 52 };
const xs = linear([-300, 300], [M.l, W - M.r]); // µV
const ys = linear([-15, 15], [H - M.b, M.t]); // V
const EDGE = diffToReach(LIMIT, A) * 1e6; // 92.9 µV

const uv = (v) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(0)} µV`;

export default function OpenLoopTransfer() {
  const svgRef = useRef(null);
  const [d, setD] = useState(40); // V+ − V−, µV
  const out = openLoopOut(d * 1e-6, A, -LIMIT, LIMIT);
  const stuck = Math.abs(out) >= LIMIT;
  const state = !stuck ? 'amplifying' : out > 0 ? 'stuck at the top limit' : 'stuck at the bottom limit';

  const curve = [[-300, -LIMIT], [-EDGE, -LIMIT], [EDGE, LIMIT], [300, LIMIT]].map(([x, y]) => `${xs(x)},${ys(y)}`).join(' ');
  const setClamped = (v) => setD(Math.round(Math.min(300, Math.max(-300, v))));

  // inset op-amp, top-left, where the curve is empty
  const ox = 200;
  const oy = 96;

  return (
    <FigureFrame
      title="An op-amp on its own: huge gain, tiny window"
      kind="interactive"
      hint="Drag the orange dot along the curve to change the voltage difference between the two inputs."
      caption="Output = 140,000 × (V+ − V−). The output can only move while the inputs differ by less than about 93 µV. Any bigger difference pins it to a limit, so on its own an op-amp only tells you which input is higher."
      illustrative="output limits of ±13 V are assumed; the open-loop gain is the LM358B's typical 140,000 at DC."
      description={`Input difference ${uv(d)}. Output ${signedVolts(out, 1)}, ${state}. The output is linear only between −93 µV and +93 µV.`}
      controls={
        <>
          <Readout label="V+ − V−" value={uv(d)} />
          <Readout label="Output" value={signedVolts(out, 1)} tone={stuck ? 'bad' : 'good'} />
          <Readout label="State" value={stuck ? 'Comparator (at a limit)' : 'Amplifying'} />
          <Button onClick={() => setD(40)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Op-amp output voltage against the input difference, open loop">
        <rect x={xs(-EDGE)} y={M.t} width={xs(EDGE) - xs(-EDGE)} height={H - M.b - M.t} fill={ui.ok} opacity="0.08" />
        {[-15, -10, -5, 0, 5, 10, 15].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <Label x={M.l - 8} y={ys(v) + 4} anchor="end" size={12}>{v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`}</Label>
          </g>
        ))}
        {[-300, -200, -100, 0, 100, 200, 300].map((v) => (
          <Label key={`x${v}`} x={xs(v)} y={H - M.b + 18} anchor="middle" size={12}>{v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`}</Label>
        ))}
        <Label x={(M.l + W - M.r) / 2} y={H - 12} anchor="middle" size={13} color={ui.ink}>V+ − V− (microvolts)</Label>
        <Label x={18} y={(M.t + H - M.b) / 2} anchor="middle" size={13} color={ui.ink} transform={`rotate(-90 18 ${(M.t + H - M.b) / 2})`}>output (V)</Label>
        <line x1={xs(0)} x2={xs(0)} y1={M.t} y2={H - M.b} stroke={ui.ink2} strokeOpacity="0.4" />

        <Label x={xs(0)} y={ys(-11.5)} anchor="middle" size={12} color={ui.ok} weight={700}>window ±93 µV</Label>
        <Label x={xs(300) - 6} y={ys(LIMIT) + 18} anchor="end" size={12} color={ui.ink2}>top limit +13 V</Label>
        <Label x={xs(-300) + 6} y={ys(-LIMIT) - 8} size={12} color={ui.ink2}>bottom limit −13 V</Label>

        <polyline points={curve} fill="none" stroke={ui.ink} strokeWidth="3" strokeLinejoin="round" />

        {/* inset: the op-amp with no feedback */}
        <g>
          <rect x={ox - 120} y={oy - 62} width={250} height={118} rx="10" fill={ui.paper} stroke={ui.grid} />
          <OpAmp x={ox} y={oy} />
          <Wire pts={[[ox - 36, oy - 16], [ox - 60, oy - 16], [ox - 60, oy - 6]]} />
          <Ground x={ox - 60} y={oy - 6} />
          <Wire pts={[[ox - 36, oy + 16], [ox - 84, oy + 16]]} />
          <Terminal x={ox - 84} y={oy + 16} />
          <Label x={ox - 84} y={oy + 38} anchor="middle" size={12} color={ui.accent} weight={700}>V+ = {uv(d)}</Label>
          <Label x={ox - 70} y={oy - 30} anchor="middle" size={12}>V− = 0</Label>
          <Wire pts={[[ox + 36, oy], [ox + 60, oy]]} />
          <Terminal x={ox + 60} y={oy} />
          <Label x={ox + 66} y={oy - 10} size={12} color={stuck ? ui.bad : ui.ok} weight={700}>{signedVolts(out, 1)}</Label>
          <Label x={ox + 30} y={oy + 46} anchor="middle" size={11}>no feedback</Label>
        </g>

        <line x1={xs(d)} x2={xs(d)} y1={ys(out)} y2={H - M.b} stroke={ui.accent} strokeDasharray="3 3" />
        <DragHandle
          svgRef={svgRef}
          x={xs(d)}
          y={ys(out)}
          axis="x"
          label="Input difference V+ minus V−"
          valueText={`${uv(d)}, output ${signedVolts(out, 1)}`}
          onDrag={({ x }) => setClamped(xs.invert(x))}
          onStep={(dir, big) => setClamped(d + dir * (big ? 50 : 5))}
        />
        <Label x={xs(d) + (d > 150 ? -14 : 14)} y={ys(out) + (out > 0 ? 24 : -14)} anchor={d > 150 ? 'end' : 'start'} size={12.5} color={stuck ? ui.bad : ui.ok} weight={700}>
          {state}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
