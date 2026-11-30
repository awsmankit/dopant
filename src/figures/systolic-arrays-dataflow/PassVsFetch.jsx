import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { deliveryCost, LEVELS, levelCost } from './systolicLessonsModel.js';

// One number that a whole row of PEs needs. Either every PE reads its own copy from memory, or the first
// PE reads it once and each PE hands it to its neighbour. The learner drags the end of the row to add
// PEs and clicks the buffer or DRAM box to change where the number comes from.

const READ = '#8e1f6b';
const HOP = ui.ok;

function Pe({ x, y, s }) {
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} rx="7" fill="#fff7e8" stroke={ui.ink} strokeWidth="1.5" />
      <text x={x + s / 2} y={y + s / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>
        × +
      </text>
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, color, label, lx, ly }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2.5" markerEnd={`url(#pvf-${color === HOP ? 'hop' : 'read'})`} />
      {label != null && (
        <text x={lx} y={ly} textAnchor="middle" fontSize="12" fontWeight="800" fill={color}>
          {label}
        </text>
      )}
    </g>
  );
}

export default function PassVsFetch() {
  const narrow = useNarrow();
  const svgRef = useRef(null);
  const [n, setN] = useState(4);
  const [source, setSource] = useState('buffer');
  const NMAX = narrow ? 5 : 7;
  const W = narrow ? 360 : 600;
  const s = narrow ? 40 : 44;
  const gap = narrow ? 22 : 30;
  const step = s + gap;
  const x0 = narrow ? 18 : 40;
  const cost = deliveryCost(n, source);
  const src = levelCost(source);
  const srcName = LEVELS.find((l) => l.id === source).name;
  const setNc = (v) => setN(Math.max(1, Math.min(NMAX, Math.round(v))));

  // Layout
  const ladderY = 30;
  const ladderH = 58;
  const row1 = 128; // label baseline of the "every PE reads" row
  const row2 = 268;
  const barsY = row2 + 70 + s + 52;
  const H = barsY + 118;
  const peX = (i) => x0 + i * step;
  const lastRight = peX(n - 1) + s;
  const boxW = (W - 2 * 10 - 3 * 8) / 4;

  const bars = [
    { label: `every PE reads the ${srcName}`, v: cost.fetch, color: READ },
    { label: 'read once, then pass PE to PE', v: cost.pass, color: HOP },
    { label: `the ${n} multiply-add${n > 1 ? 's' : ''} themselves`, v: cost.macs, color: ui.ink2 },
  ];
  const barMax = Math.max(...bars.map((b) => b.v));
  const barW = W - 2 * x0;

  return (
    <FigureFrame
      title="Fetch once, then pass it on"
      kind="interactive"
      hint="Drag the orange handle at the end of the bottom row to add PEs, and click the buffer or DRAM box at the top to change where the number comes from."
      caption="A row of PEs all need the same number. Reading it from the buffer for every PE costs 6 units each; reading it once and handing it along costs 2 per hop, so a long row pays about a third. From DRAM the saving grows with the row: 6.6 times for 7 PEs, and about 72 times for a row of 256 like the first TPU's."
      illustrative="energies are Sze et al.'s (2017) relative costs, with one multiply-add = 1. Only the cost of delivering the number is counted, not the register reads inside each PE."
      description={`${n} PEs need one number from the ${srcName}, which costs ${src} units per read. If every PE reads its own copy, delivery costs ${n} × ${src} = ${cost.fetch}. If the first PE reads it once and each passes it on for 2 units per hop, it costs ${src} + ${n - 1} × 2 = ${cost.pass}, ${cost.ratio.toFixed(1)} times less. The ${n} multiply-adds themselves cost ${cost.macs}. Energy per access relative to a multiply-add: own register 1, neighbour PE 2, on-chip buffer 6, DRAM 200.`}
      controls={
        <>
          <Readout label="PEs needing the number" value={n} />
          <Readout label="Every PE reads" value={`${n} × ${src} = ${cost.fetch}`} />
          <Readout label="Read once, pass on" value={`${src} + ${n - 1} × 2 = ${cost.pass}`} tone="good" />
          <Readout label="Saving" value={`${cost.ratio.toFixed(1)}×`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: W }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Energy to deliver one number to a row of processing elements">
        <defs>
          <marker id="pvf-read" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={READ} />
          </marker>
          <marker id="pvf-hop" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={HOP} />
          </marker>
        </defs>

        {/* The energy ladder */}
        <text x={10} y={18} fontSize="12.5" fontWeight="800" fill={ui.ink}>
          Energy per read, if one multiply-add costs 1
        </text>
        {LEVELS.map((l, k) => {
          const bx = 10 + k * (boxW + 8);
          const pickable = l.id === 'buffer' || l.id === 'dram';
          const on = l.id === source;
          const pick = () => pickable && setSource(l.id);
          return (
            <g
              key={l.id}
              {...(pickable
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-pressed': on,
                    'aria-label': `Read the number from the ${l.name}, ${l.rel} units per read`,
                    onClick: pick,
                    onKeyDown: (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        pick();
                      }
                    },
                    className: 'fk-drag',
                    style: { cursor: 'pointer' },
                  }
                : {})}
            >
              <rect x={bx} y={ladderY} width={boxW} height={ladderH} rx="8" fill={on ? '#fde2cf' : l.id === 'pe' ? '#e3efe6' : '#fff7e8'} stroke={on ? ui.accent : pickable ? ui.ink2 : ui.grid} strokeWidth={on ? 3 : 1.5} strokeDasharray={pickable && !on ? '5 3' : undefined} />
              <text x={bx + boxW / 2} y={ladderY + 18} textAnchor="middle" fontSize={narrow ? 10.5 : 12} fontWeight="700" fill={ui.ink2}>
                {l.name}
              </text>
              <text x={bx + boxW / 2} y={ladderY + 44} textAnchor="middle" fontSize="19" fontWeight="800" fill={l.id === 'pe' ? HOP : pickable ? READ : ui.ink}>
                {l.rel}×
              </text>
            </g>
          );
        })}

        {/* Row 1: every PE reads its own copy */}
        <text x={x0} y={row1} fontSize="13" fontWeight="800" fill={READ}>
          Every PE reads its own copy
        </text>
        <rect x={x0} y={row1 + 10} width={lastRight - x0} height={24} rx="6" fill={READ} opacity="0.14" stroke={READ} />
        <text x={x0 + 8} y={row1 + 27} fontSize="12" fontWeight="700" fill={READ}>
          {srcName}
        </text>
        {Array.from({ length: n }, (_, i) => (
          <g key={`f${i}`}>
            <Arrow x1={peX(i) + s / 2} y1={row1 + 36} x2={peX(i) + s / 2} y2={row1 + 66} color={READ} label={src} lx={peX(i) + s / 2 + 15} ly={row1 + 56} />
            <Pe x={peX(i)} y={row1 + 70} s={s} />
          </g>
        ))}

        {/* Row 2: read once, then pass along */}
        <text x={x0} y={row2} fontSize="13" fontWeight="800" fill={HOP}>
          Read once, then pass PE to PE
        </text>
        <rect x={x0} y={row2 + 10} width={s} height={24} rx="6" fill={READ} opacity="0.14" stroke={READ} />
        <text x={x0 + s / 2} y={row2 + 27} textAnchor="middle" fontSize="11" fontWeight="700" fill={READ}>
          {source === 'dram' ? 'DRAM' : 'buffer'}
        </text>
        <Arrow x1={x0 + s / 2} y1={row2 + 36} x2={x0 + s / 2} y2={row2 + 66} color={READ} label={src} lx={x0 + s / 2 + 15} ly={row2 + 56} />
        {Array.from({ length: n }, (_, i) => (
          <g key={`p${i}`}>
            <Pe x={peX(i)} y={row2 + 70} s={s} />
            {i > 0 && <Arrow x1={peX(i - 1) + s + 2} y1={row2 + 70 + s / 2} x2={peX(i) - 2} y2={row2 + 70 + s / 2} color={HOP} label="2" lx={peX(i) - gap / 2} ly={row2 + 60 + s / 2} />}
          </g>
        ))}
        <line x1={lastRight + 14} x2={lastRight + 14} y1={row1 + 70} y2={row2 + 70 + s} stroke={ui.accent} strokeDasharray="4 4" />
        <DragHandle
          svgRef={svgRef}
          x={lastRight + 14}
          y={row2 + 70 + s / 2}
          axis="x"
          label="Number of PEs in the row"
          valueText={`${n} PEs: every PE reads ${cost.fetch}, read once and pass ${cost.pass}`}
          onDrag={({ x }) => setNc((x - 14 - x0 - s) / step + 1)}
          onStep={(dir) => setNc(n + dir)}
        />

        {/* Totals */}
        <text x={x0} y={barsY - 8} fontSize="13" fontWeight="800" fill={ui.ink}>
          Total energy to deliver the number
        </text>
        {bars.map((b, k) => {
          const y = barsY + k * 36;
          const w = Math.max(3, (b.v / barMax) * barW);
          return (
            <g key={b.label}>
              <text x={x0} y={y + 10} fontSize="11.5" fill={ui.ink2}>
                {b.label}
              </text>
              <rect x={x0} y={y + 15} width={w} height={13} rx="3" fill={b.color} opacity="0.85" />
              <text x={w > 60 ? x0 + w - 6 : x0 + w + 6} y={y + 26} textAnchor={w > 60 ? 'end' : 'start'} fontSize="12" fontWeight="800" fill={w > 60 ? '#fff' : b.color}>
                {b.v}
              </text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
