import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { add, bitString, patternAtAngle, stepBetween, toPattern, toSigned } from './arithModel.js';
import { WheelRing } from './wheel.jsx';
import { angleOf, N, polar, signText, STEP, WHEEL } from './wheelGeom.js';

// Adding on the 4-bit wheel. The orange handle outside the ring is a; the arrow inside walks b steps
// (clockwise for positive b, anticlockwise for negative) and its tip is the 4-bit result. Drag either.
// When the arrow crosses the seam between +7 and -8, the true sum does not fit: signed overflow.

const W = 560;
const H = 490;
const R_A = WHEEL.rOut + 20;
const R_ARC = WHEEL.rIn - 16;

function arcPath(a, b) {
  if (b === 0) return null;
  const t0 = toPattern(a, N) * STEP;
  const t1 = t0 + b * STEP;
  const [x0, y0] = polar(R_ARC, t0);
  const [x1, y1] = polar(R_ARC, t1);
  const large = Math.abs(b) * STEP > Math.PI + 1e-9 ? 1 : 0;
  return `M${x0},${y0} A${R_ARC},${R_ARC} 0 ${large} ${b > 0 ? 1 : 0} ${x1},${y1}`;
}

export default function OverflowWheel() {
  const svgRef = useRef(null);
  const [s, setS] = useState({ a: 3, b: 6 });
  const pa = toPattern(s.a, N);
  const pb = toPattern(s.b, N);
  const r = add(pa, pb, N);
  const over = r.V === 1;
  const res = toSigned(r.result, N);
  const tone = over ? ui.bad : ui.ok;
  const clampB = (b) => Math.max(-8, Math.min(7, b));

  const [ax, ay] = polar(R_A, pa * STEP);
  const [tx, ty] = polar(R_ARC, r.result * STEP);
  const [ex, ey] = polar(WHEEL.rOut, pa * STEP);
  const paren = (v) => (v < 0 ? `(${signText(v)})` : signText(v));

  const ringTone = (q) => {
    if (q === pa && q === r.result) return { fill: '#f6c9a6', stroke: ui.accent };
    if (q === pa) return { fill: '#f6c9a6', stroke: ui.accent };
    if (q === r.result) return { fill: over ? '#f3c4c4' : '#bfe0c8', stroke: tone };
    return null;
  };

  const verdict = over
    ? `Overflow: ${s.a >= 0 ? 'both numbers are positive' : 'both numbers are negative'} but the result is ${res >= 0 ? 'positive' : 'negative'}. The true sum, ${signText(r.trueSum)}, is outside −8 to +7.`
    : s.a >= 0 !== s.b >= 0
      ? 'No overflow: numbers of opposite sign can never overflow.'
      : 'No overflow: the result has the same sign as the two numbers.';

  return (
    <FigureFrame
      title="Overflow: the sum falls off the wheel"
      kind="interactive"
      hint="Drag the orange handle (a) around the outside and the arrow's tip (a + b) around the inside. Make the arrow cross the dashed seam at the bottom."
      caption="The adder only moves around the wheel. When an arrow crosses the seam between +7 and −8, two numbers of the same sign give a result of the other sign: the true answer did not fit in 4 bits."
      description={`${signText(s.a)} + ${paren(s.b)}: ${bitString(pa, N)} + ${bitString(pb, N)} = ${bitString(r.result, N)}, read as ${signText(res)}. ${verdict}`}
      controls={
        <>
          <Button onClick={() => setS({ a: 7, b: 1 })}>7 + 1</Button>
          <Button onClick={() => setS({ a: 3, b: 6 })}>3 + 6</Button>
          <Button onClick={() => setS({ a: 5, b: -3 })}>5 + (−3)</Button>
          <Button onClick={() => setS({ a: -8, b: -1 })}>−8 + (−1)</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 600, margin: '0 auto' }} role="group" aria-label="Adding on the 4-bit wheel">
        <WheelRing tone={ringTone} seamTone={over ? ui.bad : ui.ink2} seamLabel={over ? 'crossed: overflow' : '+7 | −8 seam'} />
        <circle cx={WHEEL.cx} cy={WHEEL.cy} r={R_ARC} fill="none" stroke={ui.grid} strokeWidth="1.5" />
        <defs>
          <marker id="ow-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={tone} />
          </marker>
        </defs>
        {s.b !== 0 && <path d={arcPath(s.a, s.b)} fill="none" stroke={tone} strokeWidth="5" strokeLinecap="round" markerEnd={Math.abs(s.b) > 1 ? 'url(#ow-arrow)' : undefined} />}
        <line x1={ax} y1={ay} x2={ex} y2={ey} stroke={ui.accent} strokeWidth="2.5" />

        <text x={WHEEL.cx} y={WHEEL.cy - 26} textAnchor="middle" fontSize="20" fontWeight="800" fill={ui.ink}>
          {signText(s.a)} + {paren(s.b)}
        </text>
        <text x={WHEEL.cx} y={WHEEL.cy + 2} textAnchor="middle" fontSize="16" fontWeight="800" fill={tone} style={{ fontFamily: 'var(--mono)' }}>
          = {bitString(r.result, N)} → {signText(res)}
        </text>
        <text x={WHEEL.cx} y={WHEEL.cy + 26} textAnchor="middle" fontSize="13.5" fontWeight="800" fill={tone}>
          {over ? `overflow (true sum ${signText(r.trueSum)})` : 'fits: correct'}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={ax}
          y={ay}
          label="First number a"
          valueText={`${signText(s.a)}, ${bitString(pa, N)}`}
          onDrag={({ x, y }) => setS((o) => ({ ...o, a: toSigned(patternAtAngle(angleOf(x, y), N), N) }))}
          onStep={(d) => setS((o) => ({ ...o, a: toSigned(toPattern(o.a + d, N), N) }))}
        >
          <circle r="15" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <circle r="11" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          <text y="4.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>a</text>
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={tx}
          y={ty}
          label="Tip of the arrow, a + b"
          valueText={`b is ${signText(s.b)}, result ${bitString(r.result, N)}`}
          onDrag={({ x, y }) => setS((o) => ({ ...o, b: stepBetween(toPattern(o.a, N), patternAtAngle(angleOf(x, y), N), N) }))}
          onStep={(d) => setS((o) => ({ ...o, b: clampB(o.b + d) }))}
        >
          <circle r="13" fill={tone} opacity="0.22" className="fk-drag__halo" />
          <circle r="8" fill={tone} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
      <div className={`fk-panel${over ? ' fk-panel--bad' : ' fk-panel--ok'}`}>
        <pre className="fk-num" style={{ margin: '0 0 4px', fontFamily: 'var(--mono)', fontSize: '1rem', lineHeight: 1.35 }}>
          {`   ${bitString(pa, N)}   ${signText(s.a)}\n + ${bitString(pb, N)}   ${signText(s.b)}\n = ${bitString(r.result, N)}   ${signText(res)}${r.C ? `   (a 5th carry bit falls off)` : ''}`}
        </pre>
        <p>{verdict}</p>
      </div>
    </FigureFrame>
  );
}
