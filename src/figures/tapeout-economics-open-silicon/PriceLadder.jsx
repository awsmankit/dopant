import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { CHECKED, routesFor } from './tapeoutModel.js';
import { useNarrow, money } from './format.js';

// What one small design costs on each route, as of the date the pages were read. Drag your design's
// area along the top scale; each row recomputes its price from the programme's own price rule (tiles,
// slots, fixed price, or € per mm² with a minimum area). Rows the design does not fit go grey.

const AREAS = [0.01, 0.1, 1, 10];

export default function PriceLadder() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [area, setArea] = useState(0.05);
  const routes = routesFor(area);

  const W = narrow ? 380 : 660;
  const FS = narrow ? 14.5 : 13;
  const L = narrow ? 30 : 214;
  const R = narrow ? 30 : 34;
  const TOP = 74;
  const ROW = narrow ? 64 : 46;
  const H = TOP + routes.length * ROW + 30;
  const as = log10([0.01, 20], [L, W - R]);
  const ps = log10([100, 300000], [L, W - R]);
  const barY = (i) => TOP + i * ROW + (narrow ? 22 : 8);

  return (
    <FigureFrame
      title="What a small design costs, by route"
      kind="interactive"
      hint="Drag the orange square along the top scale to set your design’s area."
      caption="Each route prices a different thing: tiles, slots of 1,000 dies, a fixed package, or area with a minimum charge. Tiles win for tiny designs; for a few mm² the minimums and slot sizes decide."
      illustrative={`prices as published on ${CHECKED}, standard rates, in the currency each page uses (€ and $ are not converted). Area means the core area your design needs; Tiny Tapeout includes one dev kit and shipping.`}
      description={`Design area ${area} mm². ${routes.map((r) => `${r.name}: ${r.price === null ? 'does not fit' : money(r.price, r.currency)} (${r.detail}; you get ${r.get})`).join('. ')}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Price of one design on five routes, with a draggable design area">
        {/* area scale */}
        <text x={L} y={16} fontSize={FS} fontWeight="700" fill={ui.ink}>your design’s area: {area < 0.1 ? area.toFixed(3) : area < 1 ? area.toFixed(2) : area.toFixed(1)} mm²</text>
        <line x1={L} x2={W - R} y1={40} y2={40} stroke={ui.accent} strokeWidth="3" opacity="0.4" strokeLinecap="round" />
        {AREAS.map((a) => (
          <text key={a} x={as(a)} y={60} textAnchor="middle" fontSize={FS - 2} fill={ui.ink2}>{a} mm²</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={as(area)}
          y={40}
          axis="x"
          label="Your design's area"
          valueText={`${area} mm²`}
          onDrag={({ x }) => setArea(Number(as.invert(Math.min(W - R, Math.max(L, x))).toPrecision(2)))}
          onStep={(dir, big) => setArea((v) => Math.min(20, Math.max(0.01, Number((v * (dir > 0 ? (big ? 3 : 1.25) : big ? 1 / 3 : 0.8)).toPrecision(2)))))}
        >
          <rect x="-9" y="-9" width="18" height="18" rx="2" fill={ui.accent} stroke="#fff" strokeWidth="2.5" />
        </DragHandle>

        {/* price rows */}
        {[1e3, 1e4, 1e5].map((p) => (
          <g key={p}>
            <line x1={ps(p)} x2={ps(p)} y1={TOP} y2={TOP + routes.length * ROW} stroke={ui.grid} />
            <text x={ps(p)} y={TOP + routes.length * ROW + 16} textAnchor="middle" fontSize={FS - 2} fill={ui.ink2}>{p.toLocaleString('en-US')}</text>
          </g>
        ))}
        {routes.map((r, i) => {
          const fits = r.price !== null;
          const y = barY(i);
          const bh = narrow ? 18 : 22;
          return (
            <g key={r.id}>
              <text x={narrow ? L : L - 10} y={narrow ? TOP + i * ROW + 15 : y + bh / 2 + 4.5} textAnchor={narrow ? 'start' : 'end'} fontSize={FS} fontWeight="700" fill={fits ? ui.ink : ui.ink2} opacity={fits ? 1 : 0.6}>
                {r.name}
              </text>
              {fits ? (
                <>
                  <rect x={L} y={y} width={ps(r.price) - L} height={bh} rx="4" fill={r.currency === '€' ? ui.blue : ui.ok} opacity="0.85" />
                  <text
                    x={ps(r.price) + (ps(r.price) > W - 150 ? -6 : 6)}
                    y={y + bh / 2 + 4.5}
                    textAnchor={ps(r.price) > W - 150 ? 'end' : 'start'}
                    fontSize={FS}
                    fontWeight="800"
                    fill={ps(r.price) > W - 150 ? '#fff' : ui.ink}
                  >
                    {money(r.price, r.currency)}
                  </text>
                  <text x={L} y={y + bh + (narrow ? 15 : 13)} fontSize={FS - 2.5} fill={ui.ink2}>{r.get}</text>
                </>
              ) : (
                <text x={L + 4} y={y + bh / 2 + 4.5} fontSize={FS - 1} fill={ui.ink2} fontStyle="italic">does not fit: {r.detail}</text>
              )}
            </g>
          );
        })}
        <text x={L} y={TOP + routes.length * ROW + 16} fontSize={FS - 2} fill={ui.ink2}>price (log)</text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">How each price is worked out</p>
        {routes.map((r) => (
          <p key={r.id} className="fk-panel__meta"><b>{r.name}:</b> {r.price === null ? 'does not fit' : r.detail}</p>
        ))}
      </div>
    </FigureFrame>
  );
}
