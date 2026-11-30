import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { MULT_FORMATS, partialProducts, relativeSize } from './arithModel.js';

// The partial-product array of an n-bit by n-bit multiplier: one dot (one AND gate) for every pair of
// input bits. Drag the corner to change the width; dashed squares mark the widths a BF16 or INT8, an
// FP16 and an FP32 multiplier work on. The area of the square is the point: it grows with n².

const MAX = 24;
const P = 12.5; // dot pitch
const X0 = 46;
const Y0 = 52;
const RIGHT = X0 + MAX * P; // right edge of the full grid
const W = RIGHT + 165;
const H = Y0 + MAX * P + 34;

const GHOSTS = [
  { n: 8, label: 'BF16, INT8: 8 × 8' },
  { n: 11, label: 'FP16: 11 × 11' },
  { n: 24, label: 'FP32: 24 × 24' },
];

export default function MultiplierGrid() {
  const svgRef = useRef(null);
  const [n, setN] = useState(8);
  const clamp = (v) => Math.max(2, Math.min(MAX, v));
  const cells = partialProducts(n);
  const match = MULT_FORMATS.filter((f) => f.width === n).map((f) => f.label).join(' or ');

  const dots = [];
  for (let r = 0; r < MAX; r++) {
    for (let c = 0; c < MAX; c++) {
      const on = r < n && c < n;
      dots.push(
        <circle key={`${r}-${c}`} cx={X0 + c * P + P / 2} cy={Y0 + r * P + P / 2} r={on ? 4 : 1.6} fill={on ? ui.accent : ui.ink2} opacity={on ? 0.9 : 0.25} />,
      );
    }
  }

  return (
    <FigureFrame
      title="A multiplier is a square of AND gates"
      kind="interactive"
      hint="Drag the corner of the orange square to change how many bits are multiplied. Click a format name to jump to its width."
      caption="Each dot is one AND gate making a partial-product bit (bit i of x AND bit j of y); every row is x shifted one more place, and adders sum the rows. Doubling the width makes four times the dots, so FP32's 24-bit multiplier has 9 times the dots of BF16's 8-bit one."
      illustrative="only the partial-product AND gates are counted; the adders that sum them grow in the same way, and a floating-point multiplier also needs an exponent adder, a normalising shift and rounding."
      description={`${n}-bit by ${n}-bit multiplier: ${cells} partial-product bits, ${relativeSize(n, 8).toFixed(2)} times an 8-bit multiplier.${match ? ` This is the width for ${match}.` : ''}`}
      controls={
        <>
          <Readout label="Width" value={`${n} bits${match ? ` (${match})` : ''}`} />
          <Readout label="Partial-product bits" value={`${n} × ${n} = ${cells}`} />
          <Readout label="Compared with 8 × 8" value={`${relativeSize(n, 8).toFixed(2)}×`} tone={n > 8 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 560, margin: '0 auto' }} role="group" aria-label="Partial-product array of a multiplier">
        <style>{'.mg-ghost { cursor: pointer; outline: none; } .mg-ghost:focus-visible rect { stroke-width: 3.5; }'}</style>
        <text x={X0} y={Y0 - 28} fontSize="15" fontWeight="800" fill={ui.ink}>bits of x →</text>
        <text x={X0 - 14} y={Y0 + 4} fontSize="15" fontWeight="800" fill={ui.ink} transform={`rotate(90 ${X0 - 14} ${Y0 + 4})`}>bits of y →</text>
        <text x={X0} y={Y0 - 8} fontSize="13" fill={ui.ink2}>each row: x shifted, kept if that bit of y is 1</text>
        <rect x={X0} y={Y0} width={n * P} height={n * P} fill={ui.accent} opacity="0.1" />
        {dots}
        {GHOSTS.map((g) => (
          <g
            key={g.n}
            className="mg-ghost"
            role="button"
            tabIndex={0}
            aria-label={`Set width to ${g.n} bits (${g.label})`}
            onClick={() => setN(g.n)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setN(g.n);
              }
            }}
          >
            <rect x={X0} y={Y0} width={g.n * P} height={g.n * P} fill="none" stroke={n === g.n ? ui.accent : ui.ink} strokeWidth="1.6" strokeDasharray="5 4" />
            {g.n < MAX && <line x1={X0 + g.n * P} y1={Y0 + g.n * P} x2={RIGHT + 8} y2={Y0 + g.n * P} stroke={ui.ink2} strokeWidth="1" strokeDasharray="2 3" />}
            <text
              x={RIGHT + 10}
              y={Y0 + g.n * P + 4.5}
              textAnchor="start"
              fontSize="15"
              fontWeight="800"
              fill={n === g.n ? ui.accent : ui.ink}
              style={{ paintOrder: 'stroke', stroke: '#fbeed6', strokeWidth: 4 }}
            >
              {g.label}
            </text>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={X0 + n * P}
          y={Y0 + n * P}
          label="Multiplier width in bits"
          valueText={`${n} bits, ${cells} partial-product bits`}
          onDrag={({ x, y }) => setN(clamp(Math.round((x - X0 + (y - Y0)) / 2 / P)))}
          onStep={(d, big) => setN((v) => clamp(v + d * (big ? 4 : 1)))}
        />
      </svg>
    </FigureFrame>
  );
}
