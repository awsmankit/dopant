import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { DRC_SCENE as S, CLEARANCE, drcCheck } from './pcbModel.js';

// A signal trace routed between two pads, past a ground via and between two ground traces, drawn to
// scale at 80 px per mm. The learner drags the trace's straight run up and down; the design-rule check
// runs on every move and flags any gap under the 0.10 mm rule, or a short.

const K = 80;
const W = S.view.w * K;
const H = S.view.h * K;
const px = (v) => v * K;
const CU = '#b0503a';
const BAD = ui.bad;
const START = 1.75;

const fmtGap = (g) => (g <= 0 ? 'touching (short)' : `${g.toFixed(2)} mm`);

export default function DrcRoute() {
  const svgRef = useRef(null);
  const [y, setY] = useState(START);
  const fs = useContainerWidth(svgRef) < 560 ? 1.5 : 1; // larger labels when the drawing is shown small
  const { pts, results, pass } = drcCheck(y);
  const worst = results.reduce((m, r) => (r.gap < m.gap ? r : m));
  const clampY = (v) => Math.min(4.7, Math.max(0.5, Math.round(v * 100) / 100));
  const path = pts.map((p) => `${px(p.x)},${px(p.y)}`).join(' ');
  const mid = { x: pts[1].x + (pts[2].x - pts[1].x) * 0.2, y }; // handle away from the via, so the check's marks stay visible
  const verdict = pass ? 'Pass' : worst.status === 'short' ? 'Short circuit' : 'Clearance error';
  const via = results.find((r) => r.id === 'via');
  const gnd = results.filter((r) => r.id !== 'via').reduce((m, r) => (r.gap < m.gap ? r : m));

  return (
    <FigureFrame
      title="Route a trace, and let the design-rule check judge it"
      kind="interactive"
      hint="Drag the orange trace up or down. Squeeze it past the ground via and watch the check flag the gap."
      caption="The faint band around the trace is its 0.10 mm keep-out. When it touches other copper, the design-rule check flags the spot; when the copper itself touches, it is a short. The check knows only gaps, widths and the netlist, not whether the circuit is right."
      illustrative="drawn to scale; 0.25 mm traces, a 0.8 mm via pad on a 0.3 mm drill, and a 0.10 mm rule, which is one fabricator's published minimum for 2-layer, 1 oz boards."
      description={`A 0.25 mm signal trace runs between two pads, past a ground via, between two ground traces. Its straight run is ${y.toFixed(2)} mm from the top. Gap to the via: ${fmtGap(via.gap)}. Gap to the nearest ground trace: ${fmtGap(gnd.gap)}. Design-rule check: ${verdict}.`}
      controls={
        <>
          <Readout label="Gap to the via" value={fmtGap(via.gap)} tone={via.status === 'ok' ? undefined : 'bad'} />
          <Readout label="Gap to ground trace" value={fmtGap(gnd.gap)} tone={gnd.status === 'ok' ? undefined : 'bad'} />
          <Readout label="Rule" value={`${CLEARANCE.toFixed(2)} mm`} />
          <Readout label="Design-rule check" value={verdict} tone={pass ? 'good' : 'bad'} />
          <Button onClick={() => setY(START)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A trace routed past a via, with a live design-rule check" style={{ userSelect: 'none' }}>
        <rect width={W} height={H} fill="#c9b27a" />
        {/* ground copper */}
        {[S.gndTop, S.gndBottom].map((g, i) => (
          <line key={i} x1={px(g.a.x)} y1={px(g.a.y)} x2={px(g.b.x)} y2={px(g.b.y)} stroke={CU} strokeWidth={px(g.w)} />
        ))}
        <circle cx={px(S.via.x)} cy={px(S.via.y)} r={px(S.via.r)} fill={CU} />
        <circle cx={px(S.via.x)} cy={px(S.via.y)} r={px(S.via.drill / 2)} fill="#2b2118" />
        {/* keep-out band and the trace */}
        <polyline points={path} fill="none" stroke={pass ? ui.accent : BAD} strokeOpacity="0.22" strokeWidth={px(S.trace + 2 * CLEARANCE)} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={path} fill="none" stroke={ui.accent} strokeWidth={px(S.trace)} strokeLinejoin="round" strokeLinecap="round" />
        {/* the two pads of the signal net */}
        {[S.padA, S.padB].map((p, i) => (
          <rect key={i} x={px(p.x - p.w / 2)} y={px(p.y - p.h / 2)} width={px(p.w)} height={px(p.h)} rx="3" fill={ui.accent} />
        ))}

        {/* labels */}
        <g fontSize={15 * fs} fontWeight="700" fill={ui.ink} pointerEvents="none">
          <text x={px(0.3)} y={px(S.gndTop.a.y) - 12}>GND trace</text>
          <text x={px(0.3)} y={px(S.gndBottom.a.y) + 26}>GND trace</text>
          <text x={px(S.via.x) + 40} y={px(S.via.y) + 5}>GND via</text>
          <text x={px(S.padA.x)} y={px(S.padA.y + S.padA.h / 2) + 20} textAnchor="middle">pad</text>
          <text x={px(S.padB.x)} y={px(S.padB.y + S.padB.h / 2) + 20} textAnchor="middle">pad</text>
        </g>

        {/* violations */}
        {results.filter((r) => r.status !== 'ok').map((r) => (
          <g key={r.id} pointerEvents="none">
            <circle cx={px(r.at.x)} cy={px(r.at.y)} r="16" fill="none" stroke={BAD} strokeWidth="3" />
            <text x={px(r.at.x) + 22} y={px(r.at.y) + (r.id === 'gndBottom' ? -12 : r.id === 'gndTop' ? 26 : -14)} fontSize={15 * fs} fontWeight="800" fill={BAD} stroke="#fff" strokeWidth="4" paintOrder="stroke">
              {r.status === 'short' ? 'short' : `${r.gap.toFixed(2)} mm`}
            </text>
          </g>
        ))}

        {/* scale bar */}
        <g pointerEvents="none">
          <line x1={W - px(1) - 16} x2={W - 16} y1={H - 16} y2={H - 16} stroke={ui.ink} strokeWidth="3" />
          <text x={W - px(0.5) - 16} y={H - 24} textAnchor="middle" fontSize={13 * fs} fill={ui.ink}>1 mm</text>
        </g>

        <DragHandle
          svgRef={svgRef}
          x={px(mid.x)}
          y={px(mid.y)}
          axis="y"
          label="Height of the trace's straight run"
          valueText={`${y.toFixed(2)} mm, ${verdict}`}
          onDrag={({ y: py }) => setY(clampY(py / K))}
          onStep={(dir, big) => setY((v) => clampY(v - dir * (big ? 0.25 : 0.05)))}
        >
          <circle r="14" fill="#fff" stroke={ui.ink} strokeWidth="2.5" />
          <path d="M0 -9 l-5 6 h10 z M0 9 l-5 -6 h10 z" fill={ui.ink} />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
