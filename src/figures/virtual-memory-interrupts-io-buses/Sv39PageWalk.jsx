import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, series } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { splitVa, joinVa, walk, exampleMemory, validIndexes, SATP_PPN, EXAMPLE_VA, hex } from './sv39Model.js';

// Sv39 walk. The learner drags the marker along each 512-entry table to pick an entry (which rewrites
// that VPN field of the virtual address), clicks address bits to flip them, or drags the byte marker
// inside the final 4 KiB page. Every address and PTE value comes from the tested model.

const MEM = exampleMemory();
const FIELD = [
  { name: 'VPN[0]', color: series[4], hi: 20, lo: 12 },
  { name: 'VPN[1]', color: series[3], hi: 29, lo: 21 },
  { name: 'VPN[2]', color: series[2], hi: 38, lo: 30 },
];
const OFF_COLOR = series[5];
const PRESETS = [
  { value: '0x40123456', label: 'Heap 0x40123456' },
  { value: '0x10000', label: 'Code 0x10000' },
  { value: '0x3fffffe000', label: 'Stack 0x3fffffe000' },
  { value: '0xc0001abc', label: 'Unmapped 0xC0001ABC' },
];
const STEPS = 5;

const flagText = (f) => ['V', 'R', 'W', 'X', 'U', 'A', 'D'].map((k) => `${k}=${f[k]}`).join(' ');

export default function Sv39PageWalk() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const W = narrow ? 350 : 720;
  const m = 10;
  const fs = narrow ? 12 : 13;
  const svgRef = useRef(null);
  const [va, setVa] = useState(EXAMPLE_VA);
  const [access, setAccess] = useState('load');
  const stepper = useStepper(STEPS, { intervalMs: 1300 });
  const { setStep } = stepper;
  useEffect(() => setStep(STEPS - 1), []); // eslint-disable-line react-hooks/exhaustive-deps
  const step = stepper.step;

  const { vpn, offset } = splitVa(va);
  const res = walk(va, MEM, SATP_PPN, { access });
  const preset = PRESETS.find((p) => BigInt(p.value) === va)?.value ?? null;

  const setField = (level, value) => {
    const v = [...vpn];
    v[level] = Math.max(0, Math.min(511, Math.round(value)));
    setVa(joinVa(v[2], v[1], v[0], offset));
  };
  const setOffset = (o) => setVa(joinVa(vpn[2], vpn[1], vpn[0], Math.max(0, Math.min(4095, Math.round(o)))));
  const flipBit = (b) => setVa(va ^ (1n << BigInt(b)));

  // ---- virtual address bar ----
  const gapF = 6;
  const cell = (W - 2 * m - 3 * gapF) / 39;
  const bitX = (b) => {
    const pos = 38 - b; // 0 for bit 38
    const groups = pos >= 27 ? 3 : pos >= 18 ? 2 : pos >= 9 ? 1 : 0;
    return m + pos * cell + groups * gapF;
  };
  const vaY = 44;
  const cellH = narrow ? 18 : 22;
  const fieldMid = (hi, lo) => (bitX(hi) + bitX(lo) + cell) / 2;

  // ---- level rows ----
  const rowTop = vaY + cellH + (narrow ? 58 : 52);
  const rowH = narrow ? 112 : 96;
  const stripY = (i) => rowTop + (2 - i) * rowH + 24;
  const stripH = 16;
  const sx = (idx) => m + ((idx + 0.5) * (W - 2 * m)) / 512;
  const paTop = rowTop + 3 * rowH + 6;
  const H = paTop + (narrow ? 96 : 84);

  const reached = (level) => res.steps.some((s) => s.level === level);
  const shown = (level) => step >= 3 - level; // step 1 = level 2, step 2 = level 1, step 3 = level 0
  const done = step >= 4;

  const lines = (s) => {
    const head = `PTE address = ${hex(s.table)} + ${s.index} × 8 = ${hex(s.pteAddr)}`;
    if (s.kind === 'invalid') return [head, `holds ${hex(s.pte)}: V = 0, nothing mapped → page fault`];
    const f = flagText(s.flags);
    if (s.kind === 'pointer') return [head, narrow ? `holds ${hex(s.pte)}: R=W=X=0 → pointer` : `holds ${hex(s.pte)}: ${f} → pointer to the next table at ${hex(s.ppn * 4096n)}`, narrow ? `next table at ${hex(s.ppn * 4096n)}` : null];
    return [head, narrow ? `holds ${hex(s.pte)}: leaf, page ${hex(s.ppn)}` : `holds ${hex(s.pte)}: ${f} → leaf: physical page ${hex(s.ppn)}`, narrow ? f : null];
  };

  const stepCaption = [
    `Split the virtual address ${hex(va)}: VPN[2] = ${vpn[2]}, VPN[1] = ${vpn[1]}, VPN[0] = ${vpn[0]} (each picks one of 512 entries) and offset ${hex(offset)}, which is never translated.`,
    reached(2) ? `Read 1: satp gives the root table at ${hex(BigInt(SATP_PPN) * 4096n)}. Entry VPN[2] = ${vpn[2]} sits at ${hex(res.steps[0].pteAddr)}.` : '',
    reached(1) ? `Read 2: entry VPN[1] = ${vpn[1]} of the level-1 table, at ${hex(res.steps[1].pteAddr)}.` : `The walk stopped at level 2: there is no level-1 table for this region.`,
    reached(0) ? `Read 3: entry VPN[0] = ${vpn[0]} of the level-0 table, at ${hex(res.steps[2].pteAddr)}.` : `The walk stopped before level 0.`,
    res.pa !== undefined
      ? `Join the leaf's physical page ${hex(res.ppn)} with the offset ${hex(offset)}: physical address ${hex(res.pa)}. Three memory reads happened before the data read.`
      : `Page fault, cause ${res.fault.cause}: ${res.fault.reason}. The trap handler sees the faulting address in mtval.`,
  ];

  const outcome = res.pa !== undefined ? hex(res.pa) : `${access} page fault (cause ${res.fault.cause})`;

  return (
    <FigureFrame
      title="Three table reads turn a virtual address into a physical one"
      kind="interactive"
      hint="Drag the orange marker along any table to pick a different entry, and watch which bits of the virtual address change."
      caption="Each 9-bit VPN field is just an index into one 512-entry table, and each level costs a memory read. The 12-bit offset is copied unchanged. Regions the process never uses have no tables at all, so the walk faults at the first empty entry."
      illustrative="The page-table contents are invented (as in the chapter's worked example); the encodings and the walk follow the Sv39 specification."
      description={`Sv39 walk of virtual address ${hex(va)}, split into VPN[2] = ${vpn[2]}, VPN[1] = ${vpn[1]}, VPN[0] = ${vpn[0]} and offset ${hex(offset)}. satp points to the root table at 0x80001000. ${res.steps.map((s) => `Level ${s.level}: PTE at ${hex(s.pteAddr)} holds ${hex(s.pte)} (${s.kind}).`).join(' ')} Result: ${outcome}. The example process maps code near 0x10000, a heap at 0x40123456 and a stack near 0x3fffffe000 using seven tables.`}
      controls={
        <>
          <Readout label="Page-table reads" value={`${res.steps.length}`} />
          <Readout label={res.pa !== undefined ? 'Physical address' : 'Result'} value={outcome} tone={res.pa !== undefined ? 'good' : 'bad'} />
          <Segmented label="Address" value={preset} onChange={(v) => setVa(BigInt(v))} options={PRESETS.map((p) => ({ ...p, label: narrow ? p.label.split(' ')[0] : p.label }))} />
          <Segmented
            label="Access"
            value={access}
            onChange={setAccess}
            options={[
              { value: 'load', label: 'Load' },
              { value: 'store', label: 'Store' },
            ]}
          />
          <StepControls stepper={stepper} count={STEPS} caption={stepCaption[step]} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Sv39 page-table walk" style={{ userSelect: "none" }}>
          {/* virtual address */}
          <text x={m} y={18} fontSize={fs} fontWeight="800" fill={ui.ink}>virtual address</text>
          <text x={m + (narrow ? 104 : 116)} y={18} fontSize={fs + 2} fontWeight="800" fill={ui.accent} className="fk-num">{hex(va)}</text>
          <text x={W - m} y={18} fontSize={fs - 1} fill={ui.ink2} textAnchor="end">{narrow ? 'filled = 1' : 'click a bit to flip it'}</text>
          {Array.from({ length: 39 }, (_, j) => {
            const b = 38 - j;
            const f = b >= 12 ? FIELD[Math.floor((b - 12) / 9)] : null;
            const bit = Number((va >> BigInt(b)) & 1n);
            const color = f ? f.color : OFF_COLOR;
            return (
              <g key={b} style={{ cursor: 'pointer' }} onClick={() => flipBit(b)}>
                <rect x={bitX(b) + 0.5} y={vaY} width={cell - 1} height={cellH} rx="2" fill={bit ? color : '#fffaf0'} stroke={color} strokeWidth="1" opacity={step === 0 || !f || shown(Math.floor((b - 12) / 9)) ? 1 : 0.5} />
                {!narrow && <text x={bitX(b) + cell / 2} y={vaY + cellH / 2 + 4} textAnchor="middle" fontSize={Math.min(12, cell * 0.95)} fontWeight="700" fill={bit ? '#fff' : ui.ink2} className="fk-num" pointerEvents="none">{bit}</text>}
              </g>
            );
          })}
          {[...FIELD.map((f, i) => ({ ...f, value: vpn[i], level: i })).reverse(), { name: 'offset', color: OFF_COLOR, hi: 11, lo: 0, value: offset }].map((f) => (
            <g key={f.name}>
              <text x={fieldMid(f.hi, f.lo)} y={vaY - 6} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2} className="fk-num">{f.hi}:{f.lo}</text>
              <text x={fieldMid(f.hi, f.lo)} y={vaY + cellH + 17} textAnchor="middle" fontSize={fs} fontWeight="800" fill={f.color}>
                {f.name} = {f.name === 'offset' ? hex(f.value) : f.value}
              </text>
            </g>
          ))}
          <text x={m} y={vaY + cellH + 40} fontSize={fs - 1} fill={ui.ink2}>
            satp → root table at physical {hex(BigInt(SATP_PPN) * 4096n)} (PPN {hex(SATP_PPN)})
          </text>

          {/* the three levels */}
          {[2, 1, 0].map((level) => {
            const s = res.steps.find((x) => x.level === level);
            const y = stripY(level);
            const f = FIELD[level];
            const vis = s && shown(level);
            const ok = vis && s.kind !== 'invalid';
            const tablePpn = s ? s.table / 4096n : null;
            const valid = s ? validIndexes(MEM, tablePpn) : [];
            const idx = vpn[level];
            const title = s
              ? `Level ${level}: ${level === 2 ? 'root table' : `level-${level} table`} at ${hex(s.table)}`
              : `Level ${level}: not reached (no table for this region)`;
            const ls = s && vis ? lines(s).filter(Boolean) : [];
            return (
              <g key={level} opacity={s ? (vis ? 1 : 0.35) : 0.4}>
                <text x={m} y={y - 8} fontSize={fs} fontWeight="800" fill={ui.ink}>
                  {title}
                  <tspan fill={f.color}>{`  · entry ${idx}`}</tspan>
                </text>
                {!narrow && s && (
                  <text x={W - m} y={y - 8} fontSize={fs - 1.5} fill={ui.ink2} textAnchor="end">
                    {level === 2 ? '512 entries × 8 bytes = one 4 KiB page' : 'stripes = valid entries'}
                  </text>
                )}
                <rect x={m} y={y} width={W - 2 * m} height={stripH} rx="3" fill={s ? '#fffaf0' : ui.grid} stroke={ui.ink2} strokeWidth="1" />
                {valid.map((v) => (
                  <rect key={v} x={sx(v) - 1.5} y={y - 3} width={3} height={stripH + 6} fill={f.color} opacity="0.7" />
                ))}
                <text x={m + 2} y={y + stripH + 12} fontSize={fs - 2.5} fill={ui.ink2}>0</text>
                <text x={W - m - 2} y={y + stripH + 12} fontSize={fs - 2.5} fill={ui.ink2} textAnchor="end">511</text>
                {ls.map((t, j) => (
                  <text key={j} x={m + (narrow ? 0 : 24)} y={y + stripH + 16 + j * (fs + 4) + (narrow ? 12 : 4)} fontSize={fs - 1} fill={j === 1 && s.kind === 'invalid' ? ui.bad : ui.ink} fontWeight={j === 1 ? 700 : 400} className={j === 0 ? 'fk-num' : undefined}>
                    {t}
                  </text>
                ))}
                {vis && <line x1={sx(idx)} x2={sx(idx)} y1={y} y2={y + stripH} stroke={ok ? f.color : ui.bad} strokeWidth="3" />}
                <DragHandle
                  svgRef={svgRef}
                  x={sx(idx)}
                  y={y + stripH / 2}
                  axis="x"
                  label={`${f.name}: entry of the level ${level} table`}
                  valueText={`entry ${idx}`}
                  onDrag={(p) => setField(level, ((p.x - m) / (W - 2 * m)) * 512 - 0.5)}
                  onStep={(dir, bigStep) => setField(level, idx + dir * (bigStep ? 16 : 1))}
                >
                  <circle r="11" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
                  <circle r="6.5" fill={ui.accent} stroke="#fff" strokeWidth="2" />
                </DragHandle>
              </g>
            );
          })}

          {/* physical address */}
          <g opacity={done ? 1 : 0.35}>
            <text x={m} y={paTop + 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
              {res.pa !== undefined ? `Physical page ${hex(res.ppn)} (4096 bytes)` : 'No physical address: page fault'}
            </text>
            {res.pa !== undefined ? (
              <>
                <rect x={m} y={paTop + 20} width={W - 2 * m} height={stripH} rx="3" fill="#fffaf0" stroke={ui.ink2} />
                <line x1={m + (offset / 4096) * (W - 2 * m)} x2={m + (offset / 4096) * (W - 2 * m)} y1={paTop + 20} y2={paTop + 20 + stripH} stroke={OFF_COLOR} strokeWidth="3" />
                <DragHandle
                  svgRef={svgRef}
                  x={m + ((offset + 0.5) / 4096) * (W - 2 * m)}
                  y={paTop + 20 + stripH / 2}
                  axis="x"
                  label="Byte offset within the page"
                  valueText={`offset ${hex(offset)}`}
                  onDrag={(p) => setOffset(((p.x - m) / (W - 2 * m)) * 4096)}
                  onStep={(dir, bigStep) => setOffset(offset + dir * (bigStep ? 256 : 4))}
                >
                  <circle r="11" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
                  <circle r="6.5" fill={ui.accent} stroke="#fff" strokeWidth="2" />
                </DragHandle>
                <text x={m} y={paTop + 20 + stripH + 22} fontSize={fs} fill={ui.ink} className="fk-num">
                  {narrow ? `${hex(res.ppn)} × 4096 + ${hex(offset)} =` : `physical address = ${hex(res.ppn)} × 4096 + ${hex(offset)} (offset copied unchanged) =`}
                  <tspan fontWeight="800" fill={ui.ok} fontSize={fs + 2}> {hex(res.pa)}</tspan>
                </text>
              </>
            ) : (
              <text x={m} y={paTop + 34} fontSize={fs} fill={ui.bad} fontWeight="700">
                {access} page fault, cause {res.fault.cause}: {res.fault.reason}
              </text>
            )}
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
