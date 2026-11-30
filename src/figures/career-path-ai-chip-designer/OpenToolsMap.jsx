import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { STAGES, COMMUNITIES, ROLE_BY_ID, packChips, wrapText } from './careerModel.js';

// Aha: every stage of a chip project, from modelling to a real chip, has a free, active, open tool you
// can practise on today, and a community where people answer questions.

const W = 400;
const LABEL_W = 118;
const CHIPS_X = LABEL_W + 14;
const CHIPS_W = W - CHIPS_X - 4;
const CHIP_H = 26;
const CHIP_GAP = 6;
const CHAR_W = 7.3;

function press(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

// Lay out every stage, then the communities row, top to bottom.
function layout() {
  let y = 6;
  const stages = STAGES.map((s) => {
    const rows = packChips(s.tools.map((t) => t.name), CHIPS_W, { charW: CHAR_W, pad: 22, gap: CHIP_GAP });
    const h = Math.max(42, rows.length * (CHIP_H + CHIP_GAP) + 10);
    const out = { stage: s, y, h, rows };
    y += h + 14;
    return out;
  });
  const commY = y + 18;
  const commRows = packChips(COMMUNITIES.map((c) => c.name), W - 8, { charW: CHAR_W, pad: 22, gap: CHIP_GAP });
  const height = commY + commRows.length * (CHIP_H + CHIP_GAP) + 6;
  return { stages, commY, commRows, height };
}

const L = layout();
const TOOL_BY_NAME = Object.fromEntries(STAGES.flatMap((s) => s.tools.map((t) => [t.name, { ...t, stage: s }])));
const COMM_BY_NAME = Object.fromEntries(COMMUNITIES.map((c) => [c.name, c]));

function Chip({ x, y, w, name, on, onPick, community }) {
  return (
    <g role="button" tabIndex={0} aria-pressed={on} aria-label={name} onClick={onPick} onKeyDown={press(onPick)} style={{ cursor: 'pointer' }}>
      <rect x={x} y={y} width={w} height={CHIP_H} rx={CHIP_H / 2} fill={on ? ui.accent : community ? '#e7f0e9' : '#fffaf0'} stroke={on ? ui.accent : community ? ui.ok : ui.ink2} strokeWidth="1.4" />
      <text x={x + w / 2} y={y + 17.5} textAnchor="middle" fontSize="13" fontWeight="700" fill={on ? '#fff' : ui.ink}>{name}</text>
    </g>
  );
}

export default function OpenToolsMap() {
  const [sel, setSel] = useState('cocotb');
  const tool = TOOL_BY_NAME[sel];
  const comm = COMM_BY_NAME[sel];

  return (
    <FigureFrame
      title="An open tool for every stage"
      kind="interactive"
      hint="Click any tool or community to see what it is and where to find it."
      caption="Each stage of the project has a free tool under active development, so you can practise every role at home. The green row is where to ask questions."
      illustrative="a selection, not a complete list. Activity dates were read from GitHub on 30 November 2026 and will change."
      description={`Stages and open tools: ${STAGES.map((s) => `${s.name}: ${s.tools.map((t) => t.name).join(', ')}`).join('. ')}. Communities: ${COMMUNITIES.map((c) => c.name).join(', ')}. Selected: ${sel}.`}
    >
      <svg className="fk-svg" style={{ maxWidth: 540, margin: "0 auto" }} viewBox={`0 0 ${W} ${L.height}`} role="group" aria-label="Open tools by stage of a chip project">
        <defs>
          <marker id="otm-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {L.stages.map(({ stage, y, h, rows }, i) => {
          const lines = wrapText(stage.name, 14);
          const active = tool && tool.stage.id === stage.id;
          return (
            <g key={stage.id}>
              <rect x="4" y={y} width={LABEL_W} height={h} rx="8" fill={active ? ui.ink : ui.paper} stroke={ui.ink2} strokeWidth="1.3" />
              {lines.map((l, k) => (
                <text key={l} x={4 + LABEL_W / 2} y={y + h / 2 + 5 - (lines.length - 1) * 8 + k * 16} textAnchor="middle" fontSize="13.5" fontWeight="800" fill={active ? '#fff' : ui.ink}>{l}</text>
              ))}
              {i < L.stages.length - 1 && <line x1={4 + LABEL_W / 2} x2={4 + LABEL_W / 2} y1={y + h + 1} y2={y + h + 11} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#otm-arrow)" />}
              {rows.map((row, r) => row.map((c) => (
                <Chip key={c.name} x={CHIPS_X + c.x} y={y + 5 + r * (CHIP_H + CHIP_GAP) + (rows.length === 1 ? (h - 10 - CHIP_H) / 2 : 0)} w={c.w} name={c.name} on={sel === c.name} onPick={() => setSel(c.name)} />
              )))}
            </g>
          );
        })}
        <text x="4" y={L.commY - 8} fontSize="12.5" fontWeight="800" fill={ui.ok}>COMMUNITIES: WHERE TO ASK</text>
        {L.commRows.map((row, r) => row.map((c) => (
          <Chip key={c.name} community x={4 + c.x} y={L.commY + r * (CHIP_H + CHIP_GAP)} w={c.w} name={c.name} on={sel === c.name} onPick={() => setSel(c.name)} />
        )))}
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': comm ? ui.ok : ui.accent }}>
        {tool && (
          <>
            <p className="fk-panel__title">{tool.name} <span className="fk-panel__meta">· {tool.stage.name}, used in {ROLE_BY_ID[tool.stage.role].name.toLowerCase()}</span></p>
            <p>{tool.what}</p>
            <p className="fk-panel__meta">
              {tool.repo ? <a href={`https://github.com/${tool.repo}`} target="_blank" rel="noreferrer">github.com/{tool.repo}</a> : <a href={tool.url} target="_blank" rel="noreferrer">{tool.url.replace('https://', '')}</a>}
              {tool.repo ? ` · last push ${tool.pushed}, checked 30 November 2026` : ' · checked 30 November 2026'}
            </p>
          </>
        )}
        {comm && (
          <>
            <p className="fk-panel__title">{comm.name}</p>
            <p>{comm.what}</p>
            {comm.url && <p className="fk-panel__meta"><a href={comm.url} target="_blank" rel="noreferrer">{comm.url.replace('https://', '')}</a></p>}
          </>
        )}
      </div>
    </FigureFrame>
  );
}
