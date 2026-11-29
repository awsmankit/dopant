import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear, log10 } from '../kit/scales.js';
import { useNarrow } from './useNarrow.js';
import { HFE_ROWS, hfeGuaranteed, rowsThatMeet } from './datasheetModel.js';

// The 2N3904's DC current gain is not one number: the table has one row per collector current. Each
// column is one row of the table (the guaranteed range at that current). Drag the dashed line to the
// gain your circuit needs; a column turns green only where the datasheet guarantees at least that.
// Columns are separate test points, so nothing is drawn between them.

const H = 340;
const TOP = 330;
// Wide and narrow (phone) layouts: the narrow one keeps the text readable instead of shrinking it.
function layout(narrow) {
  const W = narrow ? 380 : 560;
  const M = { l: narrow ? 44 : 58, r: narrow ? 12 : 24, t: 34, b: 54 };
  return { W, M, COL: narrow ? 22 : 26, xs: log10([0.06, 170], [M.l, W - M.r]), ys: linear([0, TOP], [H - M.b, M.t]) };
}

const mA = (v) => `${v} mA`;

export default function HfeConditions() {
  const svgRef = useRef(null);
  const [boxRef, narrow] = useNarrow();
  const { W, M, COL, xs, ys } = layout(narrow);
  const [need, setNeed] = useState(100);
  const [sel, setSel] = useState(2);
  const row = HFE_ROWS[sel];
  const meets = rowsThatMeet(need);
  const clampNeed = (v) => Math.min(320, Math.max(10, Math.round(v / 5) * 5));

  return (
    <FigureFrame
      title="The same gain, at five different currents"
      kind="interactive"
      hint="Drag the dashed line to the gain your circuit needs, and click a column to read its table row."
      caption="“Gain 100 to 300” is one row of the table, at 10 mA. At 100 mA only 30 is promised. A number without its conditions is not a specification."
      description={`2N3904 DC current gain, guaranteed minimum at VCE = 1.0 V: ${HFE_ROWS.map((r) => `${mA(r.ic)} at least ${r.min}${r.max ? ` and at most ${r.max}` : ''}`).join('; ')}. A circuit needing a gain of ${need} is guaranteed at ${meets.length ? meets.map((r) => mA(r.ic)).join(', ') : 'none of these currents'}.`}
      controls={
        <>
          <Readout label="Gain your circuit needs" value={`≥ ${need}`} />
          <Readout label="Guaranteed at" value={meets.length ? meets.map((r) => mA(r.ic)).join(', ') : 'no current'} tone={meets.length ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={boxRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="2N3904 guaranteed current gain against collector current">
        <defs>
          {[['ok', ui.ok], ['bad', ui.bad]].map(([k, c]) => (
            <linearGradient key={k} id={`hfe-fade-${k}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor={c} />
              <stop offset="0.55" stopColor={c} />
              <stop offset="1" stopColor={c} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        <text x={W - M.r} y={M.t - 16} textAnchor="end" fontSize="12" fill={ui.ink2}>faded top: no maximum listed</text>
        {[0, 50, 100, 150, 200, 250, 300].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize="12.5" fill={ui.ink2}>{v}</text>
          </g>
        ))}
        <text x={M.l - 8} y={M.t - 16} fontSize="13" fill={ui.ink}>current gain h<tspan fontSize="10" dy="3">FE</tspan></text>
        {HFE_ROWS.map((r) => (
          <text key={`x${r.ic}`} x={xs(r.ic)} y={H - M.b + 18} textAnchor="middle" fontSize="12.5" fill={ui.ink2}>{r.ic}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 12} textAnchor="middle" fontSize="13" fill={ui.ink}>collector current, mA (log scale)</text>

        {HFE_ROWS.map((r, i) => {
          const ok = hfeGuaranteed(r, need);
          const c = ok ? ui.ok : ui.bad;
          const x = xs(r.ic) - COL / 2;
          const top = ys(r.max ?? TOP);
          const on = i === sel;
          const pick = () => setSel(i);
          return (
            <g
              key={r.ic}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${mA(r.ic)}: at least ${r.min}${r.max ? `, at most ${r.max}` : ', no maximum listed'}`}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick();
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect x={x - 6} y={M.t} width={COL + 12} height={H - M.b - M.t} fill="transparent" />
              <rect x={x} y={top} width={COL} height={ys(r.min) - top} fill={r.max ? c : `url(#hfe-fade-${ok ? 'ok' : 'bad'})`} opacity={on ? 0.38 : 0.2} />
              {r.max ? (
                <>
                  <line x1={x} x2={x + COL} y1={top} y2={top} stroke={c} strokeWidth="3" />
                  <text x={xs(r.ic)} y={top - 6} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={c}>≤ {r.max}</text>
                </>
              ) : null}
              <line x1={x} x2={x + COL} y1={ys(r.min)} y2={ys(r.min)} stroke={c} strokeWidth="4" />
              <text x={xs(r.ic)} y={ys(r.min) + 17} textAnchor="middle" fontSize="13" fontWeight="800" fill={c}>≥ {r.min}</text>
              {on && <rect x={x - 4} y={M.t - 2} width={COL + 8} height={H - M.b - M.t + 4} fill="none" stroke={ui.accent} strokeWidth="2" rx="4" />}
            </g>
          );
        })}

        <line x1={M.l} x2={W - M.r} y1={ys(need)} y2={ys(need)} stroke={ui.accent} strokeWidth="2" strokeDasharray="7 5" />
        <text x={(xs(1) + xs(10)) / 2} y={ys(need) - 7} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.accent}>{narrow ? 'need' : 'you need'} ≥ {need}</text>
        <DragHandle
          svgRef={svgRef}
          x={M.l}
          y={ys(need)}
          axis="y"
          label="Gain your circuit needs"
          valueText={`at least ${need}`}
          onDrag={({ y }) => setNeed(clampNeed(ys.invert(y)))}
          onStep={(dir, big) => setNeed((v) => clampNeed(v + dir * (big ? 50 : 5)))}
        />
      </svg>
      </div>
      <div className="fk-panel" aria-live="polite" style={{ '--c': hfeGuaranteed(row, need) ? ui.ok : ui.bad }}>
        <p className="fk-panel__title">
          Table row: I<sub>C</sub> = {mA(row.ic)}, V<sub>CE</sub> = 1.0 V
        </p>
        <p>
          Gain at least {row.min}
          {row.max ? `, at most ${row.max}` : ', no maximum listed'}. {hfeGuaranteed(row, need) ? `Your ${need} is guaranteed here.` : `Your ${need} is not guaranteed here: some parts will have less.`}
        </p>
        <p className="fk-panel__meta">onsemi 2N3904, Rev 9: T<sub>A</sub> = 25 °C, pulse test (pulse ≤ 300 µs, duty cycle ≤ 2 %).</p>
      </div>
    </FigureFrame>
  );
}
