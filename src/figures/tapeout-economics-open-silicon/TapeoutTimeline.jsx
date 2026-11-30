import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { STAGES, TAPEOUT_T, bugAt } from './tapeoutModel.js';
import { useNarrow, svgButton } from './format.js';

// The project around tape-out. Stages before the line are editable files; stages after it are physical.
// Drag the red bug along the bottom track: after the line, a spin arrow loops back from first silicon to
// the design, through new masks. Click any stage bar to read what happens in it.

export default function TapeoutTimeline() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [bug, setBug] = useState(30);
  const [sel, setSel] = useState('masks');
  const cost = bugAt(bug);
  const stage = STAGES.find((s) => s.id === sel);

  // Wide: names in a left column. Narrow: names above each bar, full width, larger text.
  const W = narrow ? 380 : 660;
  const L = narrow ? 14 : 196;
  const R = 16;
  const ROW = narrow ? 44 : 30;
  const TOP = 40;
  const FS = narrow ? 15 : 13;
  const BAR = narrow ? 14 : 18;
  const trackY = TOP + STAGES.length * ROW + 26;
  const H = trackY + (cost.after ? 64 : 36);
  const x = (t) => L + ((W - L - R) * t) / 100;
  const tAt = (px) => ((px - L) / (W - L - R)) * 100;
  const barY = (i) => TOP + i * ROW + (narrow ? 20 : 6);

  const spinFrom = STAGES.findIndex((s) => s.id === 'bringup');

  return (
    <FigureFrame
      title="Tape-out, the one-way door"
      kind="interactive"
      hint="Drag the red bug along the bottom track, across the tape-out line. Click any stage to read what happens in it."
      caption="Before tape-out, the design is files you can edit. After it, every stage is physical, so a bug costs a workaround or a spin: new masks and another trip through the factory."
      illustrative="there is no time scale, and real stages overlap more than drawn."
      description={`Stages: ${STAGES.map((s) => s.name).join(', ')}. Tape-out separates physical design and signoff from mask making. The bug is ${cost.after ? 'after' : 'before'} tape-out: ${cost.text}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Project timeline around tape-out with a draggable bug">
        <defs>
          <marker id="te-spin-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.bad} />
          </marker>
        </defs>
        <rect x={x(TAPEOUT_T)} y={TOP - 8} width={x(100) - x(TAPEOUT_T)} height={STAGES.length * ROW + 8} fill={ui.ink2} opacity="0.06" />
        <text x={x(TAPEOUT_T / 2)} y={TOP - 14} textAnchor="middle" fontSize={FS - 1} fill={ui.blue} fontWeight="700">files: editable</text>
        <text x={x((TAPEOUT_T + 100) / 2)} y={TOP - 14} textAnchor="middle" fontSize={FS - 1} fill={ui.ink2} fontWeight="700">silicon: fixed</text>

        {STAGES.map((s, i) => {
          const on = s.id === sel;
          const tone = s.after ? ui.ink2 : ui.blue;
          return (
            <g key={s.id} {...svgButton(s.name, () => setSel(s.id), on)}>
              <rect x={0} y={TOP + i * ROW} width={W} height={ROW} fill="transparent" />
              <text
                x={narrow ? x(s.start) : L - 10}
                y={narrow ? TOP + i * ROW + 15 : barY(i) + BAR / 2 + 4.5}
                textAnchor={narrow ? (s.start > 60 ? 'end' : 'start') : 'end'}
                dx={narrow && s.start > 60 ? x(s.end) - x(s.start) : 0}
                fontSize={FS}
                fontWeight={on ? 800 : 500}
                fill={on ? ui.accent : ui.ink}
              >
                {s.name}
              </text>
              <rect x={x(s.start)} y={barY(i)} width={x(s.end) - x(s.start)} height={BAR} rx="4" fill={tone} opacity={on ? 1 : 0.72} stroke={on ? ui.accent : 'none'} strokeWidth="2.5" />
            </g>
          );
        })}

        <line x1={x(TAPEOUT_T)} x2={x(TAPEOUT_T)} y1={TOP - 6} y2={trackY + 8} stroke={ui.accent} strokeWidth="3" />
        <text x={x(TAPEOUT_T)} y={18} textAnchor="middle" fontSize={FS + 1} fontWeight="800" fill={ui.accent}>tape-out</text>

        {cost.after && (
          <g>
            <path
              d={`M${x(STAGES[spinFrom].start) + 10} ${barY(spinFrom) + BAR + 2} C${x(STAGES[spinFrom].start)} ${trackY + 40}, ${x(30)} ${trackY + 44}, ${x(26)} ${barY(1) + BAR + 4}`}
              fill="none"
              stroke={ui.bad}
              strokeWidth="2.5"
              strokeDasharray="6 4"
              markerEnd="url(#te-spin-arrow)"
            />
            <text x={(L + W - R) / 2} y={trackY + 54} textAnchor="middle" fontSize={FS} fontWeight="800" fill={ui.bad}>spin: new masks, run the factory again</text>
          </g>
        )}

        <line x1={x(0)} x2={x(100)} y1={trackY} y2={trackY} stroke={ui.grid} strokeWidth="3" />
        {!narrow && <text x={L - 10} y={trackY + 4.5} textAnchor="end" fontSize={FS} fontWeight="700" fill={ui.bad}>bug found here</text>}
        <line x1={x(bug)} x2={x(bug)} y1={TOP - 4} y2={trackY - 12} stroke={ui.bad} strokeDasharray="3 3" />
        <DragHandle
          svgRef={svgRef}
          x={x(bug)}
          y={trackY}
          axis="x"
          label="When the bug is found"
          valueText={cost.title}
          onDrag={({ x: px }) => setBug(Math.min(99, Math.max(1, tAt(px))))}
          onStep={(dir, big) => setBug((b) => Math.min(99, Math.max(1, b + dir * (big ? 10 : 3))))}
        >
          <circle r="12" fill={ui.bad} stroke="#fff" strokeWidth="2" />
          <path d="M-4 -3 h8 M-5 1 h10 M-4 5 h8 M0 -7 v13" stroke="#fff" strokeWidth="1.6" />
        </DragHandle>
      </svg>
      <div className={`fk-panel${cost.after ? ' fk-panel--bad' : ' fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">{cost.title}</p>
        <p>{cost.text}</p>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{stage.name}</p>
        <p>{stage.text}</p>
      </div>
    </FigureFrame>
  );
}
