import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle, svgPoint } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { useWidth } from './circuitHooks.js';
import { spacing, ticksIn } from './floatLineModel.js';

// The number line from 1 to 16 with every BF16 value marked, and a magnifier the learner drags along it.
// The magnified window shows every FP16 and BF16 value inside it: the gaps double at each power of two.

const W = 760;
const H = 336;
const X0 = 46;
const X1 = 734;
const OV = 70; // overview axis y
const D = { y16: 192, ybf: 254 }; // detail rows
const LENS = 0.125; // magnified window width (in value units)
const FAR = { lo: 2040, hi: 2058 };

const ov = linear([1, 16], [X0, X1]);
const POW = ['2⁻¹⁰', '2⁻⁹', '2⁻⁸', '2⁻⁷', '2⁻⁶', '2⁻⁵', '2⁻⁴', '2⁻³'];

function fmtStep(s) {
  return s >= 1 ? String(s) : s.toPrecision(3);
}

export default function FloatNumberLine() {
  const svgRef = useRef(null);
  const [centre, setCentre] = useState(2);
  const [far, setFar] = useState(false);
  const [wrapRef, width] = useWidth();
  const fs = width < 560 ? 1.35 : 1;

  const lo = far ? FAR.lo : centre - LENS / 2;
  const hi = far ? FAR.hi : centre + LENS / 2;
  const dx = linear([lo, hi], [X0 + 50, X1 - 6]);
  const t16 = useMemo(() => ticksIn('fp16', Math.max(1, lo), hi), [lo, hi]);
  const tbf = useMemo(() => ticksIn('bf16', Math.max(1, lo), hi), [lo, hi]);
  const bfOverview = useMemo(() => ticksIn('bf16', 1, 16), []);
  const clampC = (c) => Math.max(1 + LENS / 2, Math.min(16 - LENS / 2, Math.round(c * 256) / 256));
  const powers = [1, 2, 4, 8, 16].filter((p) => p > lo && p < hi);
  const s16lo = spacing('fp16', Math.max(1, lo));
  const s16hi = spacing('fp16', hi);
  const sbflo = spacing('bf16', Math.max(1, lo));
  const sbfhi = spacing('bf16', hi);
  const stepText = (a, b) => (a === b ? fmtStep(a) : `${fmtStep(a)} → ${fmtStep(b)}`);

  return (
    <FigureFrame
      title="Floating-point values get sparser as numbers grow"
      kind="interactive"
      hint="Drag the magnifier along the line from 1 to 16 and count the ticks: every time you pass a power of two, the gap between values doubles."
      caption="Within each power-of-two range a format has the same number of values (1024 for FP16, 128 for BF16), so the gap doubles at 2, 4, 8 and 16 while the gap relative to the number stays about the same: constant relative precision. Far out at 2048 the FP16 gap is 2, so 2049 cannot be stored."
      description={`A number line from 1 to 16 with every BF16 value marked; the marks thin out at each power of two. The magnified window now spans ${lo} to ${hi}. In it FP16 has ${t16.length} values with a gap of ${stepText(s16lo, s16hi)} and BF16 has ${tbf.length} with a gap of ${stepText(sbflo, sbfhi)}. FP16 gaps are 2^-10 in [1, 2), 2^-9 in [2, 4), 2^-8 in [4, 8) and 2^-7 in [8, 16); BF16 gaps are 8 times larger. Near 2048 the FP16 values are 2046, 2047, 2048, 2050, 2052, so 2049 rounds to 2048 (a tie, broken toward the even pattern).`}
      controls={
        <>
          <Readout label="Window" value={`${lo} to ${hi}`} />
          <Readout label={`FP16: ${t16.length} values, gap`} value={stepText(s16lo, s16hi)} />
          <Readout label={`BF16: ${tbf.length} values, gap`} value={stepText(sbflo, sbfhi)} />
          {far ? (
            <Button onClick={() => setFar(false)}>Back to 1 to 16</Button>
          ) : (
            <Button onClick={() => setFar(true)}>Zoom to 2048: where is 2049?</Button>
          )}
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Number line with a draggable magnifier">
          {/* overview: binades, BF16 ticks */}
          {[1, 2, 4, 8].map((p, i) => (
            <g key={p}>
              <rect x={ov(p)} y={OV - 26} width={ov(2 * p) - ov(p)} height={40} fill={i % 2 ? ui.paper : '#f3e3c4'} />
              <text x={i < 2 ? ov(p) : (ov(p) + ov(2 * p)) / 2} y={i === 0 ? OV - 44 : OV - 32} textAnchor={i < 2 ? 'start' : 'middle'} fontSize={10.5 * fs} fill={ui.ink2}>
                {i === 0 ? 'gaps: ' : ''}FP16 {POW[i]}, BF16 {POW[i + 3]}
              </text>
            </g>
          ))}
          <text x={X1} y={16} textAnchor="end" fontSize={12 * fs} fontWeight="800" fill={ui.ink}>
            1 to 16, every BF16 value marked
          </text>
          {bfOverview.map((v) => (
            <line key={v} x1={ov(v)} x2={ov(v)} y1={OV - 12} y2={OV} stroke={signal.low} strokeWidth="0.8" />
          ))}
          <line x1={X0} x2={X1} y1={OV} y2={OV} stroke={ui.ink} strokeWidth="1.5" />
          {[1, 2, 4, 6, 8, 10, 12, 14, 16].map((v) => (
            <text key={v} x={ov(v)} y={OV + 16 * fs} textAnchor="middle" fontSize={11 * fs} fontWeight={[1, 2, 4, 8, 16].includes(v) ? 800 : 400} fill={ui.ink2}>
              {v}
            </text>
          ))}
          {/* click anywhere on the overview to move the magnifier */}
          <rect
            x={X0}
            y={OV - 26}
            width={X1 - X0}
            height={44}
            fill="transparent"
            style={{ cursor: 'pointer' }}
            onClick={(e) => {
              const p = svgPoint(svgRef.current, e.clientX, e.clientY);
              setFar(false);
              setCentre(clampC(ov.invert(p.x)));
            }}
          />

          {/* magnifier and its projection onto the detail panel */}
          {!far && (
            <path d={`M${ov(lo)},${OV + 22} L${X0},${D.y16 - 44} H${X1} L${ov(hi)},${OV + 22} Z`} fill={ui.accent} opacity="0.08" />
          )}
          {far && (
            <text x={X1} y={OV + 44} textAnchor="end" fontSize={11 * fs} fontWeight="700" fill={ui.accent}>
              → far off this axis, at 2048
            </text>
          )}
          {!far && (
            <DragHandle
              svgRef={svgRef}
              x={ov(centre)}
              y={OV - 6}
              axis="x"
              label="Magnifier position"
              valueText={`window ${lo.toFixed(3)} to ${hi.toFixed(3)}`}
              onDrag={(p) => setCentre(clampC(ov.invert(p.x)))}
              onStep={(dir, big) => setCentre(clampC(centre + dir * (big ? 1 : 0.0625)))}
            >
              <rect x={-9} y={-22} width={18} height={40} rx="4" fill={ui.accent} opacity="0.22" stroke={ui.accent} strokeWidth="2" />
              <rect x={ov(lo) - ov(centre)} y={-20} width={Math.max(1.5, ov(hi) - ov(lo))} height={36} fill={ui.accent} opacity="0.5" />
            </DragHandle>
          )}

          {/* detail panel */}
          <rect x={X0 - 6} y={D.y16 - 44} width={X1 - X0 + 12} height={D.ybf - D.y16 + 88} rx="8" fill="#fffaf0" stroke={ui.accent} strokeWidth="1.5" />
          <text x={X0} y={D.y16 - 26} fontSize={12 * fs} fontWeight="800" fill={ui.ink}>
            magnified: {far ? `${lo} to ${hi}` : `${lo.toFixed(4)} to ${hi.toFixed(4)}`}
          </text>
          {powers.map((p) => (
            <g key={p}>
              <line x1={dx(p)} x2={dx(p)} y1={D.y16 - 18} y2={D.ybf + 16} stroke={ui.ink} strokeDasharray="4 3" />
              <text x={dx(p) + 4} y={D.y16 - 8} fontSize={11 * fs} fontWeight="800" fill={ui.ink}>
                {p}: gap doubles
              </text>
            </g>
          ))}
          <text x={X0} y={D.y16 + 4} fontSize={11 * fs} fontWeight="800" fill={signal.high}>
            FP16
          </text>
          <line x1={X0 + 48} x2={X1} y1={D.y16} y2={D.y16} stroke={ui.ink2} />
          {t16.map((v) => (
            <line key={v} x1={dx(v)} x2={dx(v)} y1={D.y16 - 12} y2={D.y16 + 12} stroke={signal.high} strokeWidth={t16.length > 80 ? 1 : 2} />
          ))}
          <text x={X0} y={D.ybf + 4} fontSize={11 * fs} fontWeight="800" fill={signal.low}>
            BF16
          </text>
          <line x1={X0 + 48} x2={X1} y1={D.ybf} y2={D.ybf} stroke={ui.ink2} />
          {tbf.map((v) => (
            <line key={v} x1={dx(v)} x2={dx(v)} y1={D.ybf - 12} y2={D.ybf + 12} stroke={signal.low} strokeWidth="2" />
          ))}
          {far &&
            t16.map((v) => (
              <text key={v} x={dx(v)} y={D.y16 + 26} textAnchor="middle" fontSize={10.5 * fs} fill={ui.ink2} className="fk-num">
                {v}
              </text>
            ))}
          {far && (
            <g>
              <line x1={dx(2049) - 6} x2={dx(2049) + 6} y1={D.y16 - 6} y2={D.y16 + 6} stroke={signal.unknown} strokeWidth="2.5" />
              <line x1={dx(2049) - 6} x2={dx(2049) + 6} y1={D.y16 + 6} y2={D.y16 - 6} stroke={signal.unknown} strokeWidth="2.5" />
              <text x={dx(2049)} y={D.y16 - 12} textAnchor="middle" fontSize={11 * fs} fontWeight="800" fill={signal.unknown}>
                2049?
              </text>
              <text x={X1} y={D.ybf + 32} textAnchor="end" fontSize={11 * fs} fontWeight="800" fill={signal.unknown}>
                No FP16 value at 2049: it is halfway between 2048 and 2050, so it rounds to 2048 (ties go to even).
              </text>
            </g>
          )}
          {!far && (
            <text x={X1} y={D.ybf + 32} textAnchor="end" fontSize={10.5 * fs} fill={ui.ink2}>
              {t16.length} FP16 values and {tbf.length} BF16 values in this window
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
