import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { TOOLS } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: tools sit on one axis, from fast and coarse to slow and detailed. Use the left end to prune many
// candidates and the right end to confirm a few, and know what evidence backs each tool's accuracy.

const KIND = {
  analytical: { label: 'analytical model', color: ui.blue },
  energy: { label: 'energy and area', color: ui.ok },
  cycle: { label: 'cycle-accurate simulation', color: '#8e1f6b' },
  rtl: { label: 'real RTL', color: ui.accent },
};

export default function ToolLandscape() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 600;
  const [sel, setSel] = useState('timeloop');
  const tool = TOOLS.find((t) => t.id === sel);

  const W = narrow ? 380 : 720;
  const fs = narrow ? 13.5 : 13;
  const n = TOOLS.length;
  let H;
  let place;
  if (narrow) {
    const rowH = 42;
    H = 40 + n * rowH + 30;
    place = (i) => ({ x: 52, y: 34 + i * rowH, w: W - 66, h: 34 });
  } else {
    H = 220;
    const step = (W - 180) / (n - 1);
    place = (i) => ({ x: 20 + i * step, y: i % 2 === 0 ? 46 : 104, w: 140, h: 40 });
  }

  const pick = (id) => setSel(id);

  return (
    <FigureFrame
      title="Exploration tools, from fast to detailed"
      kind="interactive"
      hint="Click a tool to see what it does, what goes in and out, and how it was checked."
      caption="Left: fast, coarse models that can sweep thousands of designs. Right: slow, detailed ones for a few finalists. Compare each result with the one next to it; a big disagreement means one of them is wrong."
      description={`${TOOLS.map((t) => t.name).join(', ')}, from fast and coarse to slow and detailed. Selected: ${tool.name}. ${tool.what} ${tool.io}. ${tool.check}`}
      controls={
        <div className="fk-panel" style={{ width: '100%' }} aria-live="polite">
          <div className="fk-panel__title">{tool.name}</div>
          <p style={{ margin: '4px 0' }}>{tool.what}</p>
          <p style={{ margin: '4px 0' }}>
            <strong>In → out:</strong> {tool.io}
          </p>
          <p style={{ margin: '4px 0' }}>
            <strong>Evidence:</strong> {tool.check}
          </p>
        </div>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Exploration tools along an axis from fast to detailed">
          <defs>
            <marker id="tl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
            </marker>
          </defs>
          {narrow ? (
            <g>
              <line x1={24} x2={24} y1={30} y2={H - 26} stroke={ui.ink2} strokeWidth="2" markerEnd="url(#tl-arrow)" />
              <text x={8} y={20} fontSize={fs - 1} fill={ui.ink2}>fast, coarse: thousands of designs</text>
              <text x={8} y={H - 6} fontSize={fs - 1} fill={ui.ink2}>slow, detailed: a few designs</text>
            </g>
          ) : (
            <g>
              <line x1={20} x2={W - 20} y1={176} y2={176} stroke={ui.ink2} strokeWidth="2" markerEnd="url(#tl-arrow)" />
              <text x={20} y={198} fontSize={fs - 1} fill={ui.ink2}>fast, coarse: thousands of designs</text>
              <text x={W - 20} y={198} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>slow, detailed: a few designs</text>
              {Object.entries(KIND).map(([k, v], i) => (
                <g key={k} transform={`translate(${20 + i * 170} 18)`}>
                  <rect width="12" height="12" rx="2" fill={v.color} />
                  <text x="18" y="11" fontSize={fs - 1} fill={ui.ink}>{v.label}</text>
                </g>
              ))}
            </g>
          )}
          {TOOLS.map((t, i) => {
            const p = place(i);
            const on = t.id === sel;
            const c = KIND[t.kind].color;
            return (
              <g
                key={t.id}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`${t.name}, ${KIND[t.kind].label}`}
                onClick={() => pick(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick(t.id);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                {!narrow && <line x1={p.x + p.w / 2} x2={p.x + p.w / 2} y1={p.y + p.h} y2={176} stroke={c} strokeDasharray="3 3" />}
                <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="8" fill={on ? c : ui.paper} stroke={c} strokeWidth={on ? 3 : 2} />
                <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 5} textAnchor="middle" fontSize={fs} fontWeight="700" fill={on ? '#fff' : ui.ink}>
                  {narrow ? `${t.name} · ${KIND[t.kind].label}` : t.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
