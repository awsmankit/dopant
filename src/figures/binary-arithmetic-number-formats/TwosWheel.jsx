import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { bitString, invert, negate, toSigned, weights } from './arithModel.js';
import { WheelRing } from './wheel.jsx';
import { COUNT, N, polar, signText, STEP, WHEEL } from './wheelGeom.js';

// Two's complement on a wheel of the sixteen 4-bit patterns. Click a wedge: the figure marks the
// pattern with every bit inverted, then one step on (+1), which lands on the negative of the number
// you picked. Negation mirrors the wheel left to right; 0 and -8 map to themselves.

const W = 560;
const H = 490;
const PICK = ui.accent;
const NEG = ui.blue;

function Tag({ p, text, color, dy = 0 }) {
  const [x, y] = polar(WHEEL.rOut + 18, p * STEP);
  const anchor = Math.abs(x - WHEEL.cx) < 20 ? 'middle' : x > WHEEL.cx ? 'start' : 'end';
  return (
    <text x={x} y={y + 4 + dy} textAnchor={anchor} fontSize="12.5" fontWeight="800" fill={color}>
      {text}
    </text>
  );
}

export default function TwosWheel() {
  const [p, setP] = useState(5);
  const groupRef = useRef(null);
  const inv = invert(p, N);
  const neg = negate(p, N);
  const v = toSigned(p, N);
  const nv = toSigned(neg, N);
  const terms = weights(N)
    .map((w, i) => ((p >> (N - 1 - i)) & 1 ? w : null))
    .filter((t) => t !== null);
  const sumText = terms.length === 0 ? '0' : terms.map((t, i) => (i === 0 ? signText(t).replace('+', '') : t < 0 ? ` − ${-t}` : ` + ${t}`)).join('');

  const pick = (q) => setP(((q % COUNT) + COUNT) % COUNT);
  const onKey = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) {
      e.preventDefault();
      pick(p + d);
      requestAnimationFrame(() => groupRef.current?.querySelector('[tabindex="0"]')?.focus());
    }
  };

  const tone = (q) => {
    if (q === p) return { fill: '#f6c9a6', stroke: PICK };
    if (q === neg) return { fill: '#c9d6f2', stroke: NEG };
    if (q === inv) return { stroke: ui.ink };
    return null;
  };

  // the +1 step from the inverted pattern to the negated one, just inside the ring
  const r1 = WHEEL.rIn - 10;
  const [ax, ay] = polar(r1, inv * STEP);
  const [bx, by] = polar(r1, inv * STEP + STEP);
  const special = p === 0 || p === 8;

  return (
    <FigureFrame
      title="Negative numbers on a wheel"
      kind="interactive"
      hint="Click any number on the wheel. The figure inverts its bits, adds 1, and lands on its negative."
      caption="Counting up past 0111 (+7) wraps to 1000 (−8): the top bit is worth −8. Inverting every bit and adding 1 mirrors the wheel left to right, so +5 becomes −5. Four bits hold −8 to +7."
      description={`Picked ${bitString(p, N)}, which is ${signText(v)}. Inverted: ${bitString(inv, N)}. Plus 1: ${bitString(neg, N)}, which is ${signText(nv)}.`}
      controls={
        <>
          <Button onClick={() => setP(5)}>+5</Button>
          <Button onClick={() => setP(1)}>+1</Button>
          <Button onClick={() => setP(8)}>−8, the odd one</Button>
          <Button onClick={() => setP(0)}>0</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 600, margin: '0 auto' }} aria-label="Wheel of the sixteen 4-bit patterns">
        <style>{`.tw-wedge { cursor: pointer; outline: none; } .tw-wedge:focus-visible path { stroke: ${ui.ink}; stroke-width: 4; }`}</style>
        <g ref={groupRef} role="radiogroup" aria-label="Pick a 4-bit pattern" onKeyDown={onKey}>
          <WheelRing
            tone={tone}
            wedgeProps={(q) => ({
              className: 'tw-wedge',
              role: 'radio',
              'aria-checked': q === p,
              'aria-label': `${bitString(q, N)}, ${signText(toSigned(q, N))}`,
              tabIndex: q === p ? 0 : -1,
              onClick: () => pick(q),
            })}
          />
        </g>
        {!special && (
          <g style={{ pointerEvents: 'none' }}>
            <path d={`M${ax},${ay} A${r1},${r1} 0 0 1 ${bx},${by}`} fill="none" stroke={NEG} strokeWidth="3" markerEnd="url(#tw-arrow)" />
            <defs>
              <marker id="tw-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 Z" fill={NEG} />
              </marker>
            </defs>
          </g>
        )}
        <Tag p={p} text={special ? 'picked = negative' : 'picked'} color={PICK} />
        {!special && <Tag p={inv} text="inverted" color={ui.ink} dy={inv === 7 ? -8 : inv === 8 ? 10 : 0} />}
        {!special && <Tag p={neg} text="+1 = negative" color={NEG} dy={neg === 8 ? 12 : neg === 9 ? 4 : 0} />}

        {/* centre read-out */}
        <text x={WHEEL.cx} y={WHEEL.cy - 40} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink2}>top bit worth −8</text>
        <text x={WHEEL.cx} y={WHEEL.cy - 12} textAnchor="middle" fontSize="22" fontWeight="800" fill={PICK} style={{ fontFamily: 'var(--mono)' }}>
          {bitString(p, N)} = {signText(v)}
        </text>
        <text x={WHEEL.cx} y={WHEEL.cy + 10} textAnchor="middle" fontSize="13" fill={ui.ink2}>
          {sumText}
        </text>
        <text x={WHEEL.cx} y={WHEEL.cy + 40} textAnchor="middle" fontSize="18" fontWeight="800" fill={NEG} style={{ fontFamily: 'var(--mono)' }}>
          → {bitString(neg, N)} = {signText(nv)}
        </text>
      </svg>
      <div className={`fk-panel${special ? ' fk-panel--bad' : ''}`} style={special ? undefined : { '--c': NEG }}>
        <p className="fk-num" style={{ fontFamily: 'var(--mono)' }}>
          {bitString(p, N)} → invert → {bitString(inv, N)} → add 1 → {bitString(neg, N)}
        </p>
        <p>
          {p === 8
            ? 'Negating −8 gives −8 again: +8 does not fit in 4 bits, because the range is −8 to +7.'
            : p === 0
              ? 'Negating 0 gives 0: 1111 + 1 = 10000, and the fifth bit falls off.'
              : `${signText(v)} becomes ${signText(nv)}. Read as unsigned, the same bits ${bitString(neg, N)} would be ${neg}.`}
        </p>
      </div>
    </FigureFrame>
  );
}
