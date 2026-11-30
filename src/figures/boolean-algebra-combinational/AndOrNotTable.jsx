import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, KitStyle, ValueTag, Wire, Junction } from '../logic/circuitKit.jsx';
import { gatePins, levelColor } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { AND, OR, NOT, allRows } from './boolModel.js';

// Aha: a gate's output is fixed by the inputs it sees right now. Two clickable inputs feed AND, OR and
// NOT; the truth table beside them lights the row you are on, so every input pattern has exactly one
// answer, whatever you clicked before.

const COLS = [
  { key: 'a', head: 'A' },
  { key: 'b', head: 'B' },
  { key: 'and', head: 'AB' },
  { key: 'or', head: 'A + B' },
  { key: 'not', head: 'A′' },
];

export default function AndOrNotTable() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;

  const out = { a, b, and: AND(a, b), or: OR(a, b), not: NOT(a) };
  const rows = allRows(2).map(([x, y]) => ({ a: x, b: y, and: AND(x, y), or: OR(x, y), not: NOT(x) }));

  // circuit geometry (same in both layouts)
  const g1 = gatePins('AND', 170, 34, 46, 36);
  const g2 = gatePins('OR', 170, 114, 46, 36);
  const g3 = gatePins('NOT', 172, 194, 34, 28);
  const yA = g1.ins[0][1];
  const yB = g2.ins[1][1];
  const TX = narrow ? 30 : 380; // table origin
  const TY = narrow ? 262 : 34;
  const CW = narrow ? 64 : 50;
  const RH = 34;
  const W = narrow ? 380 : 660;
  const H = narrow ? TY + RH * 5 + 24 : 260;

  const outs = [
    { pin: g1.out, v: out.and, label: 'A AND B' },
    { pin: g2.out, v: out.or, label: 'A OR B' },
    { pin: g3.out, v: out.not, label: 'NOT A' },
  ];

  const pick = (r) => {
    setA(r.a);
    setB(r.b);
  };

  return (
    <FigureFrame
      title="AND, OR and NOT"
      kind="interactive"
      hint="Click the A and B boxes, or click a row of the table, and watch which row lights up."
      caption="AND gives 1 only when both inputs are 1; OR gives 1 when either is; NOT flips its input. The outputs depend only on the inputs right now, so each input pattern has exactly one row: that is what combinational means."
      description={`Inputs A = ${a} and B = ${b}. A AND B = ${out.and}, A OR B = ${out.or}, NOT A = ${out.not}. The truth table lists all four input patterns: AND is 1 only for 11, OR is 0 only for 00, NOT A is the opposite of A.`}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two inputs driving AND, OR and NOT gates, with their truth table">
          <KitStyle />
          {/* wires: A to AND, OR, NOT; B to AND, OR */}
          <Wire points={[[54, yA], g1.ins[0]]} value={a} />
          <Wire points={[[110, yA], [110, g3.ins[0][1]], g3.ins[0]]} value={a} />
          <Wire points={[[110, g2.ins[0][1]], g2.ins[0]]} value={a} />
          <Junction x={110} y={yA} value={a} />
          <Junction x={110} y={g2.ins[0][1]} value={a} />
          <Wire points={[[54, yB], g2.ins[1]]} value={b} />
          <Wire points={[[136, yB], [136, g1.ins[1][1]], g1.ins[1]]} value={b} />
          <Junction x={136} y={yB} value={b} />
          <Gate type="AND" x={170} y={34} w={46} h={36} label="AND" />
          <Gate type="OR" x={170} y={114} w={46} h={36} label="OR" />
          <Gate type="NOT" x={172} y={194} w={34} h={28} />
          {outs.map((o) => (
            <g key={o.label}>
              <Wire points={[o.pin, [262, o.pin[1]]]} value={o.v} />
              <ValueTag x={262} y={o.pin[1]} value={o.v} size={20} anchor="start" />
              <text x={290} y={o.pin[1] + 5} fontSize="13" fontWeight="700" fill={ui.ink}>
                {o.label}
              </text>
            </g>
          ))}
          <InputSwitch x={36} y={yA} value={a} onToggle={() => setA(1 - a)} label="A" name="Input A" />
          <InputSwitch x={36} y={yB} value={b} onToggle={() => setB(1 - b)} label="B" name="Input B" />

          {/* truth table */}
          <text x={TX} y={TY - 12} fontSize="13" fontWeight="800" fill={ui.ink}>
            Truth table: one row per input pattern
          </text>
          {COLS.map((c, k) => (
            <text key={c.key} x={TX + k * CW + CW / 2} y={TY + RH / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill={k < 2 ? ui.ink2 : ui.ink}>
              {c.head}
            </text>
          ))}
          <line x1={TX + 2 * CW} y1={TY + 4} x2={TX + 2 * CW} y2={TY + RH * 5} stroke={ui.ink2} strokeWidth="1.2" />
          {rows.map((r, i) => {
            const y = TY + RH * (i + 1);
            const on = r.a === a && r.b === b;
            return (
              <g
                key={i}
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`Row A = ${r.a}, B = ${r.b}: AND ${r.and}, OR ${r.or}, NOT A ${r.not}. Click to set the inputs.`}
                onClick={() => pick(r)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick(r);
                  }
                }}
              >
                <rect x={TX} y={y} width={CW * 5} height={RH} rx="6" fill={on ? '#ffe6c7' : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2.2 : 1} />
                <rect className="lg-click__hover" x={TX} y={y} width={CW * 5} height={RH} rx="6" fill={ui.accent} opacity="0" />
                {COLS.map((c, k) => (
                  <text key={c.key} x={TX + k * CW + CW / 2} y={y + RH / 2 + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={levelColor(r[c.key])} className="fk-num">
                    {r[c.key]}
                  </text>
                ))}
                <rect className="lg-click__focus" x={TX - 3} y={y - 3} width={CW * 5 + 6} height={RH + 6} rx="8" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
