import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { buildTopology, topologyStats, hopsFrom, TOPOLOGY_SIZES } from './interconnectModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow } from './format.js';

// Four ways to wire N GPUs. The learner picks a topology, adds or removes GPUs with the buttons on the
// drawing, and clicks any GPU to colour every other GPU by how many links a message from it must cross.
// The red dashed line is the middle cut; the links it severs (red) are the bisection.

const KINDS = [
  { id: 'ring', label: 'Ring' },
  { id: 'torus', label: '2D torus' },
  { id: 'switch', label: 'One switch' },
  { id: 'fat-tree', label: 'Fat tree' },
];

const HOP_COLORS = ['#d9621f', '#f6d7b0', '#e9c08a', '#c9a36b', '#a98a63', '#8a7a68', '#6a4a33', '#4a3423', '#2e1f14'];

function layout(t, W, top, bottom) {
  const cx = W / 2;
  const n = t.n;
  const pos = [];
  const h = bottom - top;
  if (t.kind === 'ring') {
    const R = Math.min(W * 0.4, h * 0.45);
    const cy = top + h / 2;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
      pos[i] = [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    }
    return { pos, cut: [cx, top + 4, cx, bottom - 4] };
  }
  if (t.kind === 'torus') {
    const { rows, cols } = t;
    const sp = Math.min((W - 90) / cols, (h - 40) / rows);
    const x0 = cx - (sp * (cols - 1)) / 2;
    const y0 = top + h / 2 - (sp * (rows - 1)) / 2;
    for (let i = 0; i < n; i++) pos[i] = [x0 + t.vertices[i].col * sp, y0 + t.vertices[i].row * sp];
    return { pos, cut: [cx, y0 - sp * 0.7, cx, y0 + sp * (rows - 1) + sp * 0.7], sp };
  }
  if (t.kind === 'switch') {
    const cols = n <= 8 ? n : n <= 16 ? 8 : 16;
    const rows = n / cols;
    const sp = Math.min((W - 40) / cols, 40);
    const x0 = cx - (sp * (cols - 1)) / 2;
    const gy0 = bottom - 20 - (rows - 1) * Math.min(sp, 34);
    // GPUs on the left of the cut get ids 0 .. n/2-1 (the model's side 0).
    for (let i = 0; i < n; i++) {
      const half = i < n / 2 ? 0 : 1;
      const j = i % (n / 2);
      const c = half * (cols / 2) + (j % (cols / 2));
      const r = Math.floor(j / (cols / 2));
      pos[i] = [x0 + c * sp, gy0 + r * Math.min(sp, 34)];
    }
    pos[n] = [cx - Math.min(sp * 0.9, 34), top + 34];
    return { pos, cut: [cx, top + 4, cx, bottom - 4] };
  }
  // fat tree: spines on top, leaves in the middle, GPUs at the bottom
  const { leaves, spines } = t;
  const spread = (k, count, margin) => cx - (W / 2 - margin) + ((W - 2 * margin) * (k + 0.5)) / count;
  for (let i = 0; i < n; i++) pos[i] = [spread(i, n, 18), bottom - 14];
  for (let l = 0; l < leaves; l++) pos[n + l] = [spread(l, leaves, 30), top + h * 0.5];
  for (let k = 0; k < spines; k++) pos[n + leaves + k] = [spread(k, spines, 60), top + 22];
  return { pos, cut: [cx, top + 4, cx, bottom - 4] };
}

export default function Topology() {
  const narrow = useNarrow();
  const [kind, setKind] = useState('ring');
  const [sizeIdx, setSizeIdx] = useState(1);
  const [src, setSrc] = useState(0);
  const n = TOPOLOGY_SIZES[sizeIdx];
  const t = useMemo(() => buildTopology(kind, n), [kind, n]);
  const stats = useMemo(() => topologyStats(t), [t]);
  const source = Math.min(src, n - 1);
  const dist = useMemo(() => hopsFrom(t, source), [t, source]);
  const farthest = Math.max(...dist.slice(0, n));

  const W = narrow ? 420 : 640;
  const fs = narrow ? 16 : 14;
  const tabsY = 8;
  const top = 96;
  const bottom = narrow ? 470 : 430;
  const H = bottom + 34;
  const { pos, cut, sp } = layout(t, W, top, bottom);
  const r = n <= 8 ? 15 : n <= 16 ? 12 : n <= 32 ? 7 : 5;
  const showNums = n <= 16;

  const tabW = (W - 28) / KINDS.length;
  const crossing = (a, b) => t.side[a] !== t.side[b];

  const edgeShapes = t.edges.map(([a, b]) => {
    const [x1, y1] = pos[a];
    const [x2, y2] = pos[b];
    const cut = crossing(a, b);
    const stroke = cut ? ui.bad : '#b9a487';
    const sw = cut ? 3 : n > 32 ? 1 : 1.6;
    if (kind === 'torus') {
      const va = t.vertices[a];
      const vb = t.vertices[b];
      const wrapCol = Math.abs(va.col - vb.col) === t.cols - 1 && t.cols > 2;
      const wrapRow = Math.abs(va.row - vb.row) === t.rows - 1 && t.rows > 2;
      if (wrapCol || wrapRow) {
        const s = sp * 0.42;
        const [p, q] = wrapCol ? (va.col === 0 ? [pos[a], pos[b]] : [pos[b], pos[a]]) : va.row === 0 ? [pos[a], pos[b]] : [pos[b], pos[a]];
        const d = wrapCol ? [-s, 0] : [0, -s];
        return (
          <g key={`${a}-${b}`}>
            <line x1={p[0]} y1={p[1]} x2={p[0] + d[0]} y2={p[1] + d[1]} stroke={stroke} strokeWidth={sw} strokeDasharray="4 3" />
            <line x1={q[0]} y1={q[1]} x2={q[0] - d[0]} y2={q[1] - d[1]} stroke={stroke} strokeWidth={sw} strokeDasharray="4 3" />
          </g>
        );
      }
    }
    return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} />;
  });

  const kindName = KINDS.find((k) => k.id === kind).label.toLowerCase();

  return (
    <FigureFrame
      title="Topologies: hops, links and the middle cut"
      kind="interactive"
      hint="Pick a wiring pattern, press + or − on the drawing to change the number of GPUs, and click a GPU to see how far everything is from it."
      caption="A ring is cheap but trips get long and only 2 links ever cross the middle. A torus grows its middle cut slowly. A switch keeps every trip short but needs one port per GPU; a fat tree builds the same full middle cut from small switches."
      illustrative="the fat tree is a two-level leaf-and-spine network with one link from every leaf to every spine. Dashed stubs in the torus wrap around to the other side. The cut is the straight middle split; tests check it is the smallest equal split for small sizes."
      description={`${KINDS.find((k) => k.id === kind).label} of ${n} GPUs: ${stats.links} links, the longest trip is ${stats.worstHops} hops, ${stats.bisection} links cross the middle cut, and the busiest box has ${stats.maxPorts} ports. From GPU ${source}, the farthest GPU is ${farthest} hops away.`}
      controls={
        <>
          <Readout label="GPUs" value={n} />
          <Readout label="Links" value={stats.links} />
          <Readout label="Longest trip" value={`${stats.worstHops} hops`} />
          <Readout label="Links across the cut" value={stats.bisection} tone="good" />
          <Readout label="Most ports on one box" value={stats.maxPorts} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`A ${kindName} of ${n} GPUs`}>
        {KINDS.map((k, i) => {
          const sel = k.id === kind;
          return (
            <SvgButton key={k.id} label={`${k.label} topology`} pressed={sel} onClick={() => setKind(k.id)}>
              <rect x={14 + i * tabW + 2} y={tabsY} width={tabW - 4} height="34" rx="8" fill={sel ? ui.accent : '#fffaf0'} stroke={sel ? ui.accent : '#dfc59a'} strokeWidth="1.5" />
              <text x={14 + i * tabW + tabW / 2} y={tabsY + 22} textAnchor="middle" fontSize={fs - (narrow ? 2 : 0)} fontWeight="800" fill={sel ? '#fff' : ui.ink}>{k.label}</text>
            </SvgButton>
          );
        })}

        {/* add / remove GPUs */}
        <SvgButton label="Remove GPUs (halve)" onClick={() => setSizeIdx((i) => Math.max(0, i - 1))}>
          <rect x={14} y={tabsY + 44} width="40" height="34" rx="8" fill="#fffaf0" stroke={sizeIdx === 0 ? '#dfc59a' : ui.accent} strokeWidth="1.5" />
          <text x={34} y={tabsY + 68} textAnchor="middle" fontSize="22" fontWeight="800" fill={sizeIdx === 0 ? '#c9b89a' : ui.accent}>−</text>
        </SvgButton>
        <text x={64} y={tabsY + 67} fontSize={fs} fontWeight="800" fill={ui.ink}>{`${n} GPUs`}</text>
        <SvgButton label="Add GPUs (double)" onClick={() => setSizeIdx((i) => Math.min(TOPOLOGY_SIZES.length - 1, i + 1))}>
          <rect x={narrow ? 136 : 128} y={tabsY + 44} width="40" height="34" rx="8" fill="#fffaf0" stroke={sizeIdx === TOPOLOGY_SIZES.length - 1 ? '#dfc59a' : ui.accent} strokeWidth="1.5" />
          <text x={(narrow ? 136 : 128) + 20} y={tabsY + 68} textAnchor="middle" fontSize="22" fontWeight="800" fill={sizeIdx === TOPOLOGY_SIZES.length - 1 ? '#c9b89a' : ui.accent}>+</text>
        </SvgButton>
        <text x={W - 14} y={tabsY + 67} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.bad}>
          {`${stats.bisection} links cut`}
        </text>

        {edgeShapes}
        <line x1={cut[0]} y1={cut[1]} x2={cut[2]} y2={cut[3]} stroke={ui.bad} strokeWidth="2" strokeDasharray="7 5" />

        {/* switches */}
        {t.vertices
          .filter((v) => v.type !== 'gpu')
          .map((v) => {
            const [x, y] = pos[v.id];
            const big = v.type === 'switch';
            const w = big ? 64 : Math.min(48, (W - 60) / Math.max(t.leaves ?? 1, t.spines ?? 1) - 6);
            return (
              <g key={`s${v.id}`}>
                <rect x={x - w / 2} y={y - 12} width={w} height="24" rx="5" fill="#dce6f5" stroke={ui.blue} strokeWidth="1.5" />
                {(big || w > 30) && (
                  <text x={x} y={y + 5} textAnchor="middle" fontSize={fs - 3} fontWeight="700" fill={ui.blue}>
                    {big ? 'switch' : v.type}
                  </text>
                )}
              </g>
            );
          })}

        {/* GPUs */}
        {Array.from({ length: n }, (_, i) => {
          const [x, y] = pos[i];
          const d = dist[i];
          const idx = d === 0 ? 0 : 1 + Math.round(((d - 1) / Math.max(1, farthest - 1)) * 7);
          const fill = HOP_COLORS[idx];
          const dark = idx === 0 || idx >= 5;
          return (
            <SvgButton key={`g${i}`} label={`GPU ${i}, ${d} hops from GPU ${source}`} pressed={i === source} onClick={() => setSrc(i)}>
              <circle cx={x} cy={y} r={Math.max(r, 11)} fill="transparent" />
              <circle cx={x} cy={y} r={r} fill={fill} stroke={i === source ? ui.ink : '#8a7a68'} strokeWidth={i === source ? 2.5 : 1} />
              {showNums && (
                <text x={x} y={y + 4.5} textAnchor="middle" fontSize={r >= 15 ? 13 : 11} fontWeight="800" fill={dark ? '#fff' : ui.ink}>{d}</text>
              )}
            </SvgButton>
          );
        })}
        <text x={14} y={H - 8} fontSize={fs - 2} fill={ui.ink2}>
          {showNums ? 'Numbers: hops from the dark-ringed GPU. ' : 'Darker: more hops from the ringed GPU. '}
          {`Farthest: ${farthest} hops.`}
        </text>
      </svg>
    </FigureFrame>
  );
}
