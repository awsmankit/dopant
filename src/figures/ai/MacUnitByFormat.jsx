import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SIGNIFICANDS, multiplierCost } from './formatsModel.js';
import { useNarrow } from './useNarrow.js';

// Three multiply-accumulate units with multiplier areas drawn proportional to significand width squared
// (first-order rule from the chapter). Below, the learner drags the significand width and watches the
// multiplier square shrink while the accumulator stays the same.

const K = 1.3; // drawing scale: a w-bit multiplier is a square of side w * 6.4 * K
const UNITS = [
  { id: 'fp16', title: 'FP16 inputs', w: 11, acc: 'FP32 accumulator', extras: ['exponent adder', 'alignment shifter'] },
  { id: 'int8', title: 'INT8 inputs', w: 8, acc: '32-bit integer accumulator', extras: [] },
  { id: 'mxfp4', title: 'MXFP4 elements', w: 2, acc: 'wide integer-style accumulator', extras: ['E8M0 scale add, once per 32'] },
];

export default function MacUnitByFormat() {
  const [w, setW] = useState(8);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 760;
  const panelW = narrow ? W - 20 : (W - 40) / 3;
  const side = (bits) => bits * 6.4 * K; // side of the multiplier square; area proportional to bits^2
  const panelH = 210;
  const rulerY = narrow ? 3 * (panelH + 10) + 60 : panelH + 70;
  const H = rulerY + 190;
  const rx = (bits) => 30 + (Math.log(bits / 2) / Math.log(12)) * (W - 80);
  const nearest = SIGNIFICANDS.reduce((a, s) => (Math.abs(s.w - w) < Math.abs(a.w - w) ? s : a));

  return (
    <FigureFrame
      title="What a narrower format does to a MAC unit"
      kind="interactive"
      hint="Drag the orange handle along the significand-width ruler and watch the multiplier square shrink while the accumulator does not."
      caption="The multiplier's area grows roughly with the square of the significand width: 121 for FP16, 64 for INT8, 4 for FP4. The accumulator stays wide in every case, so it sets a floor on the cost, and block scaling adds only one small exponent add per 32 elements."
      illustrative="areas follow the first-order w² rule from the chapter; real multipliers also include Booth encoding, rounding and exponent logic."
      description={`Three MAC units drawn to relative scale. FP16: an 11 × 11 significand multiplier (121), exponent adder, alignment shifter and FP32 accumulator. INT8: 8 × 8 multiplier (64) and a 32-bit integer accumulator, no shifter. MXFP4: 2 × 2 multiplier (4), a wide accumulator, and one E8M0 scale applied per block of 32. Ruler at ${w} bits: multiplier cost ${multiplierCost(w)}, ${(576 / multiplierCost(w)).toPrecision(3)} times smaller than FP32's 576.`}
      controls={
        <>
          <Readout label="Significand width" value={`${w} bits (${nearest.w === w ? nearest.label : 'between formats'})`} />
          <Readout label="Multiplier cost w²" value={multiplierCost(w)} />
          <Readout label="Smaller than FP32 (576)" value={`${Number((576 / multiplierCost(w)).toPrecision(3))}×`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 820, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="MAC units drawn to scale and a significand-width ruler">
        {UNITS.map((u, i) => {
          const x0 = narrow ? 10 : 10 + i * (panelW + 10);
          const y0 = narrow ? 10 + i * (panelH + 10) : 10;
          const s = side(u.w);
          return (
            <g key={u.id}>
              <rect x={x0} y={y0} width={panelW} height={panelH} rx="10" fill="#fffaf0" stroke={ui.ink2} />
              <text x={x0 + 10} y={y0 + 20} fontSize="13" fontWeight="800" fill={ui.ink}>
                {u.title}
              </text>
              <rect x={x0 + 12} y={y0 + 32} width={s} height={s} fill={ui.accent} opacity="0.85" />
              <text x={x0 + 18 + s} y={y0 + 46} fontSize="11.5" fontWeight="800" fill={ui.accent}>
                {u.w} × {u.w} multiplier
              </text>
              <text x={x0 + 18 + s} y={y0 + 62} fontSize="11" fill={ui.ink2}>
                area ∝ {multiplierCost(u.w)}
              </text>
              {u.extras.map((e, k) => (
                <g key={e}>
                  <rect x={x0 + 18 + s} y={y0 + 72 + k * 26} width={panelW - s - 30} height="20" rx="4" fill="#dbe6fb" stroke={ui.blue} />
                  <text x={x0 + 24 + s} y={y0 + 86 + k * 26} fontSize="10" fill={ui.blue}>
                    {e}
                  </text>
                </g>
              ))}
              <rect x={x0 + 12} y={y0 + panelH - 44} width={panelW - 24} height="30" rx="5" fill="#8e1f6b" opacity="0.85" />
              <text x={x0 + panelW / 2} y={y0 + panelH - 24} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                {u.acc}
              </text>
            </g>
          );
        })}
        {/* ruler */}
        <text x={30} y={rulerY - 26} fontSize="13" fontWeight="800" fill={ui.ink}>
          Significand width, including the hidden 1
        </text>
        <text x={rx(24)} y={rulerY - 10} textAnchor="end" fontSize="10" fill={ui.ink2}>log scale</text>
        <line x1={rx(2)} x2={rx(24)} y1={rulerY} y2={rulerY} stroke={ui.ink} strokeWidth="2" />
        {SIGNIFICANDS.map((s, i) => (
          <g key={s.id}>
            <line x1={rx(s.w)} x2={rx(s.w)} y1={rulerY - 6} y2={rulerY + 6} stroke={ui.ink} />
            <text x={rx(s.w)} y={rulerY + (i % 2 ? 34 : 20)} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
              {s.label} ({s.w})
            </text>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={rx(w)}
          y={rulerY}
          axis="x"
          label="Significand width in bits"
          valueText={`${w} bits, multiplier cost ${multiplierCost(w)}`}
          onDrag={(p) => setW(Math.max(2, Math.min(24, Math.round(2 * 12 ** ((p.x - 30) / (W - 80))))))}
          onStep={(dir) => setW(Math.max(2, Math.min(24, w + dir)))}
        />
        <rect x={30} y={rulerY + 56} width={side(w) * 0.55} height={side(w) * 0.55} fill={ui.accent} opacity="0.85" />
        <rect x={30} y={rulerY + 56} width={side(24) * 0.55} height={side(24) * 0.55} fill="none" stroke={ui.ink2} strokeDasharray="4 3" />
        <text x={40 + side(24) * 0.55} y={rulerY + 70} fontSize="11.5" fill={ui.ink2}>
          dashed: FP32 24 × 24 multiplier (576)
        </text>
        <text x={40 + side(24) * 0.55} y={rulerY + 88} fontSize="12" fontWeight="800" fill={ui.accent}>
          orange: {w} × {w} = {multiplierCost(w)}
        </text>
      </svg>
    </FigureFrame>
  );
}
