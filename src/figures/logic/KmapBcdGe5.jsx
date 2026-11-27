import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { series, ui } from '../kit/theme.js';
import { KitStyle } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { BCD_GE5, cellMinterm, gateCount, groupRects, minimise, sopText, termText, totalLiterals } from './kmapModel.js';

// A 4-variable K-map the learner edits by clicking cells (0 -> 1 -> X -> 0). An exact minimiser
// (kmapModel.js) redraws the groups and the minimal sum of products after every click, and the panel
// beside it compares the result with and without using the don't-care cells.

const GROUP_COLOURS = [series[3], series[4], series[5], series[0], series[2], series[1]];
const CELL = 64;
const ROW_LABELS = ['00', '01', '11', '10'];
const NEXT = { 0: 1, 1: 'X', X: 0 };

export default function KmapBcdGe5() {
  const [cells, setCells] = useState(BCD_GE5);
  const [useDc, setUseDc] = useState(true);
  const [focusTerm, setFocusTerm] = useState(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;

  const withDc = useMemo(() => minimise(cells, true), [cells]);
  const noDc = useMemo(() => minimise(cells, false), [cells]);
  const shown = useDc ? withDc : noDc;
  const hasX = cells.includes('X');

  const MX = 70; // map origin
  const MY = 74;
  const W = narrow ? 420 : 780;
  const PX = narrow ? 20 : MX + 4 * CELL + 60; // panel origin
  const PY = narrow ? MY + 4 * CELL + 36 : 40;
  const H = narrow ? PY + 252 : 400;

  const flip = (m) => setCells((cs) => cs.map((v, i) => (i === m ? NEXT[v] : v)));
  const isBcd = cells.every((v, i) => v === BCD_GE5[i]);

  const terms = shown.constant === null ? shown.terms : [];
  const groupInset = (k) => 4 + k * 5;

  const description = `A Karnaugh map with rows AB and columns CD in Gray order 00, 01, 11, 10. Cells holding 1: ${cells
    .map((v, m) => (v === 1 ? m : null))
    .filter((m) => m !== null)
    .join(', ') || 'none'}; don't-care cells: ${cells
    .map((v, m) => (v === 'X' ? m : null))
    .filter((m) => m !== null)
    .join(', ') || 'none'}. Using the don't-cares the minimal sum of products is f = ${sopText(withDc)} (${totalLiterals(withDc)} literals); treating them as 0 it is f = ${sopText(noDc)} (${totalLiterals(noDc)} literals).`;

  const panelCard = (res, dc, y) => {
    const active = useDc === dc;
    const lits = totalLiterals(res);
    return (
      <g
        className="lg-click"
        role="button"
        tabIndex={0}
        aria-pressed={active}
        aria-label={`Show the groups when X cells are ${dc ? 'used' : 'treated as 0'}`}
        onClick={() => setUseDc(dc)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setUseDc(dc);
          }
        }}
      >
        <rect x={PX} y={y} width={W - PX - 16} height={96} rx="10" fill={active ? '#fff3df' : '#fffaf0'} stroke={active ? ui.accent : ui.grid} strokeWidth={active ? 2.2 : 1.5} />
        <rect className="lg-click__hover" x={PX} y={y} width={W - PX - 16} height={96} rx="10" fill={ui.accent} opacity="0" />
        <text x={PX + 14} y={y + 22} fontSize="12.5" fontWeight="800" fill={active ? ui.accent : ui.ink2}>
          {dc ? 'X cells used where they help' : 'X cells treated as 0'}
          {active ? '  · shown on the map' : '  · click to show'}
        </text>
        <SopLine res={res} x={PX + 14} y={y + 54} active={active} onHover={active ? setFocusTerm : undefined} />
        <text x={PX + 14} y={y + 82} fontSize="12" fill={ui.ink2} className="fk-num">
          {res.constant !== null
            ? 'a constant: no gates'
            : `${res.terms.length} term${res.terms.length === 1 ? '' : 's'} · ${lits} literal${lits === 1 ? '' : 's'} · ${gateCount(res)} gate${gateCount(res) === 1 ? '' : 's'}`}
        </text>
        <rect className="lg-click__focus" x={PX - 3} y={y - 3} width={W - PX - 10} height={102} rx="12" fill="none" stroke={ui.accent} strokeWidth="2.5" />
      </g>
    );
  };

  return (
    <FigureFrame
      title="Group the 1s on a Karnaugh map"
      kind="interactive"
      hint="Click a cell to cycle it 0 → 1 → X. Then click the lower card to see the circuit you get if the X cells must be 0."
      caption="Neighbouring cells differ in one variable, so a group of 2, 4 or 8 cells drops 1, 2 or 3 variables. For BCD ≥ 5 the six unused codes (X) let the groups grow: A + BD + BC needs 5 literals instead of 9."
      description={description}
      controls={
        <>
          <Readout label="Literals with X used / as 0" value={`${totalLiterals(withDc)} / ${totalLiterals(noDc)}`} tone={totalLiterals(withDc) < totalLiterals(noDc) ? 'good' : undefined} />
          <Button onClick={() => { setCells(BCD_GE5); setUseDc(true); }} disabled={isBcd && useDc}>
            Reset to BCD ≥ 5
          </Button>
          <Button onClick={() => setCells(Array(16).fill(0))}>Clear the map</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Karnaugh map for a 4-input function">
          <KitStyle />
          {/* axis labels */}
          <text x={MX - 14} y={MY - 30} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ink}>
            AB
          </text>
          <text x={MX - 4} y={MY - 30} fontSize="13" fill={ui.ink2}>
            \
          </text>
          <text x={MX + 6} y={MY - 30} fontSize="13" fontWeight="800" fill={ui.ink}>
            CD
          </text>
          {ROW_LABELS.map((l, i) => (
            <g key={l}>
              <text x={MX + i * CELL + CELL / 2} y={MY - 10} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink} className="fk-num">
                {l}
              </text>
              <text x={MX - 10} y={MY + i * CELL + CELL / 2 + 5} textAnchor="end" fontSize="13" fontWeight="700" fill={ui.ink} className="fk-num">
                {l}
              </text>
            </g>
          ))}
          {!narrow && (
            <text x={MX + 2 * CELL} y={MY + 4 * CELL + 26} textAnchor="middle" fontSize="11" fill={ui.ink2}>
              Gray order: each step changes one bit, and the edges wrap round
            </text>
          )}

          {/* cells */}
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const m = cellMinterm(r, c);
              const v = cells[m];
              const x = MX + c * CELL;
              const y = MY + r * CELL;
              return (
                <g
                  key={m}
                  className="lg-click"
                  role="button"
                  tabIndex={0}
                  aria-label={`Cell ${m}: A B C D = ${m.toString(2).padStart(4, '0')}, value ${v}. Click to change.`}
                  onClick={() => flip(m)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      flip(m);
                    }
                  }}
                >
                  <rect x={x} y={y} width={CELL} height={CELL} fill={v === 'X' ? '#fbe7e2' : '#fffaf0'} stroke={ui.ink2} strokeWidth="1" />
                  <rect className="lg-click__hover" x={x} y={y} width={CELL} height={CELL} fill={ui.accent} opacity="0" />
                  <text x={x + CELL / 2} y={y + CELL / 2 + 9} textAnchor="middle" fontSize={v === 0 ? 20 : 26} fontWeight={v === 0 ? 600 : 800} fill={levelColor(v)} opacity={v === 0 ? 0.55 : 1} className="fk-num">
                    {v}
                  </text>
                  <rect className="lg-click__focus" x={x + 2} y={y + 2} width={CELL - 4} height={CELL - 4} fill="none" stroke={ui.accent} strokeWidth="2.5" rx="4" />
                </g>
              );
            }),
          )}
          <rect x={MX} y={MY} width={4 * CELL} height={4 * CELL} fill="none" stroke={ui.ink} strokeWidth="1.8" />

          {/* groups */}
          <g style={{ pointerEvents: 'none' }}>
            {terms.map((t, k) => {
              const col = GROUP_COLOURS[k % GROUP_COLOURS.length];
              const ins = groupInset(k);
              const dimmed = focusTerm !== null && focusTerm !== k;
              return groupRects(t).map((g, j) => {
                const x0 = MX + g.c0 * CELL + (g.openLeft ? -8 : ins);
                const x1 = MX + (g.c1 + 1) * CELL - (g.openRight ? -8 : ins);
                const y0 = MY + g.r0 * CELL + (g.openTop ? -8 : ins);
                const y1 = MY + (g.r1 + 1) * CELL - (g.openBottom ? -8 : ins);
                return (
                  <rect
                    key={`${k}-${j}`}
                    x={x0}
                    y={y0}
                    width={x1 - x0}
                    height={y1 - y0}
                    rx="14"
                    fill={col}
                    fillOpacity={dimmed ? 0.02 : 0.1}
                    stroke={col}
                    strokeWidth={focusTerm === k ? 4 : 2.6}
                    strokeOpacity={dimmed ? 0.25 : 1}
                    style={{ transition: 'all 200ms ease' }}
                  />
                );
              });
            })}
          </g>

          {/* minterm numbers drawn over the groups, with a paper halo */}
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <text
                key={`n${r}${c}`}
                x={MX + c * CELL + 6}
                y={MY + r * CELL + 14}
                fontSize="10"
                fill={ui.ink2}
                stroke="#fffaf0"
                strokeWidth="3"
                paintOrder="stroke"
                className="fk-num"
                style={{ pointerEvents: 'none' }}
              >
                {cellMinterm(r, c)}
              </text>
            )),
          )}

          {/* comparison panel */}
          <text x={PX} y={PY + 2} fontSize="14" fontWeight="800" fill={ui.ink}>
            Smallest sum of products
          </text>
          <text x={PX} y={PY + 20} fontSize="11.5" fill={ui.ink2}>
            {hasX ? 'Each coloured group is one AND term.' : 'No X cells: both answers are the same.'}
          </text>
          {panelCard(withDc, true, PY + 32)}
          {panelCard(noDc, false, PY + 32 + 110)}
          {!narrow && (
            <text x={PX} y={PY + 32 + 232} fontSize="11.5" fill={ui.ink2}>
              <tspan x={PX} dy="0">A group of 2 cells drops 1 variable, 4 cells drop 2,</tspan>
              <tspan x={PX} dy="16">8 cells drop 3. Groups may overlap and wrap round the edges.</tspan>
              <tspan x={PX} dy="16">X cells never need covering; use them only if a group grows.</tspan>
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}

function SopLine({ res, x, y, active, onHover }) {
  if (res.constant !== null) {
    return (
      <text x={x} y={y} fontSize="20" fontWeight="800" fill={ui.ink}>
        f = {res.constant}
      </text>
    );
  }
  return (
    <text x={x} y={y} fontSize={res.terms.length > 4 ? 15 : 20} fontWeight="800" fill={ui.ink}>
      f ={' '}
      {res.terms.map((t, k) => (
        <tspan
          key={k}
          fill={active ? GROUP_COLOURS[k % GROUP_COLOURS.length] : ui.ink}
          onMouseEnter={onHover ? () => onHover(k) : undefined}
          onMouseLeave={onHover ? () => onHover(null) : undefined}
        >
          {k > 0 && <tspan fill={ui.ink2}> + </tspan>}
          {termText(t)}
        </tspan>
      ))}
    </text>
  );
}
