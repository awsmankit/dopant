import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { LEVELS, onChipBytes, fastestThatFits, WORKING_SETS } from './memoryModel.js';
import { LogTicksX, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// A100-class memory hierarchy: chip-wide capacity bars on a log axis, with bandwidth and manager. The
// learner drags a working-set size along the capacity axis and sees which level is the fastest that
// can hold it.

const B_MIN = 1e4;
const B_MAX = 1e12;
const bytes = (b) => si(b, 'B');

export default function AcceleratorMemoryHierarchy() {
  const [logB, setLogB] = useState(Math.log10(WORKING_SETS[2].bytes));
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 720;
  const rowH = narrow ? 84 : 60;
  const M = { l: narrow ? 12 : 150, r: 18, t: 40 };
  const H = M.t + LEVELS.length * rowH + 54;
  const x = log10([B_MIN, B_MAX], [M.l, W - M.r]);
  const size = 10 ** logB;
  const fit = fastestThatFits(size);
  const clampLog = (v) => Math.min(Math.log10(B_MAX), Math.max(Math.log10(B_MIN), v));
  const chip = onChipBytes();
  const fs = narrow ? 13.5 : 12.5;

  return (
    <FigureFrame
      title="The memory hierarchy of an A100-class accelerator"
      kind="interactive"
      hint="Drag the orange marker to the size of your data, or pick one below, and see the fastest memory that can hold it."
      caption="Capacity grows by orders of magnitude as you move away from the arithmetic units while bandwidth falls, and each level has a different manager. All on-chip SRAM together is about 87 MiB, 0.7% of the 12.9 GB weight set: on-chip memory holds tiles and partial results, never the model."
      illustrative="L1/shared and register bandwidths are not stated per level in the sources; the 19 TB/s SRAM figure is the FlashAttention paper's on-chip number."
      description={`Levels from the arithmetic outward: registers 256 KB per SM (27,648 KB in total, managed by the compiler); L1 and shared memory up to 192 KB per SM (about 19 TB/s for on-chip SRAM per FlashAttention); L2 cache 40 MB (hardware-managed); HBM2 40 GB at 1555 GB/s (managed by the programmer and runtime); host memory over PCIe. Working set of ${bytes(size)}: the fastest level that holds it chip-wide is ${fit.name}.`}
      controls={
        <>
          <Readout label="Working set" value={bytes(size)} />
          <Readout label="Fastest level that holds it" value={fit.name} tone={['reg', 'smem', 'l2'].includes(fit.id) ? 'good' : undefined} />
          <Readout label="All on-chip SRAM" value={`about ${Math.round(chip / 1024 / 1024)} MB`} />
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Try a working set</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {WORKING_SETS.map((w) => (
                <Button key={w.label} onClick={() => setLogB(Math.log10(w.bytes))}>
                  {w.label} ({bytes(w.bytes)})
                </Button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Memory levels with capacity bars and a draggable working-set marker">
        <text x={M.l} y={18} fontSize={fs} fontWeight="800" fill={ui.ink2}>
          ↑ closer to the arithmetic: faster, smaller
        </text>
        <LogTicksX x={x} y0={M.t - 8} y1={H - 40} ticks={[1e4, 1e6, 1e8, 1e10, 1e12]} format={(v) => bytes(v)} label="capacity, whole chip (log scale)" fs={fs - 1} />
        {LEVELS.map((l, r) => {
          const y0 = M.t + r * rowH;
          const fits = l.total === null || l.total >= size;
          const best = l.id === fit.id;
          return (
            <g key={l.id} opacity={fits ? 1 : 0.4}>
              {best && <rect x={2} y={y0 - 4} width={W - 4} height={rowH - 4} rx="8" fill="#fff3df" stroke={ui.accent} strokeWidth="1.5" />}
              <text x={narrow ? M.l : 10} y={y0 + (narrow ? 12 : 18)} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
                {l.name}
              </text>
              {l.total !== null ? (
                <rect x={M.l} y={y0 + (narrow ? 18 : 6)} width={Math.max(2, x(l.total) - M.l)} height="18" rx="3" fill={l.id === 'hbm' ? ui.blue : l.id === 'l2' ? '#5a7fc4' : '#8aa6d8'} />
              ) : (
                <rect x={M.l} y={y0 + (narrow ? 18 : 6)} width={W - M.r - M.l} height="18" rx="3" fill="url(#mh-hatch)" />
              )}
              <HaloText x={M.l + 6} y={y0 + (narrow ? 31 : 19)} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
                {l.total !== null ? l.label : 'server DRAM, size varies'}
              </HaloText>
              <text x={M.l} y={y0 + (narrow ? 52 : 42)} fontSize={fs - 1.5} fill={ui.ink2}>
                {l.note}
                {l.bandwidth ? ` · ${l.bandwidth}` : ''}
                {narrow ? '' : ` · managed by ${l.manager}`}
              </text>
              {narrow && (
                <text x={M.l} y={y0 + 68} fontSize={fs - 1.5} fill={ui.ink2}>
                  managed by {l.manager}
                </text>
              )}
            </g>
          );
        })}
        <defs>
          <pattern id="mh-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#efe4cf" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#c9b48c" strokeWidth="3" />
          </pattern>
        </defs>
        <line x1={x(size)} x2={x(size)} y1={M.t - 10} y2={H - 40} stroke={ui.accent} strokeWidth="2" />
        <DragHandle
          svgRef={svgRef}
          x={x(size)}
          y={H - 40}
          axis="x"
          label="Working-set size"
          valueText={`${bytes(size)}, fastest level that holds it: ${fit.name}`}
          onDrag={(p) => setLogB(clampLog(Math.log10(x.invert(p.x))))}
          onStep={(dir, big) => setLogB(clampLog(logB + dir * (big ? 1 : 0.1)))}
        />
      </svg>
    </FigureFrame>
  );
}
