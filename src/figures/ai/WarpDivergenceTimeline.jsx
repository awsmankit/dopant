import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, series } from '../kit/theme.js';
import { divergence, WARP } from './gpuModel.js';
import { useNarrow } from './useNarrow.js';

// A 32-lane warp: the learner clicks lanes to choose which side of a branch each thread takes, and the
// timeline below shows the passes the warp must issue (one per distinct path), with masked lanes grey.

const PRESETS = [
  { id: 'none', label: 'No divergence', cases: () => Array(WARP).fill(0) },
  { id: 'half', label: 'if / else, 16 and 16', cases: () => Array.from({ length: WARP }, (_, i) => (i < 16 ? 0 : 1)) },
  { id: 'odd', label: 'if (lane is odd)', cases: () => Array.from({ length: WARP }, (_, i) => i % 2) },
  { id: 'switch', label: '32-way switch', cases: () => Array.from({ length: WARP }, (_, i) => i) },
];
const colorOf = (c) => (c === 0 ? ui.blue : c === 1 ? ui.accent : series[(c % 4) + 2] ?? ui.ink2);
const pathName = (c, many) => (many ? `case ${c}` : c === 0 ? 'path A (if)' : 'path B (else)');

export default function WarpDivergenceTimeline() {
  const [cases, setCases] = useState(PRESETS[1].cases());
  const narrow = useNarrow();
  const d = divergence(cases);
  const many = d.paths.some((p) => p.case > 1);
  const cell = narrow ? 12.5 : 16;
  const left = narrow ? 8 : 130;
  const W = left + WARP * cell + 16;
  const rowH = d.passes > 8 ? cell + 2 : cell + 12;
  const top = 64;
  const H = top + (d.passes + 1) * rowH + 40 + (narrow ? 16 * (d.passes + 1) : 0);
  const flip = (lane) => {
    const next = cases.slice();
    next[lane] = next[lane] === 0 ? 1 : 0;
    setCases(next);
  };

  const rowY = (r) => top + r * (rowH + (narrow ? 16 : 0));

  return (
    <FigureFrame
      title="Divergence: a warp runs each branch path in turn"
      kind="interactive"
      hint="Click lanes in the top row to send threads down the other side of the branch, and count the passes the warp needs."
      caption="All 32 threads of a warp share one instruction at a time, so each distinct path is issued separately with the other lanes masked off. A 16/16 if/else takes 2 passes for 1 pass of work (50%); a 32-way switch takes 32 (1/32). Branching on whole warps costs nothing."
      description={`A 32-lane warp. ${d.passes} distinct path${d.passes > 1 ? 's' : ''}: ${d.paths.map((p) => `${pathName(p.case, many)} with ${p.lanes.length} lanes`).join(', ')}. The warp issues ${d.passes} pass${d.passes > 1 ? 'es' : ''} for one pass of work per lane, an efficiency of ${Math.round(d.efficiency * 1000) / 10}% in the branch, then reconverges with all lanes active.`}
      controls={
        <>
          <Readout label="Passes issued" value={d.passes} />
          <Readout label="Efficiency in the branch" value={d.passes === 32 ? '1/32 (3.1%)' : `${Math.round(d.efficiency * 1000) / 10}%`} tone={d.passes === 1 ? 'good' : d.passes > 2 ? 'bad' : undefined} />
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Try a pattern</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <Button key={p.id} onClick={() => setCases(p.cases())}>
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 760, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Warp lanes and the passes the warp issues">
        <text x={left} y={16} fontSize="12.5" fontWeight="800" fill={ui.ink}>
          Lane 0 … 31: which path each thread takes (click to flip)
        </text>
        {cases.map((c, lane) => (
          <g
            key={lane}
            tabIndex={0}
            role="switch"
            aria-checked={c !== 0}
            aria-label={`Lane ${lane}, ${pathName(c, many)}`}
            onClick={() => flip(lane)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                flip(lane);
              }
            }}
            style={{ cursor: 'pointer' }}
            className="fk-drag"
          >
            <rect x={left + lane * cell + 1} y={24} width={cell - 2} height={cell + 6} rx="3" fill={colorOf(c)} stroke={ui.ink} strokeWidth="0.6" />
            {!narrow && (
              <text x={left + lane * cell + cell / 2} y={24 + cell - 1} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" style={{ pointerEvents: 'none' }}>
                {many ? c : c === 0 ? 'A' : 'B'}
              </text>
            )}
          </g>
        ))}
        <line x1={left} x2={left + WARP * cell} y1={top - 8} y2={top - 8} stroke={ui.ink2} />
        <text x={narrow ? left : 8} y={top - 12} fontSize="11" fill={ui.ink2} dy={narrow ? 0 : 0}>
          {narrow ? '' : 'time ↓'}
        </text>
        {[...d.paths, { case: 'all', lanes: null }].map((p, r) => {
          const y0 = rowY(r);
          const label = p.case === 'all' ? 'reconverge' : pathName(p.case, many);
          return (
            <g key={String(p.case)}>
              <text x={narrow ? left : 8} y={narrow ? y0 + 11 : y0 + rowH / 2 + 3} fontSize={d.passes > 8 ? 9.5 : 11.5} fontWeight="700" fill={p.case === 'all' ? ui.ok : colorOf(p.case)}>
                {label}
              </text>
              {Array.from({ length: WARP }, (_, lane) => {
                const active = p.lanes === null || p.lanes.includes(lane);
                return (
                  <rect
                    key={lane}
                    x={left + lane * cell + 1}
                    y={y0 + (narrow ? 15 : 0) + 1}
                    width={cell - 2}
                    height={rowH - 4}
                    rx="2"
                    fill={active ? (p.case === 'all' ? ui.ok : colorOf(p.case)) : '#e6dac3'}
                    opacity={active ? 1 : 0.7}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
