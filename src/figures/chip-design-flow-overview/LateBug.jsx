import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { FAB_WEEKS, FLOW, bugRework, stepIndex } from './flowModel.js';
import { FlowColumn, SplitStage } from './FlowColumn.jsx';
import { COL, flowLayout } from './flowLayout.js';

// Aha: a logic bug lives in the RTL, so fixing it re-runs everything from the RTL to wherever the
// project has got to. The list only grows, and after tape-out it adds new masks and weeks in the fab.

const layout = flowLayout();
const FIRST = stepIndex('verif');
const HX = COL.BX + COL.BW + 62; // the bug's track
const BRX = COL.BX + COL.BW + 14; // the re-run bracket
const centre = (id) => layout.pos[id] + COL.RH / 2;

export default function LateBug() {
  const svgRef = useRef(null);
  const [found, setFound] = useState(stepIndex('route'));
  const step = FLOW[found];
  const r = bugRework(step.id);
  const yTop = layout.pos.rtl + 3;
  const yBot = layout.pos[step.id] + COL.RH - 4;

  const nearest = (y) => {
    let best = FIRST;
    for (let i = FIRST; i < FLOW.length; i++) if (Math.abs(centre(FLOW[i].id) - y) < Math.abs(centre(FLOW[best].id) - y)) best = i;
    return best;
  };

  return (
    <FigureFrame
      title="A bug costs more the later it is found"
      kind="interactive"
      hint="Drag the red bug down the flow to when the bug is noticed, past the tape-out line."
      caption="The bug was written in the RTL, so every step from the RTL to the point the project has reached runs again. After tape-out that also means new masks and another trip through the fab."
      illustrative="assumes the fix re-runs the whole flow from the RTL; a small fix found after routing is often patched into the layout instead."
      description={`A logic bug written in the RTL is noticed at ${step.name}. ${r.count} steps run again: ${r.redo.map((id) => FLOW.find((s) => s.id === id).name).join(', ')}.${r.newMasks ? ` It also needs new masks and about ${FAB_WEEKS.typical} weeks in the fab.` : ''}`}
    >
      <SplitStage
        drawing={
          <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${COL.W} ${layout.H + 18}`} role="group" aria-label="The flow with a draggable bug">
            <FlowColumn
              layout={layout}
              toneOf={(id) => (id === step.id ? 'seen' : r.redo.includes(id) ? 'redo' : 'dim')}
            />
            {/* where the bug was written */}
            <text x={COL.BX + COL.BW - 8} y={centre('rtl') + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.bad}>
              bug written here
            </text>
            {/* re-run bracket */}
            <path d={`M${BRX - 5} ${yTop} H${BRX} V${yBot} H${BRX - 5}`} fill="none" stroke={ui.accent} strokeWidth="2.5" />
            <text
              transform={`translate(${BRX + 15} ${(yTop + yBot) / 2}) rotate(-90)`}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="800"
              fill={ui.accent}
            >
              {r.count} steps again
            </text>
            {/* track */}
            <line x1={HX} x2={HX} y1={centre(FLOW[FIRST].id)} y2={centre(FLOW[FLOW.length - 1].id)} stroke={ui.grid} strokeWidth="3" strokeLinecap="round" />
            <line x1={COL.BX + COL.BW} x2={HX} y1={centre(step.id)} y2={centre(step.id)} stroke={ui.bad} strokeDasharray="3 3" />
            {r.newMasks && (
              <text x={HX} y={layout.H + 14} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.bad}>
                + new masks
              </text>
            )}
            <DragHandle
              svgRef={svgRef}
              x={HX}
              y={centre(step.id)}
              axis="y"
              label="When the bug is noticed"
              valueText={`${step.name}: ${r.count} steps run again${r.newMasks ? ', plus new masks' : ''}`}
              onDrag={({ y }) => setFound(nearest(y))}
              onStep={(dir) => setFound((k) => Math.min(FLOW.length - 1, Math.max(FIRST, k - dir)))}
            >
              <circle r="11" fill={ui.bad} stroke="#fff" strokeWidth="2" />
              <path d="M-4 -3 h8 M-5 1 h10 M-4 5 h8 M0 -7 v13" stroke="#fff" strokeWidth="1.6" />
            </DragHandle>
          </svg>
        }
        panel={
          <div className={`fk-panel ${r.newMasks ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
            <p className="fk-panel__title">Noticed at: {step.name}</p>
            <p style={{ margin: '4px 0' }}>
              <strong className="fk-num">{r.count}</strong> steps run again, from RTL design to {step.name.toLowerCase()}.
            </p>
            {r.newMasks ? (
              <>
                <p style={{ margin: '4px 0' }}>
                  <strong>Plus:</strong> a new set of masks, and another trip through the fab: about {FAB_WEEKS.typical} weeks, or {FAB_WEEKS.advancedMin} to {FAB_WEEKS.advancedMax} weeks for
                  advanced processes.
                </p>
                <p style={{ margin: '4px 0' }}>Or ship it and work around the bug in software.</p>
              </>
            ) : (
              <p style={{ margin: '4px 0' }}>Still before tape-out: only files change.</p>
            )}
          </div>
        }
      />
    </FigureFrame>
  );
}
