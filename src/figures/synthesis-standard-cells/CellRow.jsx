import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { CELLS, NWELL_FROM, PALETTE, RAIL_HALF, ROW_SITES, SITE, START_ROWS, cellWidth, placeRow } from './synthModel.js';
import { ClickStyle, Pill } from './parts.jsx';
import { act, mono } from './helpers.js';

// Aha: every cell has the same height and a whole number of sites, so any cell fits beside any other and
// the power rails join by themselves; the upper row is flipped so the two rows share one VPWR rail.

const FILL = { logic: '#f6e2c0', flop: '#f3c59b', physical: '#dfe6ee' };
const SHORT = { tapvpwrvgnd_1: 'tap', fill_1: 'fill' };
const label = (n) => SHORT[n] ?? n;

export default function CellRow() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [rows, setRows] = useState(START_ROWS);
  const [active, setActive] = useState(0);
  const [last, setLast] = useState('dfxtp_1');
  const [msg, setMsg] = useState(null);

  const ps = narrow ? 8.5 : 15; // px per site
  const pu = ps / SITE.w; // px per µm
  const rowH = SITE.h * pu;
  const rail = RAIL_HALF * pu;
  const L = narrow ? 18 : 64;
  const W = L + ROW_SITES * ps + 12;
  const top = 26;
  // row 1 (index 0) at the bottom, row 2 (index 1) flipped on top of it
  const rowTop = (r) => top + rail + (r === 1 ? 0 : rowH);
  const palY = top + 2 * rowH + 2 * rail + 28;
  const perLine = narrow ? 4 : 5;
  const pillGap = narrow ? 6 : 12;
  const pillW = (ROW_SITES * ps - (perLine - 1) * pillGap) / perLine;
  const H = palY + Math.ceil(PALETTE.length / perLine) * 38 + 6;

  const stats = rows.map((r) => placeRow(r, ROW_SITES));

  const add = (name) => {
    const s = stats[active];
    setLast(name);
    if (s.used + CELLS[name].sites > ROW_SITES) {
      setMsg(`No room: row ${active + 1} has ${s.free} free sites and ${name} needs ${CELLS[name].sites}. Click a placed cell to remove it, or pick the other row.`);
      return;
    }
    setMsg(null);
    setRows((rs) => rs.map((r, i) => (i === active ? [...r, name] : r)));
  };
  const remove = (ri, k) => {
    setLast(rows[ri][k]);
    setMsg(null);
    setRows((rs) => rs.map((r, i) => (i === ri ? r.filter((_, j) => j !== k) : r)));
  };

  const c = CELLS[last];
  const railY = [top + 2 * rowH + rail, top + rowH + rail, top + rail]; // VGND (bottom), VPWR (shared), VGND (top)

  return (
    <FigureFrame
      title="Standard cells in two rows"
      kind="interactive"
      hint="Click a row to choose it, then click cells in the palette to add them. Click a placed cell to remove it."
      caption="Every SKY130 high-density cell is 2.72 µm tall and a whole number of 0.46 µm sites wide, so cells butt together in any order and their power rails join up. The upper row is flipped, so both rows share the power rail in the middle. A flip-flop is as wide as five small gates."
      illustrative="drawn to scale from the SKY130 LEF sizes; the inside of each cell is not drawn, and the n-well band is taken from inv_1's layout."
      description={`Two rows of ${ROW_SITES} sites (${(ROW_SITES * SITE.w).toFixed(2)} µm). ${rows.map((r, i) => `Row ${i + 1}: ${r.join(', ') || 'empty'}, ${stats[i].used} of ${ROW_SITES} sites used`).join('. ')}. Last cell: ${last}, ${c.sites} sites, ${cellWidth(last).toFixed(2)} µm × ${SITE.h} µm = ${c.area} µm².`}
      controls={<Button onClick={() => { setRows(START_ROWS); setMsg(null); setActive(0); }}>Reset the rows</Button>}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two standard-cell rows and a palette of cells">
          <ClickStyle />
          {[0, 1].map((r) => {
            const y0 = rowTop(r);
            const flipped = r === 1;
            // n-well sits next to VPWR: the top part of row 1, the bottom part of the flipped row 2
            const nwH = (SITE.h - NWELL_FROM) * pu;
            const nwY = flipped ? y0 + rowH - nwH : y0;
            const sel = active === r;
            return (
              <g key={r}>
                <g className="ssc-click" role="button" tabIndex={0} aria-pressed={sel} aria-label={`Choose row ${r + 1}${flipped ? ' (flipped)' : ''} for new cells`} {...act(() => { setActive(r); setMsg(null); })}>
                  <rect x={L} y={y0} width={ROW_SITES * ps} height={rowH} fill={sel ? '#fff6e6' : '#fbf3e4'} />
                  <rect className="ssc-hover" x={L} y={y0} width={ROW_SITES * ps} height={rowH} fill={ui.accent} opacity="0" />
                  <rect x={L} y={nwY} width={ROW_SITES * ps} height={nwH} fill="#c9d8ec" opacity="0.45" />
                  {Array.from({ length: ROW_SITES + 1 }, (_, k) => (
                    <line key={k} x1={L + k * ps} x2={L + k * ps} y1={y0} y2={y0 + rowH} stroke={ui.grid} strokeWidth={k % 5 ? 0.6 : 1.2} />
                  ))}
                  <rect className="ssc-focus" x={L - 3} y={y0 - 3} width={ROW_SITES * ps + 6} height={rowH + 6} fill="none" stroke={ui.ink} strokeWidth="2" />
                </g>
                {stats[r].placed.map((p, k) => {
                  const x = L + p.site * ps;
                  const w = p.sites * ps;
                  const kind = CELLS[p.name].kind;
                  const vertical = w < (narrow ? 34 : 50);
                  const cx = x + w / 2;
                  const cy = y0 + rowH / 2;
                  return (
                    <g key={`${p.name}-${k}`} className="ssc-click" role="button" tabIndex={0} aria-label={`${p.name}, ${p.sites} sites, in row ${r + 1}. Remove it.`} {...act(() => remove(r, k))}>
                      <rect x={x + 0.5} y={y0 + 0.5} width={w - 1} height={rowH - 1} fill={FILL[kind]} stroke={ui.ink} strokeWidth="1.3" />
                      <rect className="ssc-hover" x={x} y={y0} width={w} height={rowH} fill={ui.bad} opacity="0" />
                      <rect className="ssc-focus" x={x + 2} y={y0 + 2} width={w - 4} height={rowH - 4} fill="none" stroke={ui.accent} strokeWidth="2.5" />
                      {vertical ? (
                        <text transform={`translate(${cx + 3.5} ${cy}) rotate(-90)`} textAnchor="middle" fontSize={narrow ? 8 : 10.5} fontWeight="700" fill={ui.ink} fontFamily={mono}>{label(p.name)}</text>
                      ) : (
                        <>
                          <text x={cx} y={cy - 2} textAnchor="middle" fontSize={narrow ? 8.5 : 11.5} fontWeight="800" fill={ui.ink} fontFamily={mono}>{label(p.name)}</text>
                          <text x={cx} y={cy + (narrow ? 9 : 13)} textAnchor="middle" fontSize={narrow ? 7.5 : 10} fill={ui.ink2}>{p.sites} sites</text>
                        </>
                      )}
                    </g>
                  );
                })}
                {!narrow && (
                  <text transform={`translate(${L - 44} ${y0 + rowH / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={sel ? ui.accent : ui.ink2}>
                    {`row ${r + 1}${flipped ? ' (flipped)' : ''}`}
                  </text>
                )}
              </g>
            );
          })}
          {/* met1 power rails, half inside each row, drawn over the cells */}
          {railY.map((y, k) => (
            <g key={k} pointerEvents="none">
              <rect x={L} y={y - rail} width={ROW_SITES * ps} height={2 * rail} fill={k === 1 ? '#c0392b' : '#2457b5'} opacity="0.55" />
              {!narrow && (
                <text x={L - 6} y={y + 4} textAnchor="end" fontSize="11" fontWeight="800" fill={k === 1 ? '#a02a1d' : ui.blue} fontFamily={mono}>
                  {k === 1 ? 'VPWR' : 'VGND'}
                </text>
              )}
            </g>
          ))}
          {narrow && (
            <text x={L} y={top - 8} fontSize="9" fill={ui.ink2}>
              <tspan fill={ui.blue} fontWeight="800">blue</tspan> ground rails, <tspan fill="#a02a1d" fontWeight="800">red</tspan> shared power rail
            </text>
          )}
          {!narrow && (
            <text x={L} y={top - 10} fontSize="11" fill={ui.ink2}>
              grid: one line per 0.46 µm site · shaded band: n-well (p-type transistors) next to VPWR
            </text>
          )}
          <text x={L} y={palY - 10} fontSize={narrow ? 10 : 12} fontWeight="800" fill={ui.ink}>
            {`Add to row ${active + 1} (name · sites). Used: row 1 ${stats[0].used}/${ROW_SITES}, row 2 ${stats[1].used}/${ROW_SITES}`}
          </text>
          {PALETTE.map((n, i) => {
            const col = i % perLine;
            const line = Math.floor(i / perLine);
            return (
              <Pill
                key={n}
                x={L + col * (pillW + pillGap)}
                y={palY + line * 38}
                w={pillW}
                h={28}
                fontSize={narrow ? 9.5 : 12}
                label={`${label(n)} · ${CELLS[n].sites}`}
                ariaLabel={`Add ${n}, ${CELLS[n].sites} sites, to row ${active + 1}`}
                onClick={() => add(n)}
              />
            );
          })}
        </svg>
      </div>
      <div className={`fk-panel${msg ? ' fk-panel--bad' : ''}`} aria-live="polite" style={{ '--c': msg ? ui.bad : FILL[c.kind] === FILL.physical ? ui.blue : ui.accent }}>
        <p className="fk-panel__title">
          {last}: {c.what}
        </p>
        <p>
          {c.sites} sites × 0.46 µm = {cellWidth(last).toFixed(2)} µm wide, 2.72 µm tall: {c.area} µm². {c.kind === 'physical' ? c.fn.charAt(0).toUpperCase() + c.fn.slice(1) + '; it has no logic.' : `Liberty area ${c.area} µm², the same number.`}
        </p>
        {msg && <p>{msg}</p>}
      </div>
    </FigureFrame>
  );
}
