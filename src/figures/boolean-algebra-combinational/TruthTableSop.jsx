import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { series, ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { levelColor } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { MAJORITY, allRows, canonicalSop, cubeLiterals, cubeText, minimalSop, mintermText, onRows, rowsOf } from './boolModel.js';

// Aha: a truth table already is a formula. Each row with a 1 gives one AND term that is 1 on that row
// only; OR them together and you have the function. Merging terms that differ in one input gives the
// same function with fewer gates.

const TERM_COLOURS = [series[3], series[4], series[5], series[2], series[1], series[0]];
const RH = 30;
const CW = 34;

function wrapTerms(terms, perLine) {
  const lines = [];
  for (let i = 0; i < terms.length; i += perLine) lines.push(terms.slice(i, i + perLine));
  return lines;
}

export default function TruthTableSop() {
  const [out, setOut] = useState(MAJORITY);
  const [focus, setFocus] = useState(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;

  const min = useMemo(() => minimalSop(out), [out]);
  const ones = onRows(out);
  const terms = ones.map((i) => mintermText(i));
  const minTerms = min.constant === null ? min.terms : [];
  const focusRows = focus !== null && minTerms[focus] ? rowsOf(minTerms[focus]) : [];
  const minLits = minTerms.reduce((s, t) => s + cubeLiterals(t), 0);

  const TX = narrow ? 40 : 30;
  const TY = 36;
  const W = narrow ? 380 : 680;
  const PX = narrow ? 20 : 340;
  const PY = narrow ? TY + RH * 9 + 30 : 40;
  const perLine = 3;
  const sopLines = wrapTerms(terms, perLine);

  const flip = (i) => {
    setFocus(null);
    setOut((o) => o.map((v, k) => (k === i ? 1 - v : v)));
  };
  const isMaj = out.every((v, i) => v === MAJORITY[i]);
  const ySop = PY + 46;
  const yMin = ySop + Math.max(1, sopLines.length) * 24 + 40;
  // place the term chips, wrapping onto a new line when the row is full
  const chips = [];
  {
    let x = PX + 34;
    let line = 0;
    minTerms.forEach((t, k) => {
      const txt = cubeText(t);
      const w = 14 + txt.length * 11;
      if (x + w > W - 8) {
        x = PX + 34;
        line += 1;
      }
      chips.push({ t, k, txt, w, x, y: yMin + 30 + line * 38, first: x === PX + 34 });
      x += w + 20;
    });
  }
  const chipLines = chips.length ? chips[chips.length - 1].y - (yMin + 30) : 0;
  const H = Math.max(narrow ? 0 : TY + RH * 9 + 20, yMin + 100 + chipLines);

  return (
    <FigureFrame
      title="From a truth table to a formula"
      kind="interactive"
      hint="Click the f column to set each output to 0 or 1, and watch the formula write itself."
      caption="Every row with f = 1 gives one AND term that is 1 on that row only (A′ means A is 0). OR those terms together: that is the sum of products. Terms that differ in one input merge, so the majority vote A′BC + AB′C + ABC′ + ABC shrinks to AB + AC + BC."
      description={`Truth table for A, B, C. Rows with f = 1: ${ones.join(', ') || 'none'}. Read off the table: f = ${canonicalSop(out)}. Fewest terms: f = ${
        min.constant !== null ? min.constant : minTerms.map((t) => cubeText(t)).join(' + ')
      }.`}
      controls={
        <>
          <Readout label="Inputs to AND gates: as read / simplest" value={`${ones.length * 3} / ${minLits}`} tone={minLits < ones.length * 3 ? 'good' : undefined} />
          <Button onClick={() => setOut(MAJORITY)} disabled={isMaj}>
            Majority vote
          </Button>
          <Button onClick={() => setOut(Array(8).fill(0))}>All 0</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three-input truth table and the formula read from it">
          <KitStyle />
          {['A', 'B', 'C', 'f'].map((h, k) => (
            <text key={h} x={TX + k * CW + CW / 2 + (k === 3 ? 6 : 0)} y={TY + 18} textAnchor="middle" fontSize="14" fontWeight="800" fill={k === 3 ? ui.accent : ui.ink2}>
              {h}
            </text>
          ))}
          <text x={TX + 4 * CW + 28} y={TY + 18} fontSize="12.5" fontWeight="700" fill={ui.ink2}>
            its AND term
          </text>
          {allRows(3).map((bits, i) => {
            const y = TY + RH * (i + 1);
            const v = out[i];
            const hl = focusRows.includes(i);
            const fx = TX + 3 * CW + 6;
            return (
              <g key={i}>
                <rect
                  x={TX - 6}
                  y={y + 1}
                  width={4 * CW + 130}
                  height={RH - 2}
                  rx="5"
                  fill={hl ? '#fff0dc' : i % 2 ? '#fffaf0' : '#fbf3e4'}
                  stroke={hl ? TERM_COLOURS[focus % TERM_COLOURS.length] : 'none'}
                  strokeWidth="2.2"
                />
                {bits.map((bit, k) => (
                  <text key={k} x={TX + k * CW + CW / 2} y={y + 20} textAnchor="middle" fontSize="15" fontWeight="700" fill={levelColor(bit)} className="fk-num">
                    {bit}
                  </text>
                ))}
                <g
                  className="lg-click"
                  role="switch"
                  aria-checked={v === 1}
                  tabIndex={0}
                  aria-label={`Output for A B C = ${bits.join('')}, now ${v}`}
                  onClick={() => flip(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      flip(i);
                    }
                  }}
                >
                  <rect x={fx + 2} y={y + 3} width={CW - 4} height={RH - 6} rx="6" fill={levelColor(v)} stroke={ui.ink} strokeWidth="1.3" />
                  <rect className="lg-click__hover" x={fx + 2} y={y + 3} width={CW - 4} height={RH - 6} rx="6" fill="#fff" opacity="0" />
                  <text x={fx + CW / 2} y={y + 20} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" className="fk-num" style={{ pointerEvents: 'none' }}>
                    {v}
                  </text>
                  <rect className="lg-click__focus" x={fx - 1} y={y} width={CW + 2} height={RH} rx="8" fill="none" stroke={ui.accent} strokeWidth="2.5" />
                </g>
                {v === 1 && (
                  <text x={TX + 4 * CW + 28} y={y + 20} fontSize="15" fontWeight="800" fill={ui.ink}>
                    {mintermText(i)}
                  </text>
                )}
              </g>
            );
          })}

          {/* the formula panel */}
          <text x={PX} y={PY} fontSize="14" fontWeight="800" fill={ui.ink}>
            Read straight off the table
          </text>
          <text x={PX} y={PY + 18} fontSize="12" fill={ui.ink2}>
            OR together one AND term per 1-row
          </text>
          {terms.length === 0 ? (
            <text x={PX} y={ySop} fontSize="17" fontWeight="800" fill={ui.ink}>
              f = 0 (no row is 1)
            </text>
          ) : (
            sopLines.map((line, li) => (
              <text key={li} x={li === 0 ? PX : PX + 22} y={ySop + li * 24} fontSize="17" fontWeight="800" fill={ui.ink}>
                {li === 0 ? 'f = ' : '+ '}
                {line.join(' + ')}
              </text>
            ))
          )}

          <text x={PX} y={yMin} fontSize="14" fontWeight="800" fill={ui.ink}>
            Same function, fewest gates
          </text>
          <text x={PX} y={yMin + 18} fontSize="12" fill={ui.ink2}>
            {minTerms.length ? 'Click a term to see which rows it covers' : 'A constant needs no gates'}
          </text>
          {min.constant !== null ? (
            <text x={PX} y={yMin + 50} fontSize="17" fontWeight="800" fill={ui.ink}>
              f = {min.constant}
            </text>
          ) : (
            <g>
              <text x={PX} y={yMin + 50} fontSize="17" fontWeight="800" fill={ui.ink}>
                f =
              </text>
              {chips.map(({ t, k, txt, w, x: x0, y: cy, first }) => {
                const col = TERM_COLOURS[k % TERM_COLOURS.length];
                const on = focus === k;
                const pick = () => setFocus(on ? null : k);
                return (
                  <g key={k}>
                    {k > 0 && (
                      <text x={first ? PX + 14 : x0 - 14} y={cy + 20} fontSize="17" fontWeight="800" fill={ui.ink2}>
                        +
                      </text>
                    )}
                    <g
                      className="lg-click"
                      role="button"
                      tabIndex={0}
                      aria-pressed={on}
                      aria-label={`Term ${txt}: covers rows ${rowsOf(t).join(', ')}`}
                      onClick={pick}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          pick();
                        }
                      }}
                    >
                      <rect x={x0} y={cy} width={w} height={28} rx="7" fill={on ? col : '#fffaf0'} fillOpacity={on ? 0.18 : 1} stroke={col} strokeWidth={on ? 2.6 : 1.8} />
                      <rect className="lg-click__hover" x={x0} y={cy} width={w} height={28} rx="7" fill={col} opacity="0" />
                      <text x={x0 + w / 2} y={cy + 20} textAnchor="middle" fontSize="17" fontWeight="800" fill={col}>
                        {txt}
                      </text>
                      <rect className="lg-click__focus" x={x0 - 3} y={cy - 3} width={w + 6} height={34} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
                    </g>
                  </g>
                );
              })}
            </g>
          )}
          {minTerms.length > 0 && (
            <text x={PX} y={yMin + 84 + chipLines} fontSize="12" fill={ui.ink2}>
              {terms.length} terms of 3 inputs became {minTerms.length} term{minTerms.length === 1 ? '' : 's'} with {minLits} input{minLits === 1 ? '' : 's'} in all.
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
