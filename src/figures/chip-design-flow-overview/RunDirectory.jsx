import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { READING_ORDER, RUN_TREE } from './flowModel.js';
import { SplitStage } from './FlowColumn.jsx';
import { pressable } from './flowLayout.js';

// Aha: a run of an open flow is a folder you read in a fixed order: did it finish, where did it stop,
// are the sign-off checks clean, and only then how good is the result.

const W = 360;
const ROW = 27;
const TOP = 8;
const H = TOP + RUN_TREE.length * ROW + 6;

export default function RunDirectory() {
  const [sel, setSel] = useState('error');
  const node = RUN_TREE.find((n) => n.id === sel);

  return (
    <FigureFrame
      title="Reading a run of an open flow"
      kind="interactive"
      hint="Click the numbered items in order, 1 to 5, to read a run the way an engineer does."
      caption="Read a run from the top down: did it finish, where did it stop, are DRC, LVS and timing clean, and only then the metrics and the layout."
      illustrative="the layout of a LibreLane run as its newcomer tutorial shows it; step numbers and names change with the version and the configuration."
      description={`A run folder: ${RUN_TREE.map((n) => `${n.name}${n.order ? ` (read ${n.order})` : ''}`).join(', ')}. Selected: ${node.name}. ${node.info}`}
    >
      <SplitStage
        drawingMax={420}
        drawing={
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The folders and files of one run">
            {RUN_TREE.map((n, i) => {
              const y = TOP + i * ROW;
              const x = 34 + n.depth * 18;
              const on = n.id === sel;
              const folder = n.name.endsWith('/') && !n.name.includes(' ');
              return (
                <g key={n.id} {...pressable(() => setSel(n.id), `${n.name}${n.order ? `, step ${n.order}` : ''}`, on)}>
                  <rect x={x - 6} y={y} width={W - x + 2} height={ROW - 4} rx="5" fill={on ? '#f5e2c2' : 'transparent'} stroke={on ? ui.accent : 'none'} strokeWidth="1.8" />
                  {n.depth > 0 && <path d={`M${x - 13} ${y - 4} V${y + ROW / 2 - 2} H${x - 7}`} fill="none" stroke={ui.grid} strokeWidth="1.5" />}
                  {n.order ? (
                    <g transform={`translate(13 ${y + ROW / 2 - 2})`}>
                      <circle r="10" fill={on ? ui.accent : ui.paper} stroke={ui.accent} strokeWidth="2" />
                      <text y="4" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={on ? '#fff' : ui.accent}>
                        {n.order}
                      </text>
                    </g>
                  ) : null}
                  <text x={x} y={y + ROW / 2 + 2.5} fontSize="12" fontFamily="ui-monospace, Menlo, monospace" fontWeight={folder ? 700 : 400} fill={folder ? ui.blue : ui.ink}>
                    {n.name}
                  </text>
                </g>
              );
            })}
          </svg>
        }
        panel={
          <div className="fk-panel" aria-live="polite">
            <p className="fk-panel__title" style={{ fontFamily: 'ui-monospace, Menlo, monospace', overflowWrap: 'anywhere' }}>
              {node.name}
            </p>
            <p style={{ margin: '4px 0' }}>{node.info}</p>
            <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
              {READING_ORDER.map((t, k) => (
                <li key={k} style={{ fontWeight: node.order === k + 1 ? 800 : 400, color: node.order === k + 1 ? ui.accent : undefined }}>
                  {t}
                </li>
              ))}
            </ol>
          </div>
        }
      />
    </FigureFrame>
  );
}
