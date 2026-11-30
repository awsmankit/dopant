import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { OPC, SERIF_PRESET, bulge, cornerLoss, hammerheadForZero, maskRects, printedEnd, printedRuns, pullback } from './lithoModel.js';

// An L-shaped wire. Dashed: what the designer drew. Grey: the mask (orange: the corrections the learner
// drags out). Blue: what prints, from a blurred image of the mask. Drawing units are nanometres.
const { x0, x1, y0, y1 } = OPC.view;
const VW = x1 - x0;
const VH = y1 - y0 + 26;
const MAX_E = 40;
const MAX_H = 30;
const MAX_S = 44;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const f1 = (v) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
const E_FIX = hammerheadForZero();

function lossText(v) {
  if (Math.abs(v) < 0.5) return 'on target';
  return v > 0 ? `${f1(v)} nm short` : `${f1(-v)} nm too far`;
}

export default function OpcLineEnd() {
  const svgRef = useRef(null);
  const [e, setE] = useState(0);
  const [h, setH] = useState(0);
  const [s, setS] = useState(0);
  const rects = maskRects({ e, h, s });
  const runs = printedRuns(rects, OPC, 1);
  const pb = pullback(rects);
  const corner = cornerLoss(rects);
  const spill = bulge(rects);
  const endPrinted = printedEnd(rects);
  const { w, cornerY, endX } = OPC;
  const yc = cornerY - w / 2;

  return (
    <FigureFrame
      title="The mask is not the picture you want"
      kind="interactive"
      hint="Drag the orange handle at the line end out to grow a hammerhead until the line end is on target, then drag the corner handle to add a serif. Can you fill the corner without spilling?"
      caption="Light blurs the mask's image, so a plain copy of the layout prints with a short line end and a rounded corner. Optical proximity correction (OPC) adds shapes to the mask, such as a hammerhead at a line end and a serif at a corner, so the print lands where the designer drew. Corners can only be improved: a serif big enough to fill the corner makes the print spill outside the edges beside it."
      illustrative={`the image is the mask blurred by a Gaussian of ${OPC.sigma} nm and cut at the level that prints a long ${w} nm line at its drawn width. Real OPC uses full optical and resist models, and the sizes here are not from a real process.`}
      description={`An L-shaped wire ${w} nm wide. With a hammerhead ${f1(e)} nm long and ${f1(h)} nm wider on each side, and a corner serif ${f1(s)} nm across, the printed line end is ${lossText(pb)} of the drawn end and the outer corner is ${lossText(corner)} (measured along the diagonal); the print spills ${f1(spill)} nm outside the drawn edges. With no correction the end is ${f1(pullback(maskRects()))} nm short and the corner ${f1(cornerLoss(maskRects()))} nm short.`}
      controls={
        <>
          <Readout label="Line end" value={lossText(pb)} tone={Math.abs(pb) < 1 ? 'good' : 'bad'} />
          <Readout label="Outer corner" value={lossText(corner)} tone={Math.abs(corner) < 7 ? 'good' : 'bad'} />
          <Readout label="Spill outside the edge" value={spill < 0.5 ? 'none' : `${f1(spill)} nm`} tone={spill < 2 ? undefined : 'bad'} />
          <Button onClick={() => { setE(0); setH(0); setS(0); }}>No correction</Button>
          <Button onClick={() => { setE(E_FIX); setH(E_FIX / 2); setS(SERIF_PRESET); }}>Corrected</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`${x0} ${y0} ${VW} ${VH}`} style={{ maxWidth: 600, margin: '0 auto', display: 'block', userSelect: 'none' }} role="group" aria-label="Drawn shape, mask and printed shape">
        {/* mask */}
        {rects.map((r, i) => (
          <rect key={i} x={Math.max(r.x0, x0)} y={Math.max(r.y0, y0)} width={Math.min(r.x1, x1) - Math.max(r.x0, x0)} height={Math.min(r.y1, y1) - Math.max(r.y0, y0)}
            fill={r.part === 'opc' ? ui.accentSoft : '#c9c2b8'} opacity={r.part === 'opc' ? 0.75 : 1} />
        ))}
        {/* printed */}
        <path fill={ui.blue} opacity="0.5" d={runs.map((r) => `M${r.x0.toFixed(2)},${r.y - 0.5}h${(r.x1 - r.x0).toFixed(2)}v1h${(r.x0 - r.x1).toFixed(2)}z`).join('')} />
        {/* drawn outline */}
        <path d={`M0,${y0} L0,${cornerY} L${endX},${cornerY} L${endX},${cornerY - w} L${w},${cornerY - w} L${w},${y0}`} fill="none" stroke={ui.ink} strokeWidth="1.2" strokeDasharray="4 3" />
        {/* printed line end marker */}
        <line x1={endPrinted} x2={endPrinted} y1={yc - 26} y2={yc + 26} stroke={ui.blue} strokeWidth="1" />
        <text x={endX} y={cornerY - w - 8} fontSize="10" textAnchor="middle" fill={ui.ink}>drawn end</text>
        <text x={endPrinted - 3} y={yc + 34} fontSize="10" textAnchor="end" fill={ui.blue} fontWeight="700">prints to here</text>

        <DragHandle svgRef={svgRef} x={endX + e} y={cornerY + h} axis="xy" label="Hammerhead size" valueText={`${f1(e)} nanometres long`} hitRadius={12}
          onDrag={(p) => { setE(clamp(p.x - endX, 0, MAX_E)); setH(clamp(p.y - cornerY, 0, MAX_H)); }}
          onStep={(d, big) => { const v = clamp(e + d * (big ? 6 : 2), 0, MAX_E); setE(v); setH(Math.min(MAX_H, v / 2)); }}>
          <circle r="6" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <circle r="3.6" fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
        </DragHandle>
        <DragHandle svgRef={svgRef} x={-s / 2} y={cornerY + s / 2} axis="xy" label="Corner serif size" valueText={`${f1(s)} nanometres`} hitRadius={12}
          onDrag={(p) => setS(clamp(Math.max(-2 * p.x, 2 * (p.y - cornerY)), 0, MAX_S))}
          onStep={(d, big) => setS(clamp(s + d * (big ? 6 : 2), 0, MAX_S))}>
          <circle r="6" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <circle r="3.6" fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
        </DragHandle>

        {/* legend and scale bar */}
        <g fontSize="9.5" fill={ui.ink}>
          <line x1={80} x2={94} y1={36} y2={36} stroke={ui.ink} strokeDasharray="4 3" />
          <text x={98} y={39}>drawn by the designer</text>
          <rect x={80} y={46} width={14} height={8} fill="#c9c2b8" />
          <text x={98} y={53}>mask</text>
          <rect x={124} y={46} width={14} height={8} fill={ui.accentSoft} />
          <text x={142} y={53}>OPC additions</text>
          <rect x={80} y={60} width={14} height={8} fill={ui.blue} opacity="0.5" />
          <text x={98} y={67}>what prints</text>
          <line x1={180} x2={220} y1={y1 + 14} y2={y1 + 14} stroke={ui.ink} strokeWidth="1.5" />
          <text x={200} y={y1 + 24} textAnchor="middle">40 nm</text>
        </g>
      </svg>
    </FigureFrame>
  );
}
