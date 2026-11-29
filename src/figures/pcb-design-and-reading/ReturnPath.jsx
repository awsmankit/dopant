import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { RETURN_SCENE as S, returnPath } from './pcbModel.js';

// Top view of a fast signal trace over a ground plane on the layer below. A slot is cut into the plane
// from its bottom edge; the learner drags the slot's end. Once the slot passes under the trace, the
// return current has to go around it and the loop it makes with the signal grows.

const K = 15;
const PAD = 14;
const W = S.view.w * K;
const H = S.view.h * K + PAD;
const px = (v) => v * K;
const TRACE = '#c8553d';
const PLANE = '#a9bddc';
const START = 15;

export default function ReturnPath() {
  const svgRef = useRef(null);
  const [top, setTop] = useState(START);
  const fs = useContainerWidth(svgRef) < 560 ? 1.5 : 1; // larger labels when the drawing is shown small
  const r = returnPath(top);
  const { plane, trace, slot } = S;
  const clamp = (v) => Math.min(plane.y1 - 1, Math.max(plane.y0 + 1.5, Math.round(v * 10) / 10));
  const path = r.pts.map((p) => `${px(p.x)},${px(p.y)}`).join(' ');
  const loop = r.crosses ? `${px(r.pts[1].x)},${px(trace.y)} ${px(r.pts[2].x)},${px(r.pts[2].y)} ${px(r.pts[3].x)},${px(r.pts[3].y)} ${px(r.pts[4].x)},${px(trace.y)}` : null;

  return (
    <FigureFrame
      title="The return current runs under the trace"
      kind="interactive"
      hint="Drag the end of the slot in the ground plane up until it cuts under the trace, and watch the return current go around it."
      caption="A fast signal’s return current flows in the ground plane right under its trace, the path of lowest impedance. A slot forces it around the end, so the loop made by the signal and its return grows, and a bigger loop radiates more and picks up more noise. Keep the plane whole under fast traces."
      illustrative="dimensions are made up, and the detour is drawn as one path hugging the slot, while real current spreads around it. At DC and low frequency the return spreads over the plane by the path of least resistance instead."
      description={`Top view: a trace runs left to right from a driver to a receiver over a ground plane on the layer below. A slot is cut up from the bottom edge of the plane. ${r.crosses ? `The slot reaches under the trace, so the return current detours ${r.extra.toFixed(1)} mm around its end, adding about ${r.area.toFixed(0)} mm² of loop area seen from above.` : 'The slot stops short of the trace, so the return current runs straight under the trace.'}`}
      controls={
        <>
          <Readout label="Return path" value={r.crosses ? `detours ${r.extra.toFixed(1)} mm` : 'straight under the trace'} tone={r.crosses ? 'bad' : 'good'} />
          <Readout label="Extra loop area, from above" value={`${r.area.toFixed(0)} mm²`} tone={r.crosses ? 'bad' : undefined} />
          <Button onClick={() => setTop(START)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A trace over a ground plane with a slot" style={{ userSelect: 'none' }}>
        <rect width={W} height={H} fill="#c9b27a" />
        {/* plane with a slot */}
        <rect x={px(plane.x0)} y={px(plane.y0)} width={px(plane.x1 - plane.x0)} height={px(plane.y1 - plane.y0)} fill={PLANE} />
        <rect x={px(slot.x - slot.w / 2)} y={px(top)} width={px(slot.w)} height={px(plane.y1 - top) + 1} fill="#c9b27a" />
        <text x={px(plane.x0) + 8} y={px(plane.y1) - 10} fontSize={14 * fs} fontWeight="700" fill="#24407a">ground plane (layer below)</text>
        <text x={px(slot.x) + px(slot.w) / 2 + 8} y={px(plane.y1) - 10} fontSize={14 * fs} fontWeight="700" fill="#24407a">slot</text>

        {/* the extra loop */}
        {loop && <polygon points={loop} fill={ui.bad} opacity="0.3" />}
        {loop && (
          <text x={px(slot.x)} y={px(r.pts[2].y) - 10} textAnchor="middle" fontSize={14 * fs} fontWeight="800" fill={ui.bad} stroke="#fff" strokeWidth="4" paintOrder="stroke">
            bigger loop: {r.area.toFixed(0)} mm²
          </text>
        )}

        {/* return current, then the trace on top */}
        <polyline points={path} fill="none" stroke={ui.blue} strokeWidth="16" strokeOpacity="0.55" strokeLinejoin="round" />
        <polyline points={path} fill="none" stroke="#173a80" strokeWidth="3" strokeDasharray="9 6" strokeLinejoin="round" />
        <line x1={px(trace.x0)} x2={px(trace.x1)} y1={px(trace.y)} y2={px(trace.y)} stroke={TRACE} strokeWidth="6" strokeLinecap="round" />

        {/* driver and receiver */}
        {[{ x: trace.x0, t: 'driver' }, { x: trace.x1, t: 'receiver' }].map((c) => (
          <g key={c.t}>
            <rect x={px(c.x) - 30 * fs} y={px(trace.y) - 14 - 32 * fs} width={60 * fs} height={32 * fs} rx="4" fill="#2b2b2e" />
            <text x={px(c.x)} y={px(trace.y) - 14 - 11 * fs} textAnchor="middle" fontSize={12 * fs} fontWeight="700" fill="#fff">{c.t}</text>
          </g>
        ))}
        <g fontSize={13.5 * fs} fontWeight="700">
          <text x={px(9)} y={px(trace.y) - 12} fill={TRACE}>signal →</text>
          <text x={px(9)} y={px(trace.y) + 24} fill={ui.blue}>← return, in the plane</text>
        </g>

        <DragHandle
          svgRef={svgRef}
          x={px(slot.x)}
          y={px(top)}
          axis="y"
          label="End of the slot in the ground plane"
          valueText={r.crosses ? `under the trace; return detours ${r.extra.toFixed(1)} mm` : 'below the trace; return runs straight'}
          onDrag={({ y }) => setTop(clamp(y / K))}
          onStep={(dir, big) => setTop((v) => clamp(v - dir * (big ? 2 : 0.5)))}
        />
      </svg>
    </FigureFrame>
  );
}
