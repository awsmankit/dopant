import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle, useSvgDrag } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { convMacs, convOut, convWeights, fmtCount } from './edgeAiModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, clamp } from './layout.js';

// A 12 × 12 grey image and the output of a convolution over it. The learner drags the kernel window
// across the image (lighting the one output number it makes), drags its corner to change the kernel
// size, and clicks the output stack to add channels.

const N = 12;
const IN_C = 1;
const KS = [1, 3, 5];
const MAX_C = 8;
const shade = (i, j) => {
  const v = 0.55 + 0.3 * Math.sin(i * 0.8 + 0.4) * Math.cos(j * 0.55) + 0.12 * Math.cos((i + j) * 1.3);
  const g = Math.round(clamp(v, 0, 1) * 200 + 30);
  return `rgb(${g},${g},${g})`;
};

export default function ConvWindow() {
  const [svgRef, narrow] = useNarrow();
  const [k, setK] = useState(3);
  const [outC, setOutC] = useState(8);
  const [pos, setPos] = useState({ r: 2, c: 3 });

  const W = narrow ? 320 : 700;
  const fs = narrow ? 15 : 14;
  const cell = narrow ? 20 : 21;
  const inX = narrow ? 16 : 30;
  const y0 = narrow ? 36 : 44 + (MAX_C - 1) * 6;
  const off = narrow ? 4 : 6;
  const outX = narrow ? 16 : 400;
  

  const out = convOut(N, k);
  const r = Math.min(pos.r, out - 1);
  const c = Math.min(pos.c, out - 1);
  const layer = { outH: out, outW: out, outC, kH: k, kW: k, inC: IN_C };
  const macs = convMacs(layer);
  const weights = convWeights(layer);

  const grab = useRef(null);
  const drag = useSvgDrag(
    svgRef,
    (p) => {
      if (grab.current === null) grab.current = { dx: p.x - (inX + c * cell), dy: p.y - (y0 + r * cell) };
      const nc = Math.round((p.x - grab.current.dx - inX) / cell);
      const nr = Math.round((p.y - grab.current.dy - y0) / cell);
      setPos({ r: clamp(nr, 0, out - 1), c: clamp(nc, 0, out - 1) });
    },
    () => {
      grab.current = null;
    },
  );
  const onKey = (e) => {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    setPos({ r: clamp(r + d[0], 0, out - 1), c: clamp(c + d[1], 0, out - 1) });
  };
  const setKernel = (nk) => {
    const no = convOut(N, nk);
    setK(nk);
    setPos({ r: Math.min(r, no - 1), c: Math.min(c, no - 1) });
  };

  const wx = inX + c * cell;
  const wy = y0 + r * cell;
  const outTitleY = narrow ? y0 + N * cell + 30 : 24;
  const front = { x: outX, y: narrow ? outTitleY + 16 + (MAX_C - 1) * off : y0 };
  const bottom = narrow ? front.y + N * cell : y0 + N * cell;
  const H = bottom + 66;
  const oCell = cell;

  return (
    <FigureFrame
      title="A convolution: few weights, many MACs"
      kind="interactive"
      hint="Drag the orange window across the image, drag its corner to change the kernel size, and click the output stack to add channels."
      caption="Each output number takes k × k × input channels MACs, and every position reuses the same weights. So the MACs grow with the output size while the weights stay few: here each weight is used once for every output position."
      illustrative="a 12 × 12 grey image (1 input channel), a step of 1 and no padding, so the output is 12 − k + 1 wide."
      description={`A ${k} × ${k} kernel on a 12 × 12 grey image gives an output of ${out} × ${out}, with ${outC} channels. Each output number takes ${k} × ${k} × 1 = ${k * k} MACs. Total ${out} × ${out} × ${outC} × ${k} × ${k} × 1 = ${macs} MACs from ${weights} weights; each weight is used ${out * out} times. The window is at row ${r + 1}, column ${c + 1}.`}
      controls={
        <>
          <Readout label="Output" value={`${out} × ${out} × ${outC}`} />
          <Readout label="MACs per output number" value={`${k} × ${k} × 1 = ${k * k}`} />
          <Readout label="Total MACs" value={fmtCount(macs)} />
          <Readout label="Weights" value={weights} />
          <Button onClick={() => setOutC((n) => Math.max(1, n - 1))} disabled={outC <= 1}>− channel</Button>
          <Button onClick={() => setOutC((n) => Math.min(MAX_C, n + 1))} disabled={outC >= MAX_C}>+ channel</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A kernel window sliding over an image, and the output it makes">
        <text x={inX} y={narrow ? 24 : 24} fontSize={fs} fontWeight="700" fill={ui.ink}>input 12 × 12</text>
        <text x={outX} y={outTitleY} fontSize={fs} fontWeight="700" fill={ui.ink}>{`output ${out} × ${out} × ${outC}`}</text>

        {/* input image */}
        {Array.from({ length: N }, (_, i) =>
          Array.from({ length: N }, (_, j) => (
            <rect key={`${i}-${j}`} x={inX + j * cell} y={y0 + i * cell} width={cell - 1} height={cell - 1} fill={shade(i, j)} />
          )),
        )}

        {/* output stack: back channels as outlines, front one as a grid */}
        <SvgButton onClick={() => setOutC((n) => (n >= MAX_C ? 1 : n + 1))} label={`Output channels: ${outC}. Click to add one.`}>
          {Array.from({ length: outC }, (_, ch) => outC - 1 - ch).map((ch) => (
            <rect
              key={ch}
              x={front.x + ch * off}
              y={front.y - ch * off}
              width={out * oCell}
              height={out * oCell}
              fill={ch === 0 ? '#fffaf0' : '#f6e3c3'}
              stroke={ui.ink2}
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: out }, (_, i) =>
            Array.from({ length: out }, (_, j) => (
              <rect
                key={`${i}-${j}`}
                x={front.x + j * oCell + 1}
                y={front.y + i * oCell + 1}
                width={oCell - 2}
                height={oCell - 2}
                fill={i === r && j === c ? ui.accent : ui.blue}
                opacity={i === r && j === c ? 1 : 0.16}
              />
            )),
          )}
        </SvgButton>

        {/* lines from the window to its output number */}
        <path
          d={`M${wx + k * cell},${wy} L${front.x + c * oCell},${front.y + r * oCell} M${wx + k * cell},${wy + k * cell} L${front.x + c * oCell},${front.y + (r + 1) * oCell}`}
          stroke={ui.accent}
          strokeWidth="1.5"
          strokeDasharray="4 3"
          fill="none"
        />

        {/* the window */}
        <g
          {...drag}
          role="slider"
          tabIndex={0}
          aria-label="Kernel window position"
          aria-valuetext={`row ${r + 1}, column ${c + 1}`}
          onKeyDown={onKey}
          className="fk-drag"
        >
          <rect x={wx} y={wy} width={k * cell} height={k * cell} fill={ui.accent} fillOpacity="0.22" stroke={ui.accent} strokeWidth="3" />
          {k > 1 &&
            Array.from({ length: k - 1 }, (_, i) => (
              <g key={i}>
                <line x1={wx + (i + 1) * cell} x2={wx + (i + 1) * cell} y1={wy} y2={wy + k * cell} stroke={ui.accent} strokeWidth="1" />
                <line x1={wx} x2={wx + k * cell} y1={wy + (i + 1) * cell} y2={wy + (i + 1) * cell} stroke={ui.accent} strokeWidth="1" />
              </g>
            ))}
        </g>
        <DragHandle
          svgRef={svgRef}
          x={wx + k * cell}
          y={wy + k * cell}
          label="Kernel size"
          valueText={`${k} by ${k}`}
          onDrag={({ x, y }) => {
            const want = Math.max((x - wx) / cell, (y - wy) / cell);
            const nk = KS.reduce((best, s) => (Math.abs(s - want) < Math.abs(best - want) ? s : best), KS[0]);
            if (nk !== k) setKernel(nk);
          }}
          onStep={(dir) => setKernel(KS[clamp(KS.indexOf(k) + dir, 0, KS.length - 1)])}
        />

        <text x={inX} y={bottom + 28} fontSize={fs} fill={ui.ink}>
          {narrow ? `${out} × ${out} × ${outC} × ${k * k} = ` : `${out} × ${out} × ${outC} outputs × ${k * k} MACs = `}
          <tspan fontWeight="800">{`${fmtCount(macs)} MACs`}</tspan>
        </text>
        <text x={inX} y={bottom + 52} fontSize={fs} fill={ui.ink2}>
          {narrow ? `${weights} weights, each used ${out * out} times` : `from only ${weights} weights, each used ${out * out} times`}
        </text>
      </svg>
    </FigureFrame>
  );
}
