import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { PROGRAMS, PAGE_ROLE, VIRTUAL_PAGES, PHYSICAL_PAGES, PAGE_BYTES, translate, physicalOwners } from './vmModel.js';

// Two programs use the same virtual address. The learner drags the address marker up and down the
// programs' address spaces; arrows show where each program's page really lives in physical memory.

const COLOR = { A: series[2], B: series[4] };
const SPAN = VIRTUAL_PAGES * PAGE_BYTES; // 32 KiB of virtual space per program
const OWNERS = physicalOwners();
const h4 = (v) => `0x${v.toString(16).padStart(4, '0')}`;

export default function VirtualPages() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const svgRef = useRef(null);
  const [va, setVa] = useState(0x1234);

  const W = narrow ? 350 : 720;
  const fs = narrow ? 11.5 : 13;
  const rowH = narrow ? 22 : 24;
  const top = 44;
  const physH = PHYSICAL_PAGES * rowH;
  const virtH = VIRTUAL_PAGES * rowH;
  const vTop = top + (physH - virtH) / 2;
  const colW = narrow ? 92 : 170;
  const physW = narrow ? 96 : 190;
  const ax = narrow ? 18 : 30; // program A column x (room for the handle on its left)
  const bx = W - colW - 4;
  const px = (W - physW) / 2 + (narrow ? 7 : 0);
  const H = top + physH + 14;

  const a = translate(PROGRAMS.A.map, va);
  const b = translate(PROGRAMS.B.map, va);
  const yOf = (addr) => vTop + (addr / SPAN) * virtH;
  const clampVa = (v) => Math.max(0, Math.min(SPAN - 4, Math.round(v / 4) * 4));
  const physY = (p) => top + p * rowH;

  const programColumn = (key, x, res) => (
    <g key={key}>
      <text x={x + colW / 2} y={vTop - 22} textAnchor="middle" fontSize={fs} fontWeight="800" fill={COLOR[key]}>
        {PROGRAMS[key].name}
      </text>
      <text x={x + colW / 2} y={vTop - 8} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
        virtual pages
      </text>
      {Array.from({ length: VIRTUAL_PAGES }, (_, p) => {
        const mapped = PROGRAMS[key].map[p] !== undefined;
        const here = res.page === p;
        return (
          <g key={p}>
            <rect
              x={x}
              y={vTop + p * rowH}
              width={colW}
              height={rowH}
              fill={mapped ? (here ? '#fff3df' : '#fffaf0') : ui.grid}
              stroke={here ? COLOR[key] : ui.ink2}
              strokeWidth={here ? 2 : 0.8}
            />
            <text x={x + 5} y={vTop + p * rowH + rowH / 2 + 4} fontSize={fs - 1.5} fill={mapped ? ui.ink : ui.ink2} className="fk-num">
              {narrow ? `${p}` : h4(p * PAGE_BYTES)}
            </text>
            <text x={x + colW - 5} y={vTop + p * rowH + rowH / 2 + 4} textAnchor="end" fontSize={fs - 1.5} fill={mapped ? ui.ink : ui.ink2} fontStyle={mapped ? 'normal' : 'italic'}>
              {mapped ? PAGE_ROLE[p] : 'unmapped'}
            </text>
          </g>
        );
      })}
      {/* the address marker line across this column */}
      <line x1={x - 4} x2={x + colW + 4} y1={yOf(va)} y2={yOf(va)} stroke={ui.accent} strokeWidth="2" />
    </g>
  );

  const arrow = (key, res) => {
    if (res.fault) return null;
    const fromA = key === 'A';
    const x1 = fromA ? ax + colW + 4 : bx - 4;
    const x2 = fromA ? px - 3 : px + physW + 3;
    const y1 = yOf(va);
    const y2 = physY(res.phys) + (res.offset / PAGE_BYTES) * rowH;
    const mx = (x1 + x2) / 2;
    return (
      <path
        key={`arrow-${key}`}
        d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
        fill="none"
        stroke={COLOR[key]}
        strokeWidth="2.5"
        markerEnd={`url(#vp-ar-${key})`}
      />
    );
  };

  const line = (key, res) =>
    res.fault
      ? `${PROGRAMS[key].name}: page ${res.page} is unmapped, so this access is a page fault.`
      : `${PROGRAMS[key].name}: page ${res.page} lives in physical page ${res.phys}, so ${h4(va)} becomes ${res.phys} × 4096 + ${h4(res.offset)} = ${h4(res.pa)}.`;

  return (
    <FigureFrame
      title="Same address, different memory"
      kind="interactive"
      hint="Drag the orange marker up and down the programs' pages and watch where each arrow lands."
      caption="Each program has its own map from virtual pages to physical pages. The page number is swapped; the offset inside the 4 KiB page is kept. The same address lands in different memory for each program, and a page with no mapping cannot be reached at all."
      illustrative="a toy machine with 8 virtual pages (32 KiB) per program and 12 physical pages (48 KiB); the page assignments are invented."
      description={`Virtual address ${h4(va)}: page ${a.page}, offset ${h4(a.offset)}. ${line('A', a)} ${line('B', b)}`}
      controls={
        <div className="fk-panel" style={{ margin: 0, flex: '1 1 100%' }}>
          <p className="fk-panel__title fk-num">
            {h4(va)} = page {a.page} (the top bits), offset {h4(a.offset)} (the low 12 bits)
          </p>
          <p style={{ color: a.fault ? ui.bad : COLOR.A }}>{line('A', a)}</p>
          <p style={{ color: b.fault ? ui.bad : COLOR.B }}>{line('B', b)}</p>
        </div>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two programs' virtual pages mapped to physical memory" style={{ userSelect: 'none' }}>
          <defs>
            {['A', 'B'].map((k) => (
              <marker key={k} id={`vp-ar-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={COLOR[k]} />
              </marker>
            ))}
          </defs>

          {/* physical memory */}
          <text x={px + physW / 2} y={top - 22} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>
            Physical memory
          </text>
          <text x={px + physW / 2} y={top - 8} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
            one real set of pages
          </text>
          {OWNERS.map((o, p) => {
            const hitA = !a.fault && a.phys === p;
            const hitB = !b.fault && b.phys === p;
            return (
              <g key={p}>
                <rect
                  x={px}
                  y={physY(p)}
                  width={physW}
                  height={rowH}
                  fill={o ? (hitA || hitB ? '#fff3df' : '#fffaf0') : ui.grid}
                  stroke={hitA ? COLOR.A : hitB ? COLOR.B : ui.ink2}
                  strokeWidth={hitA || hitB ? 2 : 0.8}
                />
                {o && <rect x={px} y={physY(p)} width={5} height={rowH} fill={COLOR[o.program]} />}
                <text x={px + 10} y={physY(p) + rowH / 2 + 4} fontSize={fs - 1.5} fill={ui.ink} className="fk-num">
                  {narrow ? `${p}` : `page ${p} · ${h4(p * PAGE_BYTES)}`}
                </text>
                <text x={px + physW - 5} y={physY(p) + rowH / 2 + 4} textAnchor="end" fontSize={fs - 2} fill={o ? COLOR[o.program] : ui.ink2}>
                  {o ? `${o.program}'s ${PAGE_ROLE[o.page]}` : 'free'}
                </text>
              </g>
            );
          })}

          {programColumn('A', ax, a)}
          {programColumn('B', bx, b)}
          {arrow('A', a)}
          {arrow('B', b)}

          <DragHandle
            svgRef={svgRef}
            x={ax - (narrow ? 9 : 14)}
            y={yOf(va)}
            axis="y"
            label="Virtual address used by both programs"
            valueText={`${h4(va)}, page ${a.page}, offset ${h4(a.offset)}`}
            onDrag={({ y }) => setVa(clampVa(((y - vTop) / virtH) * SPAN))}
            onStep={(dir, big) => setVa((v) => clampVa(v + dir * (big ? PAGE_BYTES : 0x100)))}
          />
          <g transform={`translate(${bx + colW + (narrow ? 0 : 2)} ${yOf(va)})`} pointerEvents="none">
            <circle r="5" fill={ui.accent} />
          </g>
          <text x={narrow ? 2 : 4} y={vTop + virtH + 18} fontSize={fs - 1} fontWeight="800" fill={ui.accent} className="fk-num">
            {h4(va)}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
