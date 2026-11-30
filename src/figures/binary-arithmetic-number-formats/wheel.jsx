import { ui } from '../kit/theme.js';
import { bitString, toSigned } from './arithModel.js';
import { COUNT, N, polar, signText, STEP, WHEEL } from './wheelGeom.js';

// The 4-bit two's-complement wheel shared by twos-complement-wheel and overflow-wheel: sixteen wedges,
// 0000 at the top, counting clockwise. Each wedge shows its bit pattern and its signed value. The
// right half (top bit 0) is zero and the positives; the left half (top bit 1) the negatives. The seam
// at the bottom, between 0111 (+7) and 1000 (-8), is where signed numbers wrap.

function wedgePath(p) {
  const { rIn, rOut } = WHEEL;
  const t0 = p * STEP - STEP / 2;
  const t1 = p * STEP + STEP / 2;
  const [ox0, oy0] = polar(rOut, t0);
  const [ox1, oy1] = polar(rOut, t1);
  const [ix1, iy1] = polar(rIn, t1);
  const [ix0, iy0] = polar(rIn, t0);
  return `M${ox0},${oy0} A${rOut},${rOut} 0 0 1 ${ox1},${oy1} L${ix1},${iy1} A${rIn},${rIn} 0 0 0 ${ix0},${iy0} Z`;
}

/**
 * Props: tone(p) -> optional { fill, stroke, text } to emphasise wedges; showUnsigned draws the
 * unsigned reading outside the ring; seamTone colours the signed seam; wedgeProps(p) adds event
 * handlers and aria attributes to each wedge.
 */
export function WheelRing({ tone = () => null, showUnsigned = false, seamTone = ui.ink2, seamLabel = '+7 | −8', wedgeProps }) {
  const { rIn, rOut } = WHEEL;
  const seam = 7.5 * STEP;
  const [sx0, sy0] = polar(rIn - 6, seam);
  const [sx1, sy1] = polar(rOut + 10, seam);
  const [lx, ly] = polar(rOut + 22, seam);
  return (
    <g>
      {Array.from({ length: COUNT }, (_, p) => {
        const v = toSigned(p, N);
        const t = tone(p) ?? {};
        const neg = p >= COUNT / 2;
        const [bx, by] = polar(rOut - 24, p * STEP);
        const [vx, vy] = polar(rIn + 18, p * STEP);
        const [ux, uy] = polar(rOut + 14, p * STEP);
        const extra = wedgeProps ? wedgeProps(p) : {};
        return (
          <g key={p} {...extra}>
            <path
              d={wedgePath(p)}
              fill={t.fill ?? (neg ? '#efe0f0' : '#e3efe2')}
              stroke={t.stroke ?? '#fffaf0'}
              strokeWidth={t.stroke ? 3 : 2}
              style={{ transition: 'fill 160ms ease' }}
            />
            <text x={bx} y={by + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={t.text ?? ui.ink} style={{ fontFamily: 'var(--mono)', pointerEvents: 'none' }}>
              {bitString(p, N)}
            </text>
            <text x={vx} y={vy + 6} textAnchor="middle" fontSize="19" fontWeight="800" fill={t.text ?? (neg ? '#8e1f6b' : ui.ok)} style={{ pointerEvents: 'none' }}>
              {signText(v)}
            </text>
            {showUnsigned && (
              <text x={ux} y={uy + 4} textAnchor="middle" fontSize="11" fill={ui.ink2} style={{ pointerEvents: 'none' }}>
                {p}
              </text>
            )}
          </g>
        );
      })}
      <line x1={sx0} y1={sy0} x2={sx1} y2={sy1} stroke={seamTone} strokeWidth="3" strokeDasharray="5 3" style={{ pointerEvents: 'none' }} />
      <text x={lx} y={ly + 12} textAnchor="middle" fontSize="12" fontWeight="800" fill={seamTone} style={{ pointerEvents: 'none' }}>
        {seamLabel}
      </text>
    </g>
  );
}
