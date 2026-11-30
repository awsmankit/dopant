import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { scheduleWarps, warpsNeeded } from './gpuArchModel.js';
import { useNarrow } from './useNarrow.js';

// One warp scheduler, cycle by cycle. Each warp issues 4 instructions, the last a load, then waits 20
// cycles for memory. The learner drags the handle under the warp rows to add warps and watches the
// scheduler's idle cycles (red) fill up with other warps' work.

const WORK = 4;
const WAIT = 20;
const CYCLES = 48;
const MAX = 8;
const WARP_COLOURS = ['#d9621f', '#2457b5', '#2a6b43', '#8e1f6b', '#b38600', '#5b4a3a', '#c2185b', '#00838f'];

export default function WarpLatencyHiding() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [n, setN] = useState(2);
  const s = scheduleWarps(n, { work: WORK, wait: WAIT, cycles: CYCLES });
  const need = warpsNeeded(WORK, WAIT);

  const fs = narrow ? 13 : 12.5;
  const left = narrow ? 46 : 74;
  const cell = narrow ? 6.4 : 11;
  const rowH = narrow ? 17 : 20;
  const top = 46;
  const W = left + CYCLES * cell + 12;
  const issueY = top + n * rowH + (narrow ? 36 : 26);
  const handleY = top + n * rowH + 8;
  const legendY = issueY + rowH + (narrow ? 38 : 30);
  const H = legendY + (narrow ? 40 : 22);

  const rowOf = (y) => Math.max(1, Math.min(MAX, Math.round((y - top - 8) / rowH)));
  const pct = Math.round(s.utilisation * 100);

  const legend = [
    { label: 'issues', fill: WARP_COLOURS[0] },
    { label: 'waits for memory', fill: '#c9d6ee' },
    { label: 'ready, queued', fill: '#fff8ec', stroke: ui.ink2 },
    { label: 'idle slot', fill: ui.bad, opacity: 0.3 },
  ];

  return (
    <FigureFrame
      title="More warps fill the waiting time"
      kind="interactive"
      hint="Drag the orange handle down to give the scheduler more warps, and watch the red idle cycles disappear."
      caption={`Each warp does 4 cycles of work, then waits 20 cycles for memory. One warp keeps the scheduler busy only 4 cycles in 24. While it waits, the scheduler issues another warp's instructions, so ${need} warps fill every cycle: the wait is hidden, not shortened.`}
      illustrative="4 cycles of work and a 20-cycle wait are small round numbers so the picture fits; a real DRAM access takes hundreds of cycles, so real kernels need many more warps. The scheduler here keeps one warp until it waits, then switches to the warp that has been ready longest."
      description={`${n} warp${n > 1 ? 's' : ''} on one scheduler over ${CYCLES} cycles. Each warp issues ${WORK} instructions, the last a load, then waits ${WAIT} cycles. The scheduler issues in ${s.busy} of ${CYCLES} cycles (${pct} % busy). ${need} warps are needed to keep it busy every cycle.`}
      controls={
        <>
          <Readout label="Warps" value={n} />
          <Readout label="Scheduler busy" value={`${pct} %`} tone={pct === 100 ? 'good' : pct < 50 ? 'bad' : undefined} />
          <Readout label="Warps needed" value={`(4 + 20) ÷ 4 = ${need}`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Warp schedule, cycle by cycle">
        <text x={left} y={16} fontSize={fs} fontWeight="700" fill={ui.ink}>cycle →</text>
        {[0, 12, 24, 36].map((c) => (
          <text key={c} x={left + c * cell} y={36} fontSize={fs - 1.5} fill={ui.ink2}>{c}</text>
        ))}
        {s.rows.map((row, w) => (
          <g key={w}>
            <text x={left - 6} y={top + w * rowH + rowH / 2 + 4} textAnchor="end" fontSize={fs} fill={ui.ink}>{narrow ? `w${w}` : `warp ${w}`}</text>
            {row.map((st, t) => (
              <rect
                key={t}
                x={left + t * cell + 0.5}
                y={top + w * rowH + 2}
                width={cell - 1}
                height={rowH - 4}
                rx="1.5"
                fill={st === 'issue' ? WARP_COLOURS[w] : st === 'wait' ? '#c9d6ee' : '#fff8ec'}
                stroke={st === 'ready' ? ui.ink2 : 'none'}
                strokeWidth="0.6"
              />
            ))}
          </g>
        ))}
        <line x1={left} x2={left + CYCLES * cell} y1={handleY} y2={handleY} stroke={ui.accent} strokeDasharray="4 3" />
        <DragHandle
          svgRef={svgRef}
          x={left - (narrow ? 30 : 52)}
          y={handleY}
          axis="y"
          label="Number of warps"
          valueText={`${n} warps, scheduler ${pct} percent busy`}
          onDrag={({ y }) => setN(rowOf(y))}
          onStep={(dir) => setN((v) => Math.max(1, Math.min(MAX, v + dir)))}
        />
        <text x={left + 4} y={handleY + 14} fontSize={fs - 1.5} fill={ui.accent}>{n < MAX ? 'drag down to add a warp' : `${MAX} warps (most shown)`}</text>

        <text x={left - 6} y={issueY + rowH / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>issue</text>
        {s.slot.map((w, t) => (
          <rect
            key={t}
            x={left + t * cell + 0.5}
            y={issueY + 2}
            width={cell - 1}
            height={rowH - 4}
            rx="1.5"
            fill={w >= 0 ? WARP_COLOURS[w] : ui.bad}
            opacity={w >= 0 ? 1 : 0.3}
          />
        ))}
        <text x={left + CYCLES * cell} y={issueY + rowH + 14} textAnchor="end" fontSize={fs} fontWeight="700" fill={pct === 100 ? ui.ok : ui.bad}>
          busy {s.busy} of {CYCLES} cycles ({pct} %)
        </text>

        {legend.map((l, i) => {
          const perRow = narrow ? 2 : 4;
          const colW = (W - 16) / perRow;
          const x = 8 + (i % perRow) * colW;
          const y = legendY + Math.floor(i / perRow) * 18;
          return (
            <g key={l.label}>
              <rect x={x} y={y - 9} width="10" height="10" rx="1.5" fill={l.fill} opacity={l.opacity ?? 1} stroke={l.stroke ?? 'none'} strokeWidth="0.8" />
              <text x={x + 14} y={y} fontSize={fs - 1} fill={ui.ink2}>{l.label}</text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
