import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { gapClosed, gapLeft } from './numbersModel.js';

// A level rising towards a target, against time in time constants (τ). Drag the time marker. The bar
// at the right shows the gap one τ ago and how much of it the last τ closed: always 63 %.

const W = 470;
const H = 318;
const M = { l: 52, r: 120, t: 44, b: 50 };
const xs = linear([0, 5], [M.l, W - M.r]);
const ys = linear([0, 1], [H - M.b, M.t]);
const BAR_X = W - M.r + 42;
const BAR_W = 30;

const pct = (f) => `${(f * 100).toFixed(1)} %`;

export default function GapClosing() {
  const svgRef = useRef(null);
  const [t, setT] = useState(1);
  const level = gapClosed(t);
  const left = gapLeft(t);
  const set = (v) => setT(Math.round(Math.min(5, Math.max(0, v)) * 20) / 20);
  const prev = Math.max(0, t - 1);
  const showStep = t >= 1;

  const curve = [];
  for (let k = 0; k <= 200; k++) {
    const tt = (k / 200) * 5;
    curve.push(`${xs(tt).toFixed(1)},${ys(gapClosed(tt)).toFixed(1)}`);
  }

  return (
    <FigureFrame
      title="Each time constant closes 63 % of the gap"
      kind="interactive"
      hint="Drag the orange dot along the time axis, or step it one τ at a time."
      caption="Whatever the gap is, one more time constant closes 63 % of it and leaves 37 %. The level races at first, then crawls, and never quite reaches the target."
      description={`At ${t.toFixed(2)} time constants the level has closed ${pct(level)} of the gap and ${pct(left)} is left. Whole time constants give 63.2, 86.5, 95.0, 98.2 and 99.3 percent.`}
      controls={
        <>
          <Readout label="Time" value={`${t.toFixed(2)} τ`} />
          <Readout label="Gap closed" value={pct(level)} tone="good" />
          <Readout label="Gap left" value={pct(left)} />
          <Button onClick={() => set(Math.ceil(t - 1e-9) - 1)} disabled={t <= 0}>
            Back one τ
          </Button>
          <Button primary onClick={() => set(Math.floor(t + 1e-9) + 1)} disabled={t >= 5}>
            One more τ
          </Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A level closing the gap to a target over five time constants">
        {/* axes and grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={M.l} x2={W - M.r} y1={ys(f)} y2={ys(f)} stroke={ui.grid} />
            <Label x={M.l - 7} y={ys(f) + 4} anchor="end" size={11}>
              {f * 100} %
            </Label>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <Label key={n} x={xs(n)} y={H - M.b + 18} anchor="middle" size={11.5}>
            {n} τ
          </Label>
        ))}
        <Label x={(M.l + W - M.r) / 2} y={H - 8} anchor="middle" size={12} color={ui.ink}>
          time, in time constants τ (tau)
        </Label>
        <line x1={M.l} x2={W - M.r + 10} y1={ys(1)} y2={ys(1)} stroke={ui.ok} strokeWidth="2" strokeDasharray="7 5" />
        <Label x={M.l + 4} y={ys(1) - 7} size={11.5} color={ui.ok} weight={700}>
          target
        </Label>

        <polyline points={curve.join(' ')} fill="none" stroke={ui.blue} strokeWidth="2.6" />
        {[1, 2, 3, 4, 5].map((n) => (
          <g key={n}>
            <circle cx={xs(n)} cy={ys(gapClosed(n))} r="4" fill={ui.blue} />
            <Label x={xs(n)} y={ys(gapClosed(n)) + 17} anchor="middle" size={10.5} color={ui.blue} weight={700}>
              {(gapClosed(n) * 100).toFixed(1)}
            </Label>
          </g>
        ))}

        {/* the gap still left, at the current time */}
        <line x1={xs(t)} x2={xs(t)} y1={ys(level)} y2={ys(1)} stroke={ui.accent} strokeWidth="2.5" />
        <line x1={xs(t)} x2={xs(t)} y1={ys(level)} y2={H - M.b} stroke={ui.accent} strokeDasharray="3 3" opacity="0.6" />

        {/* the bar: the gap one τ ago, enlarged to full height, split into what the last τ closed and what is left */}
        <Label x={BAR_X + BAR_W / 2} y={M.t - 24} anchor="middle" size={11} color={ui.ink} weight={700}>
          {showStep ? 'the gap 1 τ ago,' : 'the gap now'}
        </Label>
        {showStep && (
          <Label x={BAR_X + BAR_W / 2} y={M.t - 10} anchor="middle" size={11} color={ui.ink}>
            {`${pct(gapLeft(prev))}, enlarged`}
          </Label>
        )}
        {showStep ? (
          <>
            <rect x={BAR_X} y={ys(1)} width={BAR_W} height={ys(0) - ys(1)} fill="none" stroke={ui.ink2} strokeWidth="1.5" />
            <rect x={BAR_X} y={ys(1 - Math.exp(-1))} width={BAR_W} height={ys(0) - ys(1 - Math.exp(-1))} fill={ui.accent} opacity="0.55" />
            <rect x={BAR_X} y={ys(1)} width={BAR_W} height={ys(1 - Math.exp(-1)) - ys(1)} fill={ui.blue} opacity="0.22" />
            <Label x={BAR_X - 5} y={ys((1 - Math.exp(-1)) / 2) + 4} anchor="end" size={11} color={ui.accent} weight={800}>
              63 %
            </Label>
            <Label x={BAR_X - 5} y={ys(1 - Math.exp(-1) / 2) + 4} anchor="end" size={11} color={ui.blue} weight={800}>
              37 %
            </Label>
            <Label x={BAR_X + BAR_W / 2} y={H - M.b + 18} anchor="middle" size={10.5} color={ui.ink2}>
              orange: closed
            </Label>
            <Label x={BAR_X + BAR_W / 2} y={H - M.b + 31} anchor="middle" size={10.5} color={ui.ink2}>
              in the last τ
            </Label>
          </>
        ) : (
          <rect x={BAR_X} y={ys(1)} width={BAR_W} height={Math.max(0, ys(level) - ys(1))} fill={ui.blue} opacity="0.22" stroke={ui.ink2} strokeWidth="1.5" />
        )}

        <DragHandle
          svgRef={svgRef}
          x={xs(t)}
          y={ys(level)}
          axis="x"
          label="Time, in time constants"
          valueText={`${t.toFixed(2)} tau, ${pct(level)} closed`}
          onDrag={({ x }) => set(xs.invert(x))}
          onStep={(dir, big) => set(t + dir * (big ? 1 : 0.25))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
