import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { strideRun, STRIDES, PAGE_SIZES, ARRAY_BYTES, ARRAY_BASE, TLB_ENTRIES, COST, averageCycles } from './vmModel.js';

// A program reads a 16 KiB array, one read every `stride` bytes. The learner drags the step on the
// ruler (and may switch to 2 MiB pages); ticks on the array show which reads hit the TLB and which
// missed and needed a page walk, and the bar shows the average cost per read.

const hex = (v) => `0x${v.toString(16)}`;
const bytes = (b) => (b >= 1024 ? `${b / 1024} KiB` : `${b} B`);

export default function TlbStride() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const svgRef = useRef(null);
  const [si, setSi] = useState(0);
  const [pageSize, setPageSize] = useState('small');
  const stride = STRIDES[si];
  const pageBytes = PAGE_SIZES[pageSize];
  const run = strideRun(stride, pageBytes);

  const W = narrow ? 350 : 720;
  const fs = narrow ? 11.5 : 13;
  const m = narrow ? 12 : 20;
  const stripY = 40;
  const stripH = 22;
  const sx = (off) => m + (off / ARRAY_BYTES) * (W - 2 * m);
  const rulerY = stripY + stripH + 62;
  const rx = (i) => m + 20 + (i / (STRIDES.length - 1)) * (W - 2 * m - 40);
  const tlbY = rulerY + 46;
  const slotH = 22;
  const barY = tlbY + 30 + TLB_ENTRIES * (slotH + 4) + 26;
  const H = barY + 50;
  const bx = (c) => m + (c / averageCycles(0)) * (W - 2 * m);

  const nearest = (x) => {
    let best = 0;
    STRIDES.forEach((_, i) => {
      if (Math.abs(rx(i) - x) < Math.abs(rx(best) - x)) best = i;
    });
    return best;
  };

  const pct = (v) => `${(v * 100).toFixed(1)} %`;

  return (
    <FigureFrame
      title="Only the first read of each page pays for a walk"
      kind="interactive"
      hint="Drag the orange dot along the ruler to change how far apart the reads are."
      caption="The TLB remembers each page's translation after the first walk, so every later read in that page is a hit. Reads far apart touch a new page each time and pay the full walk. Bigger pages cover more with one entry."
      illustrative="a 4-entry TLB and the chapter's simple cost model: a TLB lookup 1 cycle, a memory read 100 cycles, a miss 3 extra memory reads. Real chips cache page-table entries, so real misses are often cheaper."
      description={`Reading a 16 KiB array every ${bytes(stride)} with ${pageSize === 'small' ? '4 KiB' : '2 MiB'} pages: ${run.accesses.length} reads, ${run.misses} TLB misses, hit rate ${pct(run.hitRate)}, average ${run.avg.toFixed(1)} cycles per read. TLB holds ${run.tlb.map((e) => `${hex(e.virt)} to ${hex(e.phys)}`).join(', ')}.`}
      controls={
        <>
          <Readout label="Reads" value={`${run.accesses.length}`} />
          <Readout label="TLB misses (walks)" value={`${run.misses}`} tone={run.misses === run.accesses.length ? 'bad' : undefined} />
          <Readout label="Hit rate" value={pct(run.hitRate)} />
          <Readout label="Average per read" value={`${run.avg.toFixed(1)} cycles`} tone={run.avg > 200 ? 'bad' : 'good'} />
          <Segmented
            label="Page size"
            value={pageSize}
            onChange={setPageSize}
            options={[
              { value: 'small', label: '4 KiB pages' },
              { value: 'mega', label: '2 MiB pages' },
            ]}
          />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="TLB hits and misses while reading an array" style={{ userSelect: 'none' }}>
          {/* the array, split into pages */}
          <text x={m} y={16} fontSize={fs} fontWeight="800" fill={ui.ink}>
            16 KiB array at {hex(ARRAY_BASE)}
          </text>
          <text x={W - m} y={16} textAnchor="end" fontSize={fs - 1.5} fill={ui.ink2}>
            <tspan fill={ui.bad} fontWeight="800">tall red</tspan> = miss, <tspan fill={ui.ok} fontWeight="800">short green</tspan> = hit
          </text>
          <rect x={m} y={stripY} width={W - 2 * m} height={stripH} fill="#fffaf0" stroke={ui.ink2} />
          {pageSize === 'small' &&
            [1, 2, 3].map((k) => <line key={k} x1={sx(k * 4096)} x2={sx(k * 4096)} y1={stripY - 6} y2={stripY + stripH + 6} stroke={ui.ink} strokeWidth="1.5" />)}
          {(pageSize === 'small' ? [0, 1, 2, 3] : [0]).map((k) => (
            <text key={k} x={pageSize === 'small' ? sx(k * 4096 + 2048) : sx(ARRAY_BYTES / 2)} y={stripY + stripH + 18} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
              {pageSize === 'small' ? (narrow ? `page ${k + 1}` : `4 KiB page ${hex(ARRAY_BASE + k * 4096)}`) : 'all inside one 2 MiB page (0x40000000 to 0x401fffff)'}
            </text>
          ))}
          {run.accesses.map((a) => (
            <line
              key={a.off}
              x1={sx(a.off) + 1}
              x2={sx(a.off) + 1}
              y1={a.hit ? stripY + 8 : stripY - 4}
              y2={stripY + stripH - (a.hit ? 2 : -4)}
              stroke={a.hit ? ui.ok : ui.bad}
              strokeWidth={a.hit ? 1 : 2.5}
            />
          ))}

          {/* stride ruler */}
          <text x={m} y={rulerY - 22} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Step between reads: <tspan fill={ui.accent}>{bytes(stride)}</tspan>
          </text>
          <line x1={rx(0)} x2={rx(STRIDES.length - 1)} y1={rulerY} y2={rulerY} stroke={ui.ink2} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
          {STRIDES.map((s, i) => (
            <g key={s}>
              <line x1={rx(i)} x2={rx(i)} y1={rulerY - 5} y2={rulerY + 5} stroke={ui.ink2} />
              <text x={rx(i)} y={rulerY + 19} textAnchor="middle" fontSize={fs - 2.5} fill={i === si ? ui.accent : ui.ink2} fontWeight={i === si ? 800 : 400}>
                {narrow ? (s >= 1024 ? `${s / 1024}K` : s) : bytes(s)}
              </text>
            </g>
          ))}
          <DragHandle
            svgRef={svgRef}
            x={rx(si)}
            y={rulerY}
            axis="x"
            label="Step between reads"
            valueText={bytes(stride)}
            onDrag={({ x }) => setSi(nearest(x))}
            onStep={(dir) => setSi((i) => Math.max(0, Math.min(STRIDES.length - 1, i + dir)))}
          />

          {/* the TLB */}
          <text x={m} y={tlbY} fontSize={fs} fontWeight="800" fill={ui.ink}>
            TLB ({TLB_ENTRIES} entries) after the run
          </text>
          <text x={m} y={tlbY + 16} fontSize={fs - 2} fill={ui.ink2}>
            virtual page → physical page
          </text>
          {Array.from({ length: TLB_ENTRIES }, (_, k) => {
            const e = run.tlb[k];
            const y = tlbY + 26 + k * (slotH + 4);
            return (
              <g key={k}>
                <rect x={m} y={y} width={narrow ? W - 2 * m : 380} height={slotH} rx="4" fill={e ? '#fffaf0' : ui.grid} stroke={ui.ink2} strokeWidth="0.8" />
                <text x={m + 8} y={y + slotH / 2 + 4} fontSize={fs - 1} fill={e ? ui.ink : ui.ink2} className="fk-num">
                  {e ? `${hex(e.virt)} → ${hex(e.phys)}  (${e.size === 4096 ? '4 KiB' : '2 MiB'})` : 'empty'}
                </text>
              </g>
            );
          })}
          {!narrow && (
            <text x={m + 400} y={tlbY + 44} fontSize={fs - 1} fill={ui.ink2}>
              <tspan x={m + 400}>Each miss walks the page table:</tspan>
              <tspan x={m + 400} dy={fs + 5}>{run.misses} × 3 = {run.misses * 3} extra memory reads.</tspan>
              <tspan x={m + 400} dy={fs + 5}>Every other read found its page here.</tspan>
            </text>
          )}

          {/* average cost bar */}
          <text x={m} y={barY - 8} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Average time per read: {run.avg.toFixed(1)} cycles
          </text>
          <rect x={bx(0)} y={barY} width={bx(COST.tlb + COST.memory) - bx(0)} height={16} fill={ui.ok} opacity="0.75" />
          <rect x={bx(COST.tlb + COST.memory)} y={barY} width={Math.max(0, bx(run.avg) - bx(COST.tlb + COST.memory))} height={16} fill={ui.bad} opacity="0.75" />
          <rect x={bx(0)} y={barY} width={bx(averageCycles(0)) - bx(0)} height={16} fill="none" stroke={ui.ink2} strokeDasharray="3 3" />
          <text x={bx(0)} y={barY + 32} fontSize={fs - 2} fill={ui.ink2}>
            {narrow ? '101: the read itself' : '1 + 100 = 101 cycles: the lookup and the read itself'}
          </text>
          <text x={bx(averageCycles(0))} y={barY + 32} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>
            {narrow ? '401: all miss' : '401 if every read missed'}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
