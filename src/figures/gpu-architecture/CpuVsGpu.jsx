import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { compareChips, CPU_TOY, GPU_TOY } from './gpuArchModel.js';
import { useNarrow } from './useNarrow.js';

// A few fast cores against thousands of slow lanes. The learner drags the number of independent jobs
// along a log axis; the chips light up the lanes in use and the bars show when the first result and
// the last result arrive on each.

const JOBS = [1, 2, 5, 10, 20, 50, 100, 160, 200, 500, 1000, 2000, 4096, 10000, 20000, 50000, 100000];
const fmt = (n) => n.toLocaleString('en-GB');

function CpuChip({ x, y, w, h, busy, fs }) {
  const cols = 4;
  const rows = 2;
  const gap = 6;
  const cw = (w - gap * (cols + 1)) / cols;
  const ch = (h - 22 - gap * (rows + 1)) / rows;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#fff8ec" stroke={ui.ink} strokeWidth="1.5" />
      <text x={x + 8} y={y + 15} fontSize={fs} fontWeight="700" fill={ui.ink}>CPU: {CPU_TOY.lanes} fast cores</text>
      {Array.from({ length: cols * rows }, (_, i) => {
        const cx = x + gap + (i % cols) * (cw + gap);
        const cy = y + 22 + gap + Math.floor(i / cols) * (ch + gap);
        const on = i < busy;
        return (
          <g key={i}>
            <rect x={cx} y={cy} width={cw} height={ch} rx="4" fill="#ecdcc0" stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2 : 1} />
            <rect x={cx + cw * 0.58} y={cy + ch * 0.55} width={cw * 0.34} height={ch * 0.35} rx="2" fill={on ? ui.accent : '#cdb895'} />
            <text x={cx + cw * 0.75} y={cy + ch * 0.55 + ch * 0.175 + 3.5} textAnchor="middle" fontSize={fs - 4} fontWeight="700" fill="#fff">ALU</text>
            <text x={cx + 4} y={cy + fs} fontSize={fs - 2.5} fill={ui.ink2}>control</text>
            <text x={cx + 4} y={cy + 2 * fs - 2} fontSize={fs - 2.5} fill={ui.ink2}>+ cache</text>
          </g>
        );
      })}
    </g>
  );
}

function GpuChip({ x, y, w, h, busy, fs }) {
  const n = 64; // 64 × 64 = 4,096 lanes
  const top = y + 22 + 12;
  const gh = y + h - 6 - top;
  const gw = w - 12;
  const cw = gw / n;
  const chh = gh / n;
  const fullRows = Math.floor(busy / n);
  const rest = busy % n;
  return (
    <g>
      <defs>
        <pattern id="gpu-lanes-idle" width={cw} height={chh} patternUnits="userSpaceOnUse" x={x + 6} y={top}>
          <rect width={cw * 0.7} height={chh * 0.7} fill="#cdb895" />
        </pattern>
        <pattern id="gpu-lanes-busy" width={cw} height={chh} patternUnits="userSpaceOnUse" x={x + 6} y={top}>
          <rect width={cw * 0.7} height={chh * 0.7} fill={ui.accent} />
        </pattern>
      </defs>
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#fff8ec" stroke={ui.ink} strokeWidth="1.5" />
      <text x={x + 8} y={y + 15} fontSize={fs} fontWeight="700" fill={ui.ink}>GPU: {fmt(GPU_TOY.lanes)} slow lanes</text>
      <rect x={x + 6} y={y + 22} width={w - 12} height={9} rx="2" fill="#ecdcc0" />
      <text x={x + w - 8} y={y + 30} textAnchor="end" fontSize={fs - 3} fill={ui.ink2}>small control + cache</text>
      <rect x={x + 6} y={top} width={gw} height={gh} fill="url(#gpu-lanes-idle)" />
      {fullRows > 0 && <rect x={x + 6} y={top} width={gw} height={fullRows * chh} fill="url(#gpu-lanes-busy)" />}
      {rest > 0 && <rect x={x + 6} y={top + fullRows * chh} width={rest * cw} height={chh} fill="url(#gpu-lanes-busy)" />}
      {busy < 64 && <circle cx={x + 6 + cw / 2} cy={top + chh / 2} r="7" fill="none" stroke={ui.accent} strokeWidth="2" />}
    </g>
  );
}

export default function CpuVsGpu() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [jobs, setJobs] = useState(10);
  const r = compareChips(jobs);

  const W = narrow ? 360 : 640;
  const fs = narrow ? 14 : 13;
  const chipH = narrow ? 150 : 170;
  const cpuBox = narrow ? { x: 8, y: 8, w: 344, h: chipH } : { x: 12, y: 8, w: 300, h: chipH };
  const gpuBox = narrow ? { x: 8, y: 8 + chipH + 10, w: 344, h: chipH } : { x: 328, y: 8, w: 300, h: chipH };
  const axisTop = gpuBox.y + chipH + 34;
  const M = { l: narrow ? 20 : 40, r: narrow ? 20 : 40 };
  const xs = log10([1, 100000], [M.l, W - M.r]);
  const barTop = axisTop + 56;
  const barH = 22;
  const labelW = narrow ? 44 : 50;
  const barMax = W - M.r - labelW - 90;
  const tMax = Math.max(r.cpu.all, r.gpu.all);
  const barLen = (t) => Math.max(3, (t / tMax) * barMax);
  const H = barTop + 2 * (barH + 26) + 4;

  const snap = (j) => JOBS.reduce((best, c) => (Math.abs(Math.log10(c) - Math.log10(j)) < Math.abs(Math.log10(best) - Math.log10(j)) ? c : best), 1);
  const bars = [
    { id: 'cpu', label: 'CPU', t: r.cpu },
    { id: 'gpu', label: 'GPU', t: r.gpu },
  ];

  return (
    <FigureFrame
      title="A few fast cores or thousands of slow lanes"
      kind="interactive"
      hint="Drag the orange dot along the jobs axis and watch which chip finishes first."
      caption="The CPU always gives the first answer sooner. With only a few jobs most of the GPU sits idle and the CPU also finishes first; with thousands of independent jobs the GPU's lanes all work at once and it finishes far sooner."
      illustrative={`8 cores against ${fmt(GPU_TOY.lanes)} lanes, each lane 20 times slower, are round made-up numbers chosen to show the shape; real ratios depend on the chips and the job. Jobs are independent and run in waves.`}
      description={`${fmt(jobs)} independent jobs. CPU: ${CPU_TOY.lanes} cores, 1 time unit per job, ${r.cpu.busyLanes} cores busy, first result after 1 unit, all done after ${fmt(r.cpu.all)} units. GPU: ${fmt(GPU_TOY.lanes)} lanes, 20 units per job, ${fmt(r.gpu.busyLanes)} lanes busy, first result after 20 units, all done after ${fmt(r.gpu.all)} units. ${r.winner === 'tie' ? 'They tie.' : `The ${r.winner} finishes ${r.ratio.toFixed(r.ratio < 10 ? 1 : 0)} times sooner.`}`}
      controls={
        <>
          <Readout label="Jobs" value={fmt(jobs)} />
          <Readout label="CPU all done" value={`${fmt(r.cpu.all)} units`} tone={r.winner === 'CPU' ? 'good' : undefined} />
          <Readout label="GPU all done" value={`${fmt(r.gpu.all)} units`} tone={r.winner === 'GPU' ? 'good' : undefined} />
          <Readout label="GPU lanes busy" value={`${(r.gpu.busyShare * 100).toPrecision(r.gpu.busyShare < 0.01 ? 1 : 2)} %`} tone={r.gpu.busyShare < 0.5 ? 'bad' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A CPU and a GPU working through a number of jobs">
        <CpuChip {...cpuBox} busy={r.cpu.busyLanes} fs={fs} />
        <GpuChip {...gpuBox} busy={r.gpu.busyLanes} fs={fs} />

        <line x1={M.l} x2={W - M.r} y1={axisTop} y2={axisTop} stroke={ui.ink2} strokeWidth="2" />
        {[1, 10, 100, 1000, 10000, 100000].map((v) => (
          <g key={v}>
            <line x1={xs(v)} x2={xs(v)} y1={axisTop - 4} y2={axisTop + 4} stroke={ui.ink2} />
            <text x={xs(v)} y={axisTop + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v >= 1000 ? `${v / 1000}k` : v}</text>
          </g>
        ))}
        <text x={M.l} y={axisTop - 12} fontSize={fs} fontWeight="700" fill={ui.ink}>independent jobs to do: {fmt(jobs)}</text>
        <DragHandle
          svgRef={svgRef}
          x={xs(jobs)}
          y={axisTop}
          axis="x"
          label="Number of independent jobs"
          valueText={`${fmt(jobs)} jobs`}
          onDrag={({ x }) => setJobs(snap(xs.invert(Math.min(W - M.r, Math.max(M.l, x)))))}
          onStep={(dir) => setJobs((j) => JOBS[Math.min(JOBS.length - 1, Math.max(0, JOBS.indexOf(j) + dir))])}
        />

        <text x={M.l} y={barTop - 12} fontSize={fs} fontWeight="700" fill={ui.ink}>time until every job is done</text>
        {bars.map((b, i) => {
          const y = barTop + i * (barH + 26);
          const win = r.winner === b.label;
          const x0 = M.l + labelW;
          return (
            <g key={b.id}>
              <text x={M.l} y={y + barH / 2 + 5} fontSize={fs} fontWeight="700" fill={ui.ink}>{b.label}</text>
              <rect x={x0} y={y} width={barLen(b.t.all)} height={barH} rx="3" fill={win ? ui.ok : ui.ink2} opacity={win ? 0.85 : 0.45} />
              <text x={x0 + barLen(b.t.all) + 6} y={y + barH / 2 + 5} fontSize={fs} fill={ui.ink}>{fmt(b.t.all)} units</text>
              <text x={x0} y={y + barH + 15} fontSize={fs - 2} fill={ui.ink2}>first result after {b.t.first} unit{b.t.first > 1 ? 's' : ''}{b.t.waves > 1 ? `, ${fmt(b.t.waves)} waves` : ''}</text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
