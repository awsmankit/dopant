import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { achievable, attainable, decodeBound, decodeStep, peakOps, prefillTime, TARGETS } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: growing the array shortens prefill, but decode stays where the memory bus put it, and the
// array is mostly idle while decoding. So the compute-bound phase (prefill) decides the array size.

const SIDES = [8, 16, 32, 64];
const SIZES = [
  [8, 8],
  [8, 16],
  [16, 16],
  [16, 32],
  [32, 32],
  [32, 64],
  [64, 64],
];
const step1 = decodeStep();
const BW = achievable(64);
const DECODE = decodeBound(BW, step1.bytes); // 33.9 tokens/s, whatever the array

export default function ArraySize() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [rows, setRows] = useState(32);
  const [cols, setCols] = useState(32);
  const macs = rows * cols;
  const peak = peakOps(macs);
  const tPrefill = prefillTime(macs);
  const busy = attainable(step1.intensity, peak, BW) / peak;
  const okPrefill = tPrefill <= TARGETS.prefillSeconds;

  const W = narrow ? 380 : 680;
  const fs = narrow ? 13.5 : 13;
  const G = narrow ? 200 : 220; // pixels for a 64-wide array
  const gx = narrow ? (W - G) / 2 - 10 : 24;
  const gy = 40;
  const cell = G / 64;
  const bx = narrow ? 20 : gx + G + 60;
  const bw = W - 20 - bx;
  const by = narrow ? gy + G + 54 : 58;
  const H = narrow ? by + 190 : 296;
  const xt = linear([0, 6], [bx, bx + bw]);
  const xd = linear([0, 40], [bx, bx + bw]);

  const snapSide = (px) => SIDES.reduce((b, s) => (Math.abs(Math.log2(s / Math.max(1, px))) < Math.abs(Math.log2(b / Math.max(1, px))) ? s : b), 8);
  const onDrag = ({ x, y }) => {
    setCols(snapSide((x - gx) / cell));
    setRows(snapSide((y - gy) / cell));
  };
  const onStep = (d) => {
    const i = SIZES.findIndex(([r, c]) => r === rows && c === cols);
    const cur = i === -1 ? 4 : i;
    const [r, c] = SIZES[Math.max(0, Math.min(SIZES.length - 1, cur + d))];
    setRows(r);
    setCols(c);
  };

  const lines = [];
  for (let i = 0; i <= cols; i++) lines.push(<line key={`c${i}`} x1={gx + i * cell} x2={gx + i * cell} y1={gy} y2={gy + rows * cell} />);
  for (let j = 0; j <= rows; j++) lines.push(<line key={`r${j}`} x1={gx} x2={gx + cols * cell} y1={gy + j * cell} y2={gy + j * cell} />);

  const barH = 28;
  const tBar = Math.min(tPrefill, 6);

  return (
    <FigureFrame
      title="Prefill sets the array size"
      kind="interactive"
      hint="Drag the orange corner of the array to add or remove rows and columns of MACs."
      caption="More MACs finish the 512-token prompt sooner, but decode stays at 33.9 tokens/s because the memory bus sets it. While decoding, most of the array waits for weights."
      illustrative="design-exercise numbers: 800 MHz clock and 60 % of peak sustained in prefill are assumptions; decode uses 47.8 GB/s of memory bandwidth."
      description={`${rows} × ${cols} = ${macs} MACs, ${(peak / 1e12).toFixed(2)} TOPS peak. Prefill of 512 tokens takes ${tPrefill.toFixed(2)} s against a 2 s target (${okPrefill ? 'met' : 'missed'}). Decode stays at ${DECODE.toFixed(1)} tokens per second, using ${(busy * 100).toFixed(1)} % of the array.`}
      controls={
        <>
          <Readout label="MACs" value={`${rows} × ${cols} = ${macs.toLocaleString('en-GB')}`} />
          <Readout label="Peak at 800 MHz" value={`${(peak / 1e12).toFixed(2)} TOPS`} />
          <Readout label="Array busy in decode" value={`${(busy * 100).toFixed(1)} %`} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A MAC array and the time it needs">
          <text x={gx} y={gy - 14} fontSize={fs} fontWeight="800" fill={ui.ink}>MAC array: {rows} rows × {cols} columns</text>
          <rect x={gx} y={gy} width={G} height={G} fill="none" stroke={ui.ink2} strokeDasharray="4 4" opacity="0.5" />
          <rect x={gx} y={gy} width={cols * cell} height={rows * cell} fill={ui.accentSoft} opacity="0.35" />
          <g stroke={ui.accent} strokeWidth="0.6" opacity="0.8">{lines}</g>
          <rect x={gx} y={gy} width={cols * cell} height={rows * cell} fill="none" stroke={ui.accent} strokeWidth="2" />
          <text x={gx + G / 2} y={gy + G + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>dashed: 64 × 64 = 4,096 MACs</text>
          <DragHandle
            svgRef={svgRef}
            x={gx + cols * cell}
            y={gy + rows * cell}
            axis="xy"
            label="Array size"
            valueText={`${rows} by ${cols}, ${macs} MACs`}
            onDrag={onDrag}
            onStep={onStep}
          />

          <text x={bx} y={by - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>Prefill, 512 tokens: {tPrefill.toFixed(2)} s</text>
          <rect x={bx} y={by} width={bw} height={barH} fill={ui.grid} opacity="0.5" />
          <rect x={bx} y={by} width={xt(tBar) - bx} height={barH} fill={okPrefill ? ui.ok : ui.bad} />
          <line x1={xt(2)} x2={xt(2)} y1={by - 4} y2={by + barH + 4} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
          <text x={xt(2) + 4} y={by + barH + 16} fontSize={fs - 1} fill={ui.ink}>target 2 s</text>
          {tPrefill > 6 && <text x={bx + bw - 4} y={by + barH / 2 + 5} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill="#fff">off scale →</text>}

          <text x={bx} y={by + 76} fontSize={fs} fontWeight="800" fill={ui.ink}>Decode: {DECODE.toFixed(1)} tokens/s</text>
          <rect x={bx} y={by + 88} width={bw} height={barH} fill={ui.grid} opacity="0.5" />
          <rect x={bx} y={by + 88} width={xd(DECODE) - bx} height={barH} fill={ui.blue} />
          <line x1={xd(20)} x2={xd(20)} y1={by + 84} y2={by + 88 + barH + 4} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
          <text x={xd(20) + 4} y={by + 88 + barH + 16} fontSize={fs - 1} fill={ui.ink}>target 20</text>
          <text x={bx} y={by + 88 + barH + 36} fontSize={fs - 1} fill={ui.ink2}>set by memory: same for every array</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
