import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { ipcCurrent, traceResistance, K_INTERNAL, MM_PER_MIL } from './pcbModel.js';

// IPC-2221 current against trace width for 1 oz copper at a 10 °C rise, as TI's SNVA766 gives the
// formula. The learner drags the width along the outer-layer curve; the trace above is drawn to scale.

const MAX_MIL = 120;
const TABLE = [10, 20, 50, 100];
const START = 20;

// Two layouts: the wide one, and a narrower viewBox for phones so the labels stay readable.
function layout(narrow) {
  const W = narrow ? 420 : 640;
  const H = narrow ? 400 : 420;
  const M = narrow ? { l: 50, r: 16, t: 104, b: 62 } : { l: 62, r: 26, t: 118, b: 62 };
  const xs = linear([0, MAX_MIL], [M.l, W - M.r]);
  const ys = linear([0, 6], [H - M.b, M.t]);
  const curve = (k) => {
    const pts = [];
    for (let w = 0.5; w <= MAX_MIL; w += 1) pts.push(`${xs(w)},${ys(ipcCurrent(w, { k }))}`);
    return pts.join(' ');
  };
  return {
    W, H, M, xs, ys,
    fs: narrow ? 1.3 : 1,
    strip: narrow ? 0.42 : 0.6, // px per mil for the to-scale trace (its 1.4 mil thickness is not drawn)
    xticks: narrow ? [0, 40, 80, 120] : [0, 20, 40, 60, 80, 100, 120],
    outer: curve(0.048),
    inner: curve(K_INTERNAL),
  };
}
const WIDE = layout(false);
const NARROW = layout(true);
const amps = (a) => `${a.toFixed(2)} A`;

export default function TraceCurrent() {
  const svgRef = useRef(null);
  const [w, setW] = useState(START);
  const { W, H, M, xs, ys, fs, strip: STRIP_K, xticks, outer: OUTER, inner: INNER } = useContainerWidth(svgRef) < 560 ? NARROW : WIDE;
  const ext = ipcCurrent(w);
  const int = ipcCurrent(w, { k: K_INTERNAL });
  const mm = w * MM_PER_MIL;
  const r100 = traceResistance(100, mm);
  const clamp = (v) => Math.min(MAX_MIL, Math.max(4, Math.round(v)));

  return (
    <FigureFrame
      title="Wider traces carry more current"
      kind="interactive"
      hint="Drag the orange dot along the curve to widen the trace, and compare the outer and inner layer."
      caption="Doubling the width does not double the current: the curve bends over. An inner-layer trace, buried in the board, is allowed half the current of the same trace on the surface. Long power traces often hit their voltage-drop limit before this heating limit."
      illustrative="the IPC-2221 curve fit as TI's SNVA766 states it, for 1 oz copper (1.4 mil) and a 10 °C rise. It is a conservative rule of thumb from old test data, not a law: nearby copper, planes and airflow change the real rise."
      description={`Current against trace width for 1 oz copper at a 10 °C rise. Outer layer: 0.90 A at 10 mil, 1.48 A at 20 mil, 2.88 A at 50 mil, 4.76 A at 100 mil; inner layer half of those. Selected width ${w} mil (${mm.toFixed(2)} mm): outer ${amps(ext)}, inner ${amps(int)}. 100 mm of this trace has ${r100.toFixed(3)} Ω, so it drops ${(r100 * ext * 1000).toFixed(0)} mV at ${amps(ext)}.`}
      controls={
        <>
          <Readout label="Width" value={`${w} mil = ${mm.toFixed(2)} mm`} />
          <Readout label="Outer layer" value={amps(ext)} tone="good" />
          <Readout label="Inner layer" value={amps(int)} />
          <Readout label="100 mm of it" value={`${(r100 * 1000).toFixed(0)} mΩ: ${(r100 * ext * 1000).toFixed(0)} mV drop at ${amps(ext)}`} />
          <Button onClick={() => setW(START)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Allowed current against trace width" style={{ userSelect: 'none' }}>
        {/* the trace, to scale */}
        <text x={M.l} y="22" fontSize={13 * fs} fill={ui.ink2}>{W < 500 ? 'the trace, to scale' : 'the trace from above, to scale (100 mil = 2.54 mm)'}</text>
        <rect x={M.l} y={62 - (w * STRIP_K) / 2} width={W - M.l - M.r} height={w * STRIP_K} rx="2" fill="#c8553d" />
        <rect x={M.l} y={62 - (100 * STRIP_K) / 2} width={W - M.l - M.r} height={100 * STRIP_K} fill="none" stroke={ui.ink2} strokeDasharray="4 4" opacity="0.5" />
        <text x={W - M.r} y={62 + (100 * STRIP_K) / 2 + 14} textAnchor="end" fontSize={11.5 * fs} fill={ui.ink2}>100 mil outline</text>

        {/* axes */}
        {[0, 1, 2, 3, 4, 5, 6].map((a) => (
          <g key={a}>
            <line x1={M.l} x2={W - M.r} y1={ys(a)} y2={ys(a)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(a) + 4} textAnchor="end" fontSize={12 * fs} fill={ui.ink2}>{a} A</text>
          </g>
        ))}
        {xticks.map((m) => (
          <g key={m}>
            <text x={xs(m)} y={H - M.b + 18} textAnchor="middle" fontSize={12 * fs} fill={ui.ink2}>{m}</text>
            <text x={xs(m)} y={H - M.b + 33} textAnchor="middle" fontSize={11 * fs} fill={ui.ink2} opacity="0.85">{(m * MM_PER_MIL).toFixed(m ? 2 : 0)}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize={12.5 * fs} fill={ui.ink}>{W < 500 ? 'width: mil, and mm below' : 'trace width: mil (top row), mm (bottom row)'}</text>

        <polyline points={OUTER} fill="none" stroke={ui.accent} strokeWidth="3" />
        <polyline points={INNER} fill="none" stroke={ui.blue} strokeWidth="3" />
        <text x={xs(104)} y={ys(ipcCurrent(104)) - 12} textAnchor="end" fontSize={13 * fs} fontWeight="700" fill={ui.accent}>outer layer</text>
        <text x={xs(W < 500 ? 56 : 62)} y={ys(ipcCurrent(W < 500 ? 56 : 62, { k: K_INTERNAL })) + 26 * fs} textAnchor="start" fontSize={13 * fs} fontWeight="700" fill={ui.blue}>inner layer (half)</text>
        {TABLE.map((m) => (
          <g key={m}>
            <circle cx={xs(m)} cy={ys(ipcCurrent(m))} r="3.5" fill={ui.paper} stroke={ui.accent} strokeWidth="2" />
            <circle cx={xs(m)} cy={ys(ipcCurrent(m, { k: K_INTERNAL }))} r="3.5" fill={ui.paper} stroke={ui.blue} strokeWidth="2" />
          </g>
        ))}

        <line x1={xs(w)} x2={xs(w)} y1={ys(ext)} y2={H - M.b} stroke={ui.ink2} strokeDasharray="4 3" />
        <circle cx={xs(w)} cy={ys(int)} r="6" fill={ui.blue} />
        <text x={xs(w) + 10} y={ys(int) + 18} fontSize={13 * fs} fontWeight="700" fill={ui.blue}>{amps(int)}</text>
        <text x={xs(w) - 12} y={ys(ext) - 14} textAnchor={w > 90 ? 'end' : 'start'} fontSize={13.5 * fs} fontWeight="800" fill={ui.accent}>{amps(ext)}</text>

        <DragHandle
          svgRef={svgRef}
          x={xs(w)}
          y={ys(ext)}
          axis="xy"
          label="Trace width"
          valueText={`${w} mil, ${amps(ext)} on an outer layer`}
          onDrag={({ x }) => setW(clamp(xs.invert(x)))}
          onStep={(dir, big) => setW((v) => clamp(v + dir * (big ? 10 : 1)))}
        />
      </svg>
    </FigureFrame>
  );
}
