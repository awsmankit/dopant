import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FLOW, GROUPS, TAPEOUT_INDEX } from './flowModel.js';
import { FlowColumn, SplitStage } from './FlowColumn.jsx';
import { COL, flowLayout } from './flowLayout.js';

// Aha: the flow is a chain of hand-offs. Each step reads some files, writes others and answers one
// question; tape-out divides editing files from making things.

const layout = flowLayout();

export default function AsicFlow() {
  const [i, setI] = useState(4);
  const s = FLOW[i];
  const group = GROUPS.find((g) => g.id === s.group).name;
  const after = i > TAPEOUT_INDEX;
  const pick = (id) => setI(FLOW.findIndex((x) => x.id === id));

  return (
    <FigureFrame
      title="The ASIC flow, step by step"
      kind="interactive"
      hint="Click a step (or use Next) to see what it reads, what it writes and which chapter teaches it."
      caption="Each step reads files and writes files for the next. Above the dashed tape-out line you change files; below it, the factory makes things."
      illustrative="real teams overlap and repeat these steps: verification runs until tape-out, and timing is checked after every back-end step."
      description={`Eighteen steps in four groups: ${GROUPS.map((g) => `${g.name}: ${FLOW.filter((x) => x.group === g.id).map((x) => x.name).join(', ')}`).join('. ')}. Selected: ${s.name}. Reads ${s.reads}. Writes ${s.writes}. ${s.question}`}
    >
      <SplitStage
        drawing={
          <svg className="fk-svg" viewBox={`0 0 ${COL.W} ${layout.H}`} role="group" aria-label="The ASIC flow from specification to bring-up">
            <FlowColumn layout={layout} onPick={pick} toneOf={(id) => (id === s.id ? 'active' : 'normal')} />
            {/* read and write arrows beside the selected box */}
            <g transform={`translate(${COL.BX + COL.BW + 8} ${layout.pos[s.id]})`}>
              <text x="0" y={COL.RH / 2 + 4} fontSize="11.5" fill={ui.ink2}>
                ← {i + 1} of {FLOW.length}
              </text>
            </g>
            <text x={COL.BX + COL.BW + 8} y={layout.headers[3].y - 6} fontSize="11.5" fontWeight="800" fill={ui.accent}>
              tape-out
            </text>
          </svg>
        }
        panel={
          <div className={`fk-panel${after ? ' fk-panel--bad' : ''}`} aria-live="polite">
            <p className="fk-panel__title">
              {i + 1}. {s.name}
            </p>
            <p className="fk-panel__meta" style={{ margin: '0 0 6px' }}>{group}</p>
            <p style={{ margin: '4px 0' }}>
              <strong>Reads:</strong> {s.reads}
            </p>
            <p style={{ margin: '4px 0' }}>
              <strong>Writes:</strong> {s.writes}
            </p>
            <p style={{ margin: '4px 0' }}>
              <strong>Question:</strong> {s.question}
            </p>
            <p style={{ margin: '4px 0' }}>
              <strong>{s.chapter.earlier ? 'You did this in:' : 'Taught in:'}</strong>{' '}
              <a href={`#/chapter/${s.chapter.id}`}>{s.chapter.title}</a>
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <Button onClick={() => setI((k) => Math.max(0, k - 1))} disabled={i === 0}>
                Back
              </Button>
              <Button primary onClick={() => setI((k) => Math.min(FLOW.length - 1, k + 1))} disabled={i === FLOW.length - 1}>
                Next step
              </Button>
            </div>
          </div>
        }
      />
    </FigureFrame>
  );
}
