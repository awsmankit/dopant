import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { DEMO_DRAGGED, DEMO_WEIGHTS, QMAX, int8View, scaleFor } from './edgeAiModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, clamp } from './layout.js';

// A row of weights on a number line, the int8 grid laid over it, and a zoomed strip that shows how
// one chosen weight is rounded to a whole number. Dragging the orange weight past the others
// stretches the grid for all of them.

const LIM = 1.2;
const f4 = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(4);

export default function Int8Line() {
  const [svgRef, narrow] = useNarrow();
  const [dragged, setDragged] = useState(DEMO_DRAGGED);
  const [sel, setSel] = useState(3);

  const W = narrow ? 340 : 700;
  const fs = narrow ? 15 : 14;
  const M = 24;
  const xs = linear([-LIM, LIM], [M, W - M]);
  const lineY = 92;
  const zoomY = 230;
  const H = zoomY + 92;

  const weights = [...DEMO_WEIGHTS, dragged];
  const scale = scaleFor(weights);
  const maxW = scale * QMAX;
  const selW = sel === 'drag' ? dragged : DEMO_WEIGHTS[sel];
  const v = int8View(selW, scale);

  // zoomed strip: 9 steps around the stored value
  const half = 4.5;
  const zs = linear([v.q - half, v.q + half], [M, W - M]);
  const zTicks = [];
  for (let q = Math.ceil(v.q - half); q <= Math.floor(v.q + half); q++) if (Math.abs(q) <= QMAX) zTicks.push(q);
  const zX = (w) => zs(w / scale);

  const grid = [];
  for (let q = -QMAX; q <= QMAX; q++) grid.push(xs(q * scale));

  return (
    <FigureFrame
      title="Storing weights as int8"
      kind="interactive"
      hint="Drag the orange weight further out, then click any weight to zoom in on how it is rounded."
      caption="The largest weight sets the scale: it becomes 127, and the range holds 255 evenly spaced values. Every weight is rounded to the nearest of them, so the error is at most half a step. Drag the orange weight outwards and every step gets wider, so the small weights lose precision."
      illustrative="eight made-up weights and one scale for the whole row; real tools may use one scale per output channel."
      description={`Largest weight ${maxW.toFixed(3)}, so the scale is ${maxW.toFixed(3)} ÷ 127 = ${scale.toFixed(5)}. The chosen weight ${f4(selW)} is stored as ${v.q} and comes back as ${f4(v.back)}, an error of ${f4(v.error)}.`}
      controls={
        <>
          <Readout label="Scale (one step)" value={`${maxW.toFixed(3)} ÷ 127 = ${scale.toFixed(5)}`} />
          <Readout label="Chosen weight" value={`${f4(selW)} → ${v.q}`} />
          <Readout label="Comes back as" value={f4(v.back)} />
          <Readout label="Error" value={f4(v.error)} tone={Math.abs(v.error) > 0.004 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Weights on a number line with the int8 grid">
        {/* int8 range and grid */}
        <rect x={xs(-maxW)} y={lineY - 16} width={xs(maxW) - xs(-maxW)} height="32" fill={ui.accent} opacity="0.08" />
        {grid.map((x, i) => (
          <line key={i} x1={x} x2={x} y1={lineY - 12} y2={lineY + 12} stroke={ui.accent} strokeWidth="0.6" opacity="0.5" />
        ))}
        <line x1={M} x2={W - M} y1={lineY} y2={lineY} stroke={ui.ink} strokeWidth="1.5" />
        {[-1, -0.5, 0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={xs(t)} x2={xs(t)} y1={lineY + 14} y2={lineY + 20} stroke={ui.ink2} />
            <text x={xs(t)} y={lineY + 36} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{t === 0 ? '0' : t.toFixed(1).replace('-', '−')}</text>
          </g>
        ))}
        <text x={xs(-maxW)} y={lineY - 24} textAnchor="middle" fontSize={fs - 1} fill={ui.accent} fontWeight="700">−127</text>
        <text x={xs(maxW)} y={lineY - 24} textAnchor="middle" fontSize={fs - 1} fill={ui.accent} fontWeight="700">127</text>
        <text x={W / 2} y={22} textAnchor="middle" fontSize={fs} fill={ui.ink}>
          255 values from −127 to 127, <tspan fontWeight="800" fill={ui.accent}>{scale.toFixed(4)}</tspan> apart
        </text>

        {/* weights */}
        {DEMO_WEIGHTS.map((w, i) => (
          <SvgButton key={i} onClick={() => setSel(i)} label={`Zoom in on weight ${f4(w)}`} pressed={sel === i}>
            <circle cx={xs(w)} cy={lineY} r="14" fill="transparent" />
            <circle cx={xs(w)} cy={lineY} r={sel === i ? 7 : 5.5} fill={ui.blue} stroke={sel === i ? ui.ink : '#fff'} strokeWidth="2" />
          </SvgButton>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={xs(dragged)}
          y={lineY}
          axis="x"
          label="The orange weight"
          valueText={`weight ${f4(dragged)}, scale ${scale.toFixed(5)}`}
          onDrag={({ x }) => {
            setDragged(Math.round(clamp(xs.invert(x), -LIM, LIM) * 100) / 100 || 0.01);
            setSel('drag');
          }}
          onStep={(dir, big) => {
            setDragged((d) => Math.round(clamp(d + dir * (big ? 0.1 : 0.02), -LIM, LIM) * 100) / 100 || 0.01);
            setSel('drag');
          }}
        />

        {/* zoom connector */}
        <path
          d={`M${xs(selW) - 3},${lineY + 42} L${M},${zoomY - 34} M${xs(selW) + 3},${lineY + 42} L${W - M},${zoomY - 34}`}
          stroke={ui.ink2}
          strokeDasharray="3 4"
          fill="none"
        />
        <rect x={M} y={zoomY - 34} width={W - 2 * M} height="68" rx="6" fill="#fffaf0" stroke={ui.ink2} />
        <text x={M + 8} y={zoomY - 18} fontSize={fs - 2} fill={ui.ink2}>zoomed in on one weight</text>
        <line x1={M + 4} x2={W - M - 4} y1={zoomY + 8} y2={zoomY + 8} stroke={ui.ink} />
        {zTicks.map((q) => (
          <g key={q}>
            <line x1={zs(q)} x2={zs(q)} y1={zoomY} y2={zoomY + 16} stroke={ui.accent} strokeWidth="1.5" />
            <text x={zs(q)} y={zoomY + 30} textAnchor="middle" fontSize={fs - 2} fill={q === v.q ? ui.accent : ui.ink2} fontWeight={q === v.q ? 800 : 400}>{q}</text>
          </g>
        ))}
        <line x1={zX(selW)} x2={zX(v.back)} y1={zoomY - 2} y2={zoomY - 2} stroke={ui.bad} strokeWidth="3" />
        <circle cx={zX(v.back)} cy={zoomY + 8} r="6" fill={ui.accent} />
        <path d={`M${zX(selW)},${zoomY + 8} l-6,-12 h12 z`} fill={ui.blue} />
        {narrow ? (
          <text x={W / 2} y={zoomY + 58} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>
            <tspan fill={ui.blue} fontWeight="700">{f4(selW)}</tspan>
            {' → '}
            <tspan fill={ui.accent} fontWeight="800">{v.q}</tspan>
            {` → ${f4(v.back)}`}
          </text>
        ) : (
          <text x={W / 2} y={zoomY + 58} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>
            <tspan fill={ui.blue} fontWeight="700">true {f4(selW)}</tspan>
            {'  →  stored as '}
            <tspan fill={ui.accent} fontWeight="800">{v.q}</tspan>
            {`  →  ${v.q} × ${scale.toFixed(5)} = ${f4(v.back)}`}
          </text>
        )}
      </svg>
    </FigureFrame>
  );
}
