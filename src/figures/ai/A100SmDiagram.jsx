import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PARTITION_UNITS, PARTITIONS, A100_SMS, unitTotals, peakFp32Tflops, peakTensorTflops } from './gpuModel.js';
import { useNarrow } from './useNarrow.js';

// One A100 SM in the structure of the whitepaper's Figure 7. Clicking any unit lights the same unit in
// all four partitions and multiplies it out to the SM and the chip.

const COL = { int32: '#6b8f3a', fp32: '#2a6b43', fp64: '#2457b5', tensor: '#d9621f', ldst: '#8e1f6b', sfu: '#b38600', regs: '#5a6b85', sched: '#6a4a33' };

function Partition({ x0, y0, w, sel, onSel, idx }) {
  const pad = 8;
  const inner = w - 2 * pad;
  const row = (id, y, h, label) => {
    const on = sel === id;
    return (
      <g key={`${id}-${y}`} onClick={() => onSel(id)} style={{ cursor: 'pointer' }} role="button" tabIndex={idx === 0 ? 0 : -1} aria-label={label} aria-pressed={on} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSel(id))} className="fk-drag">
        <rect x={x0 + pad} y={y} width={inner} height={h} rx="4" fill={COL[id]} opacity={sel && !on ? 0.28 : 0.92} stroke={on ? ui.ink : 'none'} strokeWidth="2" />
        <text x={x0 + pad + inner / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={sel && !on ? ui.ink2 : '#fff'} style={{ pointerEvents: 'none' }}>
          {label}
        </text>
      </g>
    );
  };
  const cells = (id, n, perRow, y, h) => {
    const on = sel === id;
    const lab = 46;
    const cw = (inner - lab) / perRow;
    return (
      <g key={id} onClick={() => onSel(id)} style={{ cursor: 'pointer' }} role="button" tabIndex={idx === 0 ? 0 : -1} aria-label={`${n} ${id} units`} aria-pressed={on} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSel(id))} className="fk-drag">
        <text x={x0 + pad} y={y + (n > perRow ? h + 5 : h - 1)} fontSize="9.5" fontWeight="800" fill={COL[id]}>
          {n} {id === 'ldst' ? 'LD/ST' : id.toUpperCase()}
        </text>
        {Array.from({ length: n }, (_, k) => (
          <rect key={k} x={x0 + pad + lab + (k % perRow) * cw + 0.8} y={y + Math.floor(k / perRow) * (h + 2)} width={cw - 1.6} height={h} rx="1.5" fill={COL[id]} opacity={sel && !on ? 0.28 : 0.92} stroke={on ? ui.ink : 'none'} />
        ))}
      </g>
    );
  };
  let y = y0 + 24;
  const parts = [];
  parts.push(row('sched', y, 18, 'L0 I-cache · warp scheduler · dispatch'));
  y += 22;
  parts.push(row('regs', y, 20, 'Register file 16,384 × 32-bit (64 KB)'));
  y += 26;
  parts.push(cells('int32', 16, 8, y, 9));
  y += 23;
  parts.push(cells('fp32', 16, 8, y, 9));
  y += 23;
  parts.push(cells('fp64', 8, 8, y, 9));
  y += 13;
  parts.push(row('tensor', y + 2, 30, 'Tensor Core'));
  y += 36;
  parts.push(cells('ldst', 8, 8, y, 12));
  y += 16;
  parts.push(row('sfu', y, 14, 'SFU'));
  y += 18;
  return (
    <g>
      <rect x={x0} y={y0} width={w} height={y - y0 + 4} rx="8" fill="#fffaf0" stroke={ui.ink2} />
      <text x={x0 + 8} y={y0 + 15} fontSize="11" fontWeight="800" fill={ui.ink2}>
        partition {idx}
      </text>
      {parts}
    </g>
  );
}

export default function A100SmDiagram() {
  const [sel, setSel] = useState('fp32');
  const narrow = useNarrow();
  const pw = narrow ? 210 : 250;
  const W = 2 * pw + 40;
  const ph = 222;
  const top = 46;
  const H = top + 2 * (ph + 12) + 70;
  const u = PARTITION_UNITS.find((p) => p.id === sel);
  const t = unitTotals(sel);
  const extra = sel === 'fp32' ? `Peak FP32 = ${A100_SMS} SMs × 64 × 2 FLOP × 1.41 GHz = ${peakFp32Tflops().toFixed(2)} TFLOPS.` : sel === 'tensor' ? `Peak FP16 Tensor = ${A100_SMS} × 4 × 256 FMA × 2 × 1.41 GHz = ${peakTensorTflops().toFixed(1)} TFLOPS.` : sel === 'regs' ? 'Per SM: 256 KB of registers; across 108 SMs: 27,648 KB.' : '';

  return (
    <FigureFrame
      title="Inside one A100 streaming multiprocessor"
      kind="diagram"
      hint="Click any unit in a partition: the same unit lights up in all four, and the totals multiply out to the SM and the whole chip."
      caption="An SM is four identical partitions, each with its own scheduler, registers and execution units, sharing one instruction cache and one 192 KB L1 data cache / shared memory. Per SM: 64 FP32, 64 INT32, 32 FP64, 4 Tensor Cores, 256 KB of registers, up to 64 warps."
      illustrative="block sizes are schematic, following the structure (not the proportions) of the whitepaper's Figure 7."
      description={`A100 SM: L1 instruction cache on top; four partitions, each with an L0 instruction cache, a warp scheduler and dispatch unit (32 thread/clk), a 16,384 × 32-bit register file (64 KB), 16 INT32, 16 FP32 and 8 FP64 units, one Tensor Core, 8 load/store units and one SFU; at the bottom a 192 KB combined L1 data cache / shared memory (up to 164 KB shared) and four texture units. Selected ${u.label}: ${u.count} per partition, ${t.perSM} per SM, ${t.chip.toLocaleString('en-US')} on 108 SMs.`}
      controls={
        <>
          <Readout label={`${u.label} per partition`} value={`${u.count.toLocaleString('en-US')} ${u.unit}`} />
          <Readout label="Per SM (× 4)" value={t.perSM.toLocaleString('en-US')} />
          <Readout label="Chip (× 108 SMs)" value={t.chip.toLocaleString('en-US')} />
          <p style={{ margin: 0, flexBasis: '100%', fontSize: '0.92rem' }} aria-live="polite">
            <strong>{u.label}:</strong> {u.note}. {extra}
          </p>
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 620, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Block diagram of an A100 streaming multiprocessor">
        <rect x="8" y="8" width={W - 16} height="28" rx="6" fill="#e9dcc4" stroke={ui.ink2} />
        <text x={W / 2} y="27" textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
          L1 instruction cache (shared by the four partitions)
        </text>
        {Array.from({ length: PARTITIONS }, (_, i) => (
          <Partition key={i} idx={i} x0={14 + (i % 2) * (pw + 12)} y0={top + Math.floor(i / 2) * (ph + 12)} w={pw} sel={sel} onSel={setSel} />
        ))}
        <rect x="8" y={H - 62} width={W - 16} height="30" rx="6" fill="#dbe6fb" stroke={ui.blue} />
        <text x={W / 2} y={H - 42} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.blue}>
          192 KB combined L1 data cache / shared memory (up to 164 KB shared)
        </text>
        {Array.from({ length: 4 }, (_, k) => (
          <g key={k}>
            <rect x={8 + k * ((W - 16) / 4) + 2} y={H - 26} width={(W - 16) / 4 - 4} height="20" rx="4" fill="#efe4cf" stroke={ui.ink2} />
            <text x={8 + k * ((W - 16) / 4) + (W - 16) / 8} y={H - 12} textAnchor="middle" fontSize="10" fill={ui.ink2}>
              texture unit
            </text>
          </g>
        ))}
      </svg>
    </FigureFrame>
  );
}
