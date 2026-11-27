import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { TPU, tpuPathGBs, tpuPeakTops, wsOutputCycle } from './systolicModel.js';

// The first TPU's compute path in the style of the paper's Figure 1. Blocks are clickable for detail;
// the learner drags the diagonal wavefront across the 256 x 256 array to see when outputs emerge.

const BLOCKS = {
  dram: { name: 'DDR3 weight memory', text: '8 GiB of off-chip DRAM holding the weights, read at 34 GB/s. The networks that use it most are memory-bound on this link.' },
  fifo: { name: 'Weight FIFO', text: 'Four 64 KiB tiles deep. While one weight tile is in the array the next is shifted in (256 cycles), so the shift is hidden only if a batch has at least 256 rows.' },
  mxu: { name: 'Matrix unit', text: '256 × 256 = 65,536 8-bit MACs, weight stationary. Each cycle it takes one 256-element input vector from the left and produces one 256-element partial sum at the bottom.' },
  ub: { name: 'Unified Buffer', text: '24 MiB of software-managed SRAM holding activations. It feeds the array through a 256-byte-wide path: 256 B × 700 MHz = 179.2 GB/s.' },
  acc: { name: 'Accumulators', text: '4 MiB of 32-bit accumulators, 4096 sets of 256. Sized from the roofline: about 1350 operations per weight byte to reach peak, rounded up to 2048 and doubled for double buffering.' },
  act: { name: 'Activation unit', text: 'Applies the non-linearity to the 32-bit sums and writes the results back into the Unified Buffer for the next layer.' },
};

export default function TpuMatrixUnitBlock() {
  const [sel, setSel] = useState('mxu');
  const [c, setC] = useState(180);
  const svgRef = useRef(null);
  const W = 720;
  const H = 520;
  const A = { x: 250, y: 170, s: 250 }; // array square
  const k = A.s / TPU.R; // px per PE
  const lastCycle = wsOutputCycle(TPU.C - 1);
  const firstOut = wsOutputCycle(0);
  const block = (id, x, y, w, h, fill, lines) => (
    <g key={id} onClick={() => setSel(id)} style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label={BLOCKS[id].name} aria-pressed={sel === id} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(id))} className="fk-drag">
      <rect x={x} y={y} width={w} height={h} rx="8" fill={fill} stroke={sel === id ? ui.accent : ui.ink2} strokeWidth={sel === id ? 3 : 1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={y + h / 2 + (i - (lines.length - 1) / 2) * 15 + 4} textAnchor="middle" fontSize={i === 0 ? 12.5 : 11} fontWeight={i === 0 ? 800 : 600} fill={ui.ink}>
          {l}
        </text>
      ))}
    </g>
  );
  const arrow = (x1, y1, x2, y2, label, lx, ly, anchor = 'start') => (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ui.ink} strokeWidth="2.5" markerEnd="url(#tpu-arrow)" />
      {label && (
        <text x={lx} y={ly} textAnchor={anchor} fontSize="10.5" fontWeight="700" fill={ui.ink2}>
          {label}
        </text>
      )}
    </g>
  );
  // wavefront: PEs with i + j = c (first input row); clip to the array
  const wf = [];
  for (const d of [c]) {
    const i0 = Math.max(0, d - (TPU.C - 1));
    const i1 = Math.min(TPU.R - 1, d);
    if (i0 <= i1) wf.push([A.x + (d - i0) * k, A.y + i0 * k, A.x + (d - i1) * k, A.y + i1 * k]);
  }
  const outCols = Math.max(0, Math.min(TPU.C, c - firstOut + 1));
  const handlePos = Math.min(c, 2 * (TPU.R - 1)) / 2;

  return (
    <FigureFrame
      title="The first TPU's matrix unit and how it is fed"
      kind="interactive"
      hint="Drag the orange wavefront handle across the array to see when results reach the accumulators, and click any block for its size and role."
      caption="Weights come down from DRAM through the weight FIFO and stay in the array; activations stream in from the Unified Buffer on the left; partial sums flow down and leave the bottom into the accumulators. The diagonal wavefront means the first output of a tile appears about 256 cycles after its first input."
      illustrative="block sizes are not to scale; the structure, sizes and widths follow Jouppi et al. (2017)."
      description={`First-generation TPU compute path. DDR3 weight memory (8 GiB, 34 GB/s) feeds a four-tile weight FIFO that loads the top of a 256 by 256 matrix unit. The 24 MiB Unified Buffer feeds the left side through a 256-byte path (179.2 GB/s at 700 MHz). The bottom of the array feeds 4 MiB of 32-bit accumulators (4096 × 256), then the activation unit, which writes back to the Unified Buffer. Peak ${tpuPeakTops().toFixed(2)} TOPS. Wavefront at cycle ${c}: ${outCols} of 256 columns have delivered the first input row's result.`}
      controls={
        <>
          <Readout label="Cycle after the first input enters" value={c} />
          <Readout label="Columns with a finished first-row sum" value={`${outCols} of 256`} />
          <Readout label="Input path" value={`${tpuPathGBs()} GB/s`} />
          <p style={{ margin: 0, flexBasis: '100%', fontSize: '0.92rem' }} aria-live="polite">
            <strong>{BLOCKS[sel].name}:</strong> {BLOCKS[sel].text}
          </p>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 760, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="TPU matrix unit block diagram">
        <defs>
          <marker id="tpu-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink} />
          </marker>
        </defs>
        {block('dram', A.x, 8, A.s, 44, '#efe4cf', ['DDR3 DRAM weight memory', '8 GiB · 34 GB/s'])}
        {arrow(A.x + A.s / 2, 54, A.x + A.s / 2, 80, '', 0, 0)}
        {block('fifo', A.x, 82, A.s, 50, '#e3f2e8', ['Weight FIFO', 'four 64 KiB tiles deep'])}
        {arrow(A.x + A.s / 2, 134, A.x + A.s / 2, A.y - 4, 'weights: 64 KiB tile in 256 cycles = 256 B per cycle', A.x + A.s / 2 + 8, 154)}
        {block('ub', 16, A.y + 40, 170, 120, '#dbe6fb', ['Unified Buffer', '24 MiB SRAM', 'activations'])}
        {arrow(188, A.y + A.s / 2, A.x - 4, A.y + A.s / 2, '256 B wide', 192, A.y + A.s / 2 - 8)}
        {/* matrix unit */}
        <g onClick={() => setSel('mxu')} style={{ cursor: 'pointer' }}>
          <rect x={A.x} y={A.y} width={A.s} height={A.s} fill="#f7efe0" stroke={sel === 'mxu' ? ui.accent : ui.ink} strokeWidth={sel === 'mxu' ? 3 : 2} />
          {Array.from({ length: 16 }, (_, i) => (
            <g key={i}>
              <line x1={A.x + i * 16 * k} x2={A.x + i * 16 * k} y1={A.y} y2={A.y + A.s} stroke="#e3d3b5" />
              <line x1={A.x} x2={A.x + A.s} y1={A.y + i * 16 * k} y2={A.y + i * 16 * k} stroke="#e3d3b5" />
            </g>
          ))}
          <polygon points={`${A.x},${A.y} ${A.x + Math.min(c, TPU.C - 1) * k},${A.y} ${wf.length ? `${wf[0][0]},${wf[0][1]} ${wf[0][2]},${wf[0][3]}` : ''} ${A.x},${A.y + Math.min(c, TPU.R - 1) * k}`} fill={ui.accent} opacity="0.13" />
          {wf.map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ui.accent} strokeWidth="3" />
          ))}
          <text x={A.x + A.s / 2} y={A.y + A.s - 14} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
            Matrix unit 256 × 256
          </text>
          <text x={A.x + A.s / 2} y={A.y + A.s - 30} textAnchor="middle" fontSize="11" fill={ui.ink2}>
            weights stay in place
          </text>
        </g>
        <DragHandle
          svgRef={svgRef}
          x={A.x + handlePos * k}
          y={A.y + handlePos * k}
          axis="xy"
          label="Wavefront cycle"
          valueText={`cycle ${c}, ${outCols} columns finished`}
          onDrag={(p) => setC(Math.max(0, Math.min(lastCycle, Math.round(((p.x - A.x) / k + (p.y - A.y) / k)))))}
          onStep={(dir, big) => setC(Math.max(0, Math.min(lastCycle, c + dir * (big ? 64 : 8))))}
        />
        {/* outputs */}
        <rect x={A.x} y={A.y + A.s + 2} width={outCols * k} height="6" fill={ui.ok} />
        {arrow(A.x + A.s / 2, A.y + A.s + 10, A.x + A.s / 2, A.y + A.s + 34, 'partial sums, 256 × 32-bit', A.x + A.s / 2 + 8, A.y + A.s + 26)}
        {block('acc', A.x, A.y + A.s + 36, A.s, 46, '#f3e1ee', ['Accumulators 4 MiB', '4096 × 256 × 32-bit'])}
        {block('act', A.x + A.s + 40, A.y + A.s + 36, 150, 46, '#fdf0dc', ['Activation unit', 'non-linearity'])}
        {arrow(A.x + A.s + 2, A.y + A.s + 59, A.x + A.s + 38, A.y + A.s + 59, '', 0, 0)}
        <path d={`M${A.x + A.s + 115},${A.y + A.s + 84} L${A.x + A.s + 115},${H - 8} L${100},${H - 8} L${100},${A.y + 164}`} fill="none" stroke={ui.ink} strokeWidth="2.5" markerEnd="url(#tpu-arrow)" />
        <text x={110} y={H - 16} fontSize="10.5" fontWeight="700" fill={ui.ink2}>
          results written back for the next layer
        </text>
        <text x={A.x + A.s + 14} y={A.y + 16} fontSize="11.5" fontWeight="800" fill={ui.accent}>
          wavefront: cycle {c}
        </text>
        <text x={A.x + A.s + 14} y={A.y + 34} fontSize="11" fill={ui.ink2}>
          first output leaves the bottom
        </text>
        <text x={A.x + A.s + 14} y={A.y + 49} fontSize="11" fill={ui.ink2}>
          at cycle {firstOut}; the last of the
        </text>
        <text x={A.x + A.s + 14} y={A.y + 64} fontSize="11" fill={ui.ink2}>
          first row at cycle {lastCycle}
        </text>
      </svg>
    </FigureFrame>
  );
}
