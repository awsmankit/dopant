import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { chainTraffic, FUSION_EXAMPLES } from './compilerModel.js';
import { fmtBytes, fmtUs } from './format.js';
import { SvgButton } from './parts.jsx';

// Three operations above HBM. Every arrow is one tensor read or written, with its size. Click the
// joint between two operations to fuse them into one kernel: their in-between tensor stops visiting HBM.

const W = 560;
const H = 300;
const BOX_W = 112;
const BOX_H = 46;
const BOX_Y = 62;
const XS = [96, 280, 464];
const MEM_Y = 238;

export default function FusionTraffic() {
  const [ex, setEx] = useState('mlp');
  const [fused, setFused] = useState([false, false]);
  const example = FUSION_EXAMPLES[ex];
  const ops = example.ops;
  const r = chainTraffic(ops, fused);
  const base = chainTraffic(ops, [false, false]);
  const maxTrip = Math.max(...base.trips.map((t) => t.bytes));

  const toggle = (i) => setFused((f) => f.map((v, j) => (j === i ? !v : v)));
  const choose = (v) => {
    setEx(v);
    setFused([false, false]);
  };

  // Kernel groups.
  const groups = [[0]];
  for (let i = 1; i < ops.length; i++) {
    if (fused[i - 1]) groups[groups.length - 1].push(i);
    else groups.push([i]);
  }

  // Arrow positions under each box.
  const slots = ops.map(() => ({ read: [], write: [] }));
  r.trips.forEach((t) => slots[t.op][t.kind].push(t));

  const arrow = (t, x, key) => {
    const w = 1.5 + 7 * Math.sqrt(t.bytes / maxTrip);
    const up = t.kind === 'read';
    const y0 = up ? MEM_Y - 2 : BOX_Y + BOX_H + 2;
    const y1 = up ? BOX_Y + BOX_H + 10 : MEM_Y - 10;
    const col = up ? ui.blue : ui.accent;
    const tip = up ? `M${x - 7} ${y1} L${x} ${y1 - 9} L${x + 7} ${y1} z` : `M${x - 7} ${y1} L${x} ${y1 + 9} L${x + 7} ${y1} z`;
    const midY = (BOX_Y + BOX_H + MEM_Y) / 2;
    return (
      <g key={key}>
        <line x1={x} x2={x} y1={y0} y2={y1} stroke={col} strokeWidth={w} />
        <path d={tip} fill={col} />
        <text x={x + w / 2 + 4} y={midY} fontSize="14.5" fill={ui.ink} transform={`rotate(-90 ${x + w / 2 + 4} ${midY})`} textAnchor="middle" dy="0.9em">
          {t.label} {fmtBytes(t.bytes)}
        </text>
      </g>
    );
  };

  const fullyFused = fused.every(Boolean);
  const note =
    ex === 'attention' && fused[1]
      ? 'Fusing past the softmax means computing it block by block without the whole row of S at once: the trick FlashAttention uses.'
      : ex === 'attention'
        ? 'S and P are 4,096 × 4,096: each is 33.6 MB, against 1.05 MB for Q, K, V or O.'
        : fullyFused
          ? 'All fused: the bias and GELU run in the matrix multiply’s epilogue, before y ever leaves the chip.'
          : 'Each tensor here is 134.2 MB. Every unfused joint writes one and reads it back.';

  return (
    <FigureFrame
      title="Fusion removes trips to memory"
      kind="interactive"
      hint="Click a + between two operations to fuse them into one kernel, and watch their arrows to HBM disappear."
      caption="Every unfused joint costs one write and one read of the tensor in between. Fusing keeps that tensor on chip, so the saving is its size twice over, divided by the memory bandwidth."
      description={`${example.label}, ${example.note}. ${r.kernels} kernel${r.kernels === 1 ? '' : 's'}; ${fmtBytes(r.bytes)} moved to and from HBM, ${fmtUs(r.timeUs)} at 3.35 TB/s; ${fmtBytes(base.bytes - r.bytes)} saved against no fusion.`}
      controls={
        <>
          <Segmented
            label="Example"
            value={ex}
            options={Object.entries(FUSION_EXAMPLES).map(([value, e]) => ({ value, label: e.label }))}
            onChange={choose}
          />
          <Readout label="Bytes to and from HBM" value={fmtBytes(r.bytes)} tone={fullyFused ? 'good' : undefined} />
          <Readout label="Kernels" value={r.kernels} />
          <Readout label="Time at 3.35 TB/s" value={fmtUs(r.timeUs)} />
          <Readout label="Saved" value={fmtBytes(base.bytes - r.bytes)} tone={base.bytes > r.bytes ? 'good' : undefined} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Operations, their kernels and their memory traffic">
        <text x={W / 2} y={20} textAnchor="middle" fontSize="15" fill={ui.ink2}>{example.note}</text>

        {groups.map((g, gi) => {
          const x0 = XS[g[0]] - BOX_W / 2 - 10;
          const x1 = XS[g[g.length - 1]] + BOX_W / 2 + 10;
          return (
            <g key={`k${gi}`}>
              <rect x={x0} y={BOX_Y - 14} width={x1 - x0} height={BOX_H + 26} rx="10" fill={g.length > 1 ? '#e4f0e6' : 'none'} stroke={g.length > 1 ? ui.ok : ui.ink2} strokeWidth={g.length > 1 ? 2.2 : 1} strokeDasharray={g.length > 1 ? 'none' : '4 3'} />
              <text x={x0 + 8} y={BOX_Y - 18} fontSize="14" fontWeight="700" fill={g.length > 1 ? ui.ok : ui.ink2}>kernel {gi + 1}</text>
            </g>
          );
        })}

        {ops.map((op, i) => (
          <g key={op.name}>
            <rect x={XS[i] - BOX_W / 2} y={BOX_Y} width={BOX_W} height={BOX_H} rx="7" fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
            <text x={XS[i]} y={BOX_Y + BOX_H / 2 + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={ui.ink}>{op.name}</text>
          </g>
        ))}

        {fused.map((f, i) => {
          const x = (XS[i] + XS[i + 1]) / 2;
          const y = BOX_Y + BOX_H / 2;
          return (
            <SvgButton key={`j${i}`} label={f ? `Split ${ops[i].name} and ${ops[i + 1].name}` : `Fuse ${ops[i].name} and ${ops[i + 1].name}`} pressed={f} onActivate={() => toggle(i)}>
              <circle cx={x} cy={y} r="22" fill="transparent" />
              <circle cx={x} cy={y} r="15" fill={f ? ui.ok : '#fff'} stroke={f ? ui.ok : ui.accent} strokeWidth="2.5" />
              <text x={x} y={y + 5.5} textAnchor="middle" fontSize="16" fontWeight="800" fill={f ? '#fff' : ui.accent}>{f ? '✓' : '+'}</text>
            </SvgButton>
          );
        })}

        {ops.map((_, i) => {
          const s = slots[i];
          const reads = s.read.map((t, j) => arrow(t, XS[i] - 46 + j * 32, `r${i}${j}`));
          const writes = s.write.map((t, j) => arrow(t, XS[i] + 26 + j * 24, `w${i}${j}`));
          return [...reads, ...writes];
        })}

        <rect x={14} y={MEM_Y} width={W - 28} height={38} rx="6" fill="#f3e3c6" stroke={ui.ink} strokeWidth="1.5" />
        <text x={28} y={MEM_Y + 24} fontSize="14.5" fontWeight="800" fill={ui.ink}>HBM</text>
        <text x={W - 28} y={MEM_Y + 24} textAnchor="end" fontSize="13" fill={ui.ink2}>
          <tspan fill={ui.blue} fontWeight="700">↑ read</tspan>   <tspan fill={ui.accent} fontWeight="700">↓ write</tspan>
        </text>
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': fullyFused ? ui.ok : ui.accent }}>
        <p>{note}</p>
      </div>
    </FigureFrame>
  );
}
