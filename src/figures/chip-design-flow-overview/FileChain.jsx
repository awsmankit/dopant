import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { FILES, ORIGINS, TOOLS, toolFiles } from './flowModel.js';
import { SplitStage } from './FlowColumn.jsx';
import { pressable } from './flowLayout.js';

// Aha: every hand-off is a file. You write two of them, the foundry's PDK supplies the cell and rule
// files, and tools write the rest, ending in the GDSII layout the foundry prints.

const W = 360;
const FX = 6;
const FW = 150;
const TX = 226;
const TW = 128;
const ROW = 31;
const TOP = 30;
const H = TOP + FILES.length * ROW + 8;
const fileY = (i) => TOP + i * ROW;
const toolGap = (FILES.length * ROW - 4) / TOOLS.length;
const toolY = (j) => TOP + j * toolGap + (toolGap - 34) / 2;

const ORIGIN_COLOR = { you: ui.accent, pdk: ui.blue, tool: ui.ok };

export default function FileChain() {
  const [sel, setSel] = useState({ kind: 'file', id: 'lib' });

  const fileIdx = (id) => FILES.findIndex((f) => f.id === id);
  const toolIdx = (id) => TOOLS.findIndex((t) => t.id === id);

  // every edge: file -> tool (read) or tool -> file (write)
  const edges = [];
  for (const f of FILES) {
    for (const t of f.readBy) edges.push({ file: f.id, tool: t, dir: 'read' });
    if (f.by) edges.push({ file: f.id, tool: f.by, dir: 'write' });
  }
  const lit = (e) => (sel.kind === 'file' ? e.file === sel.id : e.tool === sel.id);

  let panel;
  if (sel.kind === 'file') {
    const f = FILES.find((x) => x.id === sel.id);
    panel = (
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          {f.name} <span className="fk-num">({f.ext})</span>
        </p>
        <p className="fk-panel__meta" style={{ margin: '0 0 6px', color: ORIGIN_COLOR[f.origin], fontWeight: 700 }}>
          {ORIGINS[f.origin]}
          {f.by ? `: ${TOOLS.find((t) => t.id === f.by).name}` : ''}
        </p>
        <p style={{ margin: '4px 0' }}>{f.holds}</p>
        <p style={{ margin: '4px 0' }}>
          <strong>Read by:</strong> {f.readBy.map((t) => TOOLS.find((x) => x.id === t).name).join(', ')}
        </p>
      </div>
    );
  } else {
    const t = TOOLS.find((x) => x.id === sel.id);
    const io = toolFiles(t.id);
    const nm = (ids) => (ids.length ? ids.map((id) => FILES.find((f) => f.id === id).name).join(', ') : 'reports only');
    panel = (
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{t.name}</p>
        <p style={{ margin: '4px 0' }}>
          <strong>Reads:</strong> {nm(io.reads)}
        </p>
        <p style={{ margin: '4px 0' }}>
          <strong>Writes:</strong> {nm(io.writes)}
        </p>
      </div>
    );
  }

  return (
    <FigureFrame
      title="Every hand-off is a file"
      kind="interactive"
      hint="Click a file to see who writes it and which tools read it, or click a tool to see its inputs and outputs."
      caption="Orange files come from you, blue ones from the foundry's PDK, green ones from tools. No single file holds everything: timing is in Liberty, shapes in LEF, positions in DEF, polygons in GDSII."
      illustrative="a simplified chain; real flows add more files (test patterns, power intent, reports) and some tools keep their own databases."
      description={`Files: ${FILES.map((f) => `${f.name} (${ORIGINS[f.origin].toLowerCase()})`).join(', ')}. Tools: ${TOOLS.map((t) => t.name).join(', ')}. Selected: ${sel.id}.`}
    >
      <SplitStage
        drawingMax={420}
        drawing={
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Files and the tools that read and write them">
            <defs>
              <marker id="ffc-arrow-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={ui.blue} />
              </marker>
              <marker id="ffc-arrow-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={ui.accent} />
              </marker>
            </defs>
            <text x={FX} y={16} fontSize="11.5" fontWeight="800" fill={ui.ink2}>FILES</text>
            <text x={TX} y={16} fontSize="11.5" fontWeight="800" fill={ui.ink2}>TOOLS</text>
            {edges.map((e, k) => {
              const fy = fileY(fileIdx(e.file)) + 13;
              const ty = toolY(toolIdx(e.tool)) + 17;
              const on = lit(e);
              const [x1, y1, x2, y2] = e.dir === 'read' ? [FX + FW, fy, TX - 2, ty] : [TX, ty, FX + FW + 4, fy];
              return (
                <path
                  key={k}
                  d={`M${x1} ${y1} C${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={on ? (e.dir === 'read' ? ui.blue : ui.accent) : ui.grid}
                  strokeWidth={on ? 2.2 : 1.2}
                  strokeDasharray={e.dir === 'write' ? '5 3' : undefined}
                  markerEnd={on ? `url(#ffc-arrow-${e.dir === 'read' ? 'r' : 'w'})` : undefined}
                />
              );
            })}
            {FILES.map((f, i) => {
              const on = sel.kind === 'file' && sel.id === f.id;
              const c = ORIGIN_COLOR[f.origin];
              const y = fileY(i);
              return (
                <g key={f.id} {...pressable(() => setSel({ kind: 'file', id: f.id }), `${f.name} file, ${ORIGINS[f.origin]}`, on)}>
                  <rect x={FX} y={y} width={FW} height={26} rx="5" fill={on ? c : ui.paper} stroke={c} strokeWidth={on ? 2.5 : 1.6} />
                  <rect x={FX} y={y} width={6} height={26} rx="2" fill={c} />
                  <text x={FX + 13} y={y + 17.5} fontSize="12.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>
                    {f.name}
                  </text>
                  <text x={FX + FW - 7} y={y + 17.5} textAnchor="end" fontSize="11" fill={on ? '#fff' : ui.ink2} className="fk-num">
                    {f.ext}
                  </text>
                </g>
              );
            })}
            {TOOLS.map((t, j) => {
              const on = sel.kind === 'tool' && sel.id === t.id;
              const y = toolY(j);
              return (
                <g key={t.id} {...pressable(() => setSel({ kind: 'tool', id: t.id }), `${t.name} tool`, on)}>
                  <rect x={TX} y={y} width={TW} height={34} rx="8" fill={on ? ui.ink : '#efe0c4'} stroke={ui.ink2} strokeWidth="1.4" />
                  <text x={TX + TW / 2} y={y + 21.5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>
                    {t.name}
                  </text>
                </g>
              );
            })}
          </svg>
        }
        panel={
          <>
            {panel}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: 8, fontSize: 13 }}>
              {Object.entries(ORIGINS).map(([k, v]) => (
                <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 2, background: ORIGIN_COLOR[k], display: 'inline-block' }} />
                  {v}
                </span>
              ))}
              <span>solid: tool reads it · dashed: tool writes it</span>
            </div>
          </>
        }
      />
    </FigureFrame>
  );
}
