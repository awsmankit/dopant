import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Toggle } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { INDUSTRY, SUPPLIERS } from './startModel.js';

// Who makes what: the chain from the chip designer to the customer, with the tools, blocks and process
// kit flowing in from the side. Click any box for a definition; switch on "IDM" to see a company that
// does design, manufacturing and packaging itself.

const W = 680;
const H = 300;
const BW = 118;
const BH = 62;
const GAP = (W - 20 - INDUSTRY.length * BW) / (INDUSTRY.length - 1);
const Y = 168;
const bx = (i) => 10 + i * (BW + GAP);

export default function IndustryFlow() {
  const [sel, setSel] = useState('design');
  const [idm, setIdm] = useState(false);
  const all = [...INDUSTRY, ...SUPPLIERS];
  const item = all.find((b) => b.id === sel);

  const box = (b, x, y, w, h, tone) => {
    const on = b.id === sel;
    return (
      <g
        key={b.id}
        role="button"
        tabIndex={0}
        aria-pressed={on}
        aria-label={b.name}
        onClick={() => setSel(b.id)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(b.id))}
        style={{ cursor: 'pointer' }}
      >
        <rect x={x} y={y} width={w} height={h} rx="8" fill={on ? tone : ui.paper} stroke={tone} strokeWidth={on ? 2.5 : 1.6} />
        <text x={x + w / 2} y={y + (b.sub ? h / 2 - 2 : h / 2 + 5)} textAnchor="middle" fontSize="13" fontWeight="800" fill={on ? '#fff' : ui.ink}>{b.name}</text>
        {b.sub && <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" fontSize="10.5" fill={on ? '#fff' : ui.ink2}>{b.sub}</text>}
      </g>
    );
  };

  return (
    <FigureFrame
      title="Who makes what"
      kind="interactive"
      hint="Click any box. Then switch on IDM."
      caption="A modern AI chip is usually designed by one company, made by a foundry and packaged by a specialist. The layout leaves the designer at tape-out as data; everything after that is physical."
      description="Chip designer, then foundry, then assembly and test, then board and system maker, then the customer. EDA tools, IP blocks and the foundry's PDK all flow into the chip designer. An integrated device manufacturer (IDM) does design, fabrication and packaging itself."
      controls={<Toggle label="Show an IDM (does all three itself)" checked={idm} onChange={setIdm} />}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Industry flow; each box is a button">
        <defs>
          <marker id="fk-ind-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {/* suppliers feeding the designer */}
        {SUPPLIERS.map((s, i) => {
          const x = 10 + i * 128;
          return (
            <g key={s.id}>
              {box(s, x, 24, 112, 40, ui.blue)}
              <path d={`M${x + 56} 64 C${x + 56} 110 ${bx(0) + BW / 2} 120 ${bx(0) + BW / 2} ${Y - 4}`} fill="none" stroke={ui.ink2} strokeWidth="1.4" markerEnd="url(#fk-ind-arrow)" />
            </g>
          );
        })}
        {/* main chain */}
        {INDUSTRY.map((b, i) => (
          <g key={b.id}>
            {box(b, bx(i), Y, BW, BH, i === 0 ? ui.accent : ui.ink)}
            {i < INDUSTRY.length - 1 && (
              <line x1={bx(i) + BW + 2} x2={bx(i + 1) - 3} y1={Y + BH / 2} y2={Y + BH / 2} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#fk-ind-arrow)" />
            )}
          </g>
        ))}
        {/* the tape-out handoff travels along the first arrow */}
        <text x={(bx(0) + BW + bx(1)) / 2} y={Y - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.accent}>tape-out data</text>
        <circle r="5" fill={ui.accent} className="fk-travel" style={{ '--x0': `${bx(0) + BW}px`, '--x1': `${bx(1) - 6}px`, '--y': `${Y + BH / 2}px` }} />
        {idm && (
          <g>
            <rect x={bx(0) - 6} y={Y - 26} width={bx(2) + BW - bx(0) + 12} height={BH + 52} rx="12" fill="none" stroke={ui.ok} strokeWidth="2.5" strokeDasharray="7 5" />
            <text x={bx(0) + 4} y={Y + BH + 20} fontSize="12.5" fontWeight="800" fill={ui.ok}>IDM: one company does all three (e.g. Intel)</text>
          </g>
        )}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{item.name}</p>
        <p>{item.text}</p>
      </div>
    </FigureFrame>
  );
}
