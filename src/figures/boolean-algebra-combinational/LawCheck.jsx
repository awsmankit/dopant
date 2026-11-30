import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { levelColor } from '../logic/circuitGeom.js';
import { LAWS, checkLaw, substitute } from './boolModel.js';

// Aha: a Boolean law is just a claim that two expressions agree on every row of the truth table, so you
// can check one by listing the rows. The tempting "(AB)′ = A′B′" fails on two rows.

const W = 420;
const X0 = 20;
const RH = 28;
const IN_W = 36;
const SIDE_W = 116;
const OK_W = 56;

export default function LawCheck() {
  const [lawId, setLawId] = useState('demorgan-and');
  const [sel, setSel] = useState(null);
  const law = LAWS.find((l) => l.id === lawId);
  const rows = checkLaw(law);
  const bad = rows.filter((r) => !r.same).length;
  const vars = ['A', 'B', 'C'].slice(0, law.n);
  const xLeft = X0 + law.n * IN_W;
  const xRight = xLeft + SIDE_W;
  const xOk = xRight + SIDE_W;
  const TY = 64;
  const H = TY + RH * (rows.length + 1) + 86;
  const row = sel !== null && sel < rows.length ? rows[sel] : null;

  const choose = (id) => {
    setLawId(id);
    setSel(null);
  };

  return (
    <FigureFrame
      title="Check a law on every row"
      kind="interactive"
      hint="Pick a law, then click any row to see both sides worked out. Try the last one."
      caption="A law is two expressions that give the same output on every row. De Morgan's laws and the distributive laws pass every row; (AB)′ = A′B′ fails on two, so it is not a law."
      description={`${law.leftText} = ${law.rightText}: ${bad === 0 ? `both sides agree on all ${rows.length} rows, so it is a law` : `the sides disagree on ${bad} of ${rows.length} rows, so it is not a law`}. Rows: ${rows
        .map((r) => `${r.bits.join('')} gives ${r.left} and ${r.right}`)
        .join('; ')}.`}
    >
      <div>
        <div role="radiogroup" aria-label="Law to check" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '4px 8px 8px' }}>
          {LAWS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={l.id === lawId}
              className={`fk-btn${l.id === lawId ? ' fk-btn--primary' : ''}`}
              onClick={() => choose(l.id)}
              style={{ fontVariantNumeric: 'normal' }}
            >
              {l.leftText} = {l.rightText}
            </button>
          ))}
        </div>
        <svg className="fk-svg" style={{ maxWidth: 540, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Truth table checking ${law.leftText} = ${law.rightText}`}>
          <KitStyle />
          <text x={W / 2} y={24} textAnchor="middle" fontSize="20" fontWeight="800" fill={ui.ink}>
            {law.leftText} <tspan fill={bad ? ui.bad : ui.ok}>{bad ? '≠' : '='}</tspan> {law.rightText}
          </text>
          <text x={W / 2} y={46} textAnchor="middle" fontSize="14" fill={ui.ink2}>
            {law.name}
          </text>

          {vars.map((v, k) => (
            <text key={v} x={X0 + k * IN_W + IN_W / 2} y={TY + 19} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink2}>
              {v}
            </text>
          ))}
          <text x={xLeft + SIDE_W / 2} y={TY + 19} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
            {law.leftText}
          </text>
          <text x={xRight + SIDE_W / 2} y={TY + 19} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
            {law.rightText}
          </text>
          <text x={xOk + OK_W / 2} y={TY + 19} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink2}>
            same?
          </text>

          {rows.map((r, i) => {
            const y = TY + RH * (i + 1);
            const on = sel === i;
            const pick = () => setSel(on ? null : i);
            return (
              <g
                key={`${lawId}-${i}`}
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`Row ${r.bits.join('')}: left ${r.left}, right ${r.right}, ${r.same ? 'same' : 'different'}`}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick();
                  }
                }}
              >
                <rect
                  x={X0}
                  y={y + 1}
                  width={xOk + OK_W - X0}
                  height={RH - 2}
                  rx="5"
                  fill={r.same ? (on ? '#ffe6c7' : '#fffaf0') : '#fbe1dc'}
                  stroke={on ? ui.accent : r.same ? ui.grid : ui.bad}
                  strokeWidth={on ? 2.2 : 1}
                />
                <rect className="lg-click__hover" x={X0} y={y + 1} width={xOk + OK_W - X0} height={RH - 2} rx="5" fill={ui.accent} opacity="0" />
                {r.bits.map((bit, k) => (
                  <text key={k} x={X0 + k * IN_W + IN_W / 2} y={y + 19} textAnchor="middle" fontSize="15" fontWeight="700" fill={levelColor(bit)} className="fk-num">
                    {bit}
                  </text>
                ))}
                <text x={xLeft + SIDE_W / 2} y={y + 19} textAnchor="middle" fontSize="16" fontWeight="800" fill={levelColor(r.left)} className="fk-num">
                  {r.left}
                </text>
                <text x={xRight + SIDE_W / 2} y={y + 19} textAnchor="middle" fontSize="16" fontWeight="800" fill={levelColor(r.right)} className="fk-num">
                  {r.right}
                </text>
                <text x={xOk + OK_W / 2} y={y + 19} textAnchor="middle" fontSize="15" fontWeight="800" fill={r.same ? ui.ok : ui.bad}>
                  {r.same ? '✓' : '✗'}
                </text>
                <rect className="lg-click__focus" x={X0 - 3} y={y - 2} width={xOk + OK_W - X0 + 6} height={RH + 4} rx="7" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              </g>
            );
          })}
          <line x1={xLeft} y1={TY + 4} x2={xLeft} y2={TY + RH * (rows.length + 1)} stroke={ui.ink2} strokeWidth="1.2" />

          {/* verdict and the working for the chosen row */}
          {(() => {
            const yv = TY + RH * (rows.length + 1) + 26;
            return (
              <g>
                <text x={W / 2} y={yv} textAnchor="middle" fontSize="15.5" fontWeight="800" fill={bad ? ui.bad : ui.ok}>
                  {bad ? `Different on ${bad} of ${rows.length} rows: not a law` : `Same on all ${rows.length} rows: a law`}
                </text>
                <text x={W / 2} y={yv + 26} textAnchor="middle" fontSize="15" fill={ui.ink2} className="fk-num">
                  {row ? `Row ${vars.map((v, k) => `${v} = ${row.bits[k]}`).join(', ')}` : 'Click a row to see both sides worked out.'}
                </text>
                {row && (
                  <text x={W / 2} y={yv + 50} textAnchor="middle" fontSize="15.5" fontWeight="700" fill={ui.ink} className="fk-num">
                    {`${substitute(law.leftText, row.bits)} = ${row.left}   and   ${substitute(law.rightText, row.bits)} = ${row.right}`}
                  </text>
                )}
              </g>
            );
          })()}
        </svg>
      </div>
    </FigureFrame>
  );
}
