import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { LIFECYCLE, TAPEOUT, bugCost } from './startModel.js';

// The stages of a chip project as overlapping bars, with tape-out as a hard line. Drag the bug along
// the timeline: before the line it is a fix, after it it is a workaround or a new set of masks.

const W = 660;
const L = 168;
const R = 20;
const ROW = 25;
const TOP = 34;
const H = TOP + LIFECYCLE.length * ROW + 64;
const x = (t) => L + ((W - L - R) * t) / 100;
const tAt = (px) => ((px - L) / (W - L - R)) * 100;

export default function ChipLifecycle() {
  const svgRef = useRef(null);
  const [bug, setBug] = useState(44);
  const cost = bugCost(bug);
  const after = cost.when === 'after';
  const bugY = H - 34;

  return (
    <FigureFrame
      title="A chip project, and its one-way door"
      kind="interactive"
      hint="Drag the red bug along the timeline, across the tape-out line."
      caption="Most stages overlap: verification and software run for almost the whole project. Tape-out is the hard line. The stages after it can only happen once the chips exist."
      illustrative="there is no time scale; real projects take years."
      description={`A Gantt chart of ${LIFECYCLE.length} stages. Fabrication, packaging, bring-up and production all start after the tape-out line. The bug is ${after ? 'after' : 'before'} tape-out: ${cost.text}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Project timeline with a draggable bug">
        <rect x={x(TAPEOUT)} y={TOP - 8} width={x(100) - x(TAPEOUT)} height={LIFECYCLE.length * ROW + 8} fill={ui.bad} opacity={after ? 0.07 : 0.03} />
        {LIFECYCLE.map((s, i) => {
          const y = TOP + i * ROW;
          return (
            <g key={s.id}>
              <text x={L - 10} y={y + ROW / 2 + 4} textAnchor="end" fontSize="12.5" fill={ui.ink}>{s.name}</text>
              <rect x={x(s.start)} y={y + 4} width={x(s.end) - x(s.start)} height={ROW - 8} rx="4" fill={s.strict ? ui.ink2 : ui.blue} opacity={s.id === 'verif' || s.id === 'sw' ? 1 : 0.8} />
            </g>
          );
        })}
        <line x1={x(TAPEOUT)} x2={x(TAPEOUT)} y1={TOP - 18} y2={TOP + LIFECYCLE.length * ROW + 4} stroke={ui.accent} strokeWidth="3" />
        <text x={x(TAPEOUT)} y={TOP - 22} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.accent}>tape-out</text>

        {/* bug track */}
        <line x1={x(0)} x2={x(100)} y1={bugY} y2={bugY} stroke={ui.grid} strokeWidth="2" />
        <text x={L - 10} y={bugY + 4} textAnchor="end" fontSize="12.5" fontWeight="700" fill={ui.bad}>Bug found</text>
        <line x1={x(bug)} x2={x(bug)} y1={TOP - 4} y2={bugY - 12} stroke={ui.bad} strokeDasharray="3 3" />
        <DragHandle
          svgRef={svgRef}
          x={x(bug)}
          y={bugY}
          axis="x"
          label="When the bug is found"
          valueText={cost.title}
          onDrag={({ x: px }) => setBug(Math.min(99, Math.max(1, tAt(px))))}
          onStep={(dir, big) => setBug((b) => Math.min(99, Math.max(1, b + dir * (big ? 10 : 2))))}
        >
          <circle r="11" fill={ui.bad} stroke="#fff" strokeWidth="2" />
          <path d="M-4 -3 h8 M-5 1 h10 M-4 5 h8 M0 -7 v13" stroke="#fff" strokeWidth="1.6" />
        </DragHandle>
      </svg>
      <div className={`fk-panel${after ? ' fk-panel--bad' : ' fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">{cost.title}</p>
        <p>{cost.text}</p>
      </div>
    </FigureFrame>
  );
}
