import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { copyWork, DMA_SETUP_WRITES } from './ioModel.js';

// The same buffer copied two ways. The learner drags the end of the buffer to change its size; the
// CPU's share of the work grows with the size when it copies, and stays at four register writes and one
// interrupt when a DMA engine copies.

const MAX = 16384;
const MIN = 256;
const n = (v) => v.toLocaleString('en-US');
const size = (b) => (b >= 1024 ? `${n(b / 1024)} KiB` : `${b} B`);

export default function DmaOffload() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const svgRef = useRef(null);
  const [bytes, setBytes] = useState(4096);
  const w = copyWork(bytes);

  const W = narrow ? 350 : 720;
  const fs = narrow ? 11.5 : 13;
  const m = narrow ? 10 : 16;
  const labelW = narrow ? 70 : 120;
  const x0 = m + labelW;
  const x1 = W - m - 8;
  const bufY = 36;
  const sx = (b) => x0 + (b / MAX) * (x1 - x0);
  const tx = (steps) => x0 + (steps / copyWork(MAX).cpu.instructions) * (x1 - x0); // time axis
  const laneH = 22;
  const aY = bufY + 78;
  const bY = aY + 92;
  const H = bY + 2 * (laneH + 8) + 44;

  const clamp = (b) => Math.max(MIN, Math.min(MAX, Math.round(b / 256) * 256));
  const copyEnd = tx(w.cpu.instructions);
  const setupEnd = x0 + Math.max(8, tx(DMA_SETUP_WRITES) - x0);
  const irqW = 10;

  const lane = (y, label) => (
    <text x={m} y={y + laneH / 2 + 4} fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>
      {label}
    </text>
  );

  return (
    <FigureFrame
      title="DMA takes the copy off the CPU"
      kind="interactive"
      hint="Drag the orange handle to make the buffer bigger or smaller."
      caption="When the CPU copies, its work grows with the buffer: one load and one store per 4-byte word. With DMA, the CPU writes four registers, does other work, and handles one interrupt at the end, whatever the size."
      illustrative="the time axis is not to scale for any real chip, and the DMA engine is drawn moving data at the same rate as the CPU; real engines usually move longer bursts."
      description={`Buffer of ${n(bytes)} bytes. CPU copy: ${n(w.cpu.loads)} loads and ${n(w.cpu.stores)} stores, the CPU busy throughout. DMA copy: the CPU writes ${DMA_SETUP_WRITES} registers (source, destination, length, start), is free while the DMA engine moves the data, then handles 1 interrupt.`}
      controls={
        <>
          <Readout label="Buffer" value={size(bytes)} />
          <Readout label="CPU copies" value={`${n(w.cpu.loads)} loads + ${n(w.cpu.stores)} stores`} tone="bad" />
          <Readout label="DMA copies" value={`${DMA_SETUP_WRITES} register writes + 1 interrupt`} tone="good" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="CPU copy against DMA copy" style={{ userSelect: 'none' }}>
          {/* the buffer */}
          <text x={m} y={bufY + 15} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Buffer
          </text>
          <rect x={x0} y={bufY} width={x1 - x0} height={20} fill={ui.grid} stroke={ui.ink2} strokeWidth="0.8" />
          <rect x={x0} y={bufY} width={sx(bytes) - x0} height={20} fill="#f3c9a3" stroke={ui.ink2} strokeWidth="0.8" />
          {[4096, 8192, 12288].map((b) => (
            <line key={b} x1={sx(b)} x2={sx(b)} y1={bufY + 20} y2={bufY + 26} stroke={ui.ink2} />
          ))}
          <text x={x0} y={bufY + 36} fontSize={fs - 2} fill={ui.ink2}>
            0
          </text>
          <text x={x1} y={bufY + 36} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>
            16 KiB
          </text>
          <text x={Math.min(Math.max(sx(bytes), x0 + 50), x1 - 50)} y={bufY - 8} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>
            {n(bytes)} bytes
          </text>
          <DragHandle
            svgRef={svgRef}
            x={sx(bytes)}
            y={bufY + 10}
            axis="x"
            label="Buffer size"
            valueText={`${n(bytes)} bytes`}
            onDrag={({ x }) => setBytes(clamp(((x - x0) / (x1 - x0)) * MAX))}
            onStep={(dir, big) => setBytes((b) => clamp(b + dir * (big ? 4096 : 512)))}
          />

          {/* A: the CPU copies */}
          <text x={m} y={aY - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            The CPU copies it
          </text>
          {lane(aY, 'CPU')}
          <rect x={x0} y={aY} width={x1 - x0} height={laneH} fill="none" stroke={ui.grid} />
          <rect x={x0} y={aY} width={copyEnd - x0} height={laneH} fill={ui.bad} opacity="0.75" />
          <text x={x0 + 6} y={aY + laneH / 2 + 4} fontSize={fs - 1.5} fontWeight="700" fill="#fff">
            {copyEnd - x0 > (narrow ? 150 : 230) ? `load, store, load, store … ${n(w.cpu.stores)} times` : 'busy'}
          </text>
          {lane(aY + laneH + 8, narrow ? 'other code' : 'other work')}
          <text x={x0 + 6} y={aY + laneH + 8 + laneH / 2 + 4} fontSize={fs - 1.5} fill={ui.ink2} fontStyle="italic">
            has to wait until the copy is done
          </text>

          {/* B: the DMA engine copies */}
          <text x={m} y={bY - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            A DMA engine copies it
          </text>
          {lane(bY, 'CPU')}
          <rect x={x0} y={bY} width={x1 - x0} height={laneH} fill="none" stroke={ui.grid} />
          <rect x={x0} y={bY} width={setupEnd - x0} height={laneH} fill={ui.accent} />
          <rect x={setupEnd} y={bY} width={Math.max(0, x1 - setupEnd)} height={laneH} fill={ui.ok} opacity="0.25" />
          <text
            x={x1 - copyEnd - irqW > copyEnd - setupEnd ? copyEnd + irqW + 6 : setupEnd + 6}
            y={bY + laneH / 2 + 4}
            fontSize={fs - 1.5}
            fill={ui.ok}
            fontWeight="700"
          >
            {Math.max(x1 - copyEnd - irqW, copyEnd - setupEnd) > (narrow ? 90 : 150) ? (narrow ? 'free: other work' : 'free: runs other work') : 'free'}
          </text>
          <rect x={copyEnd} y={bY} width={irqW} height={laneH} fill={ui.blue} />
          {lane(bY + laneH + 8, narrow ? 'DMA' : 'DMA engine')}
          <rect x={setupEnd} y={bY + laneH + 8} width={Math.max(2, copyEnd - setupEnd)} height={laneH} fill={ui.ink2} opacity="0.55" />
          <path d={`M${copyEnd},${bY + laneH + 8} L${copyEnd + irqW / 2},${bY + laneH + 2}`} stroke={ui.blue} strokeWidth="2" />
          <g fontSize={fs - 2} fill={ui.ink2}>
            <text x={x0} y={bY + 2 * (laneH + 8) + 14}>
              <tspan fill={ui.accent} fontWeight="800">■</tspan> 4 register writes: SRC, DST, LEN, start
            </text>
            <text x={x0} y={bY + 2 * (laneH + 8) + 30}>
              <tspan fill={ui.blue} fontWeight="800">■</tspan> one interrupt: copy done
            </text>
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
