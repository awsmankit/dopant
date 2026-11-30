import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, materials as mat } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { CTE, mismatchUm } from './packagingModel.js';
import { useNarrow } from './useNarrow.js';

// Silicon on an organic substrate, in cross-section. Heat it (drag the thermometer) and the substrate grows
// more than the silicon; the bumps between them are dragged sideways, most at the edges. Drag the silicon's
// right edge to make it bigger.

const DIE = { y: 70, h: 34 };
const SUB = { y: 128, h: 40 };

// Desktop and phone geometry. Widths are drawn at PX_PER_MM; the sideways shift at SHEAR_PX_PER_UM, about
// 60 times larger than the widths in both layouts.
function geometry(narrow) {
  const THERMO = narrow ? { x: 318, top: 40, bottom: 200 } : { x: 440, top: 40, bottom: 200 };
  return {
    W: narrow ? 340 : 500,
    H: narrow ? 262 : 250,
    CX: narrow ? 140 : 205,
    PX_PER_MM: narrow ? 4.5 : 7,
    SHEAR_PX_PER_UM: narrow ? 0.28 : 0.4,
    THERMO,
    tScale: linear([0, 200], [THERMO.bottom, THERMO.top]),
  };
}

export default function CteMismatch() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const { W, H, CX, PX_PER_MM, SHEAR_PX_PER_UM, THERMO, tScale } = geometry(narrow);
  const [dT, setDT] = useState(100);
  const [half, setHalf] = useState(20); // mm from centre to edge
  const [underfill, setUnderfill] = useState(false);
  const d = CTE.organic - CTE.silicon;
  const edge = mismatchUm(CTE.organic, CTE.silicon, dT, half);
  const halfPx = half * PX_PER_MM;
  const shift = (x) => (x / half) * edge * SHEAR_PX_PER_UM; // px at position x mm from the centre
  const bumps = [];
  for (let x = -half + 1; x <= half - 1 + 1e-9; x += 2) bumps.push(x);

  return (
    <FigureFrame
      title="Heat makes the substrate outgrow the silicon"
      kind="interactive"
      hint="Drag the thermometer up to heat the package, and drag the right edge of the silicon to make it bigger. Then click the gap under the silicon to fill it with underfill."
      caption={`Organic substrate expands about ${CTE.organic} ppm per kelvin, silicon about ${CTE.silicon}. The difference drags the bumps sideways, nothing at the centre and most at the edges, and it grows with both the temperature change and the size of the silicon. Underfill glues the whole face down so the edge bumps do not take the strain alone.`}
      illustrative="the sideways shift is drawn about 60 times larger than the widths, and the materials are treated as free to slide; in a real package they are bonded, so the mismatch shows up as stress and bending (warpage) instead."
      description={`Silicon ${2 * half} mm across on an organic substrate, heated by ${dT} K. The mismatch at the edge, ${half} mm from the centre, is (${CTE.organic} − ${CTE.silicon}) × 10⁻⁶ × ${dT} × ${half} mm = ${edge.toFixed(0)} µm, against a micro-bump pitch of 25 to 55 µm. Underfill ${underfill ? 'is' : 'is not'} applied.`}
      controls={
        <>
          <Toggle label="Underfill between the bumps" checked={underfill} onChange={setUnderfill} />
          <Readout label="Silicon width" value={`${2 * half} mm`} />
          <Readout label="Temperature change" value={`${dT} K`} />
          <Readout label="Shift at the edge" value={`${edge.toFixed(0)} µm`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 640, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Cross-section of silicon on an organic substrate with bumps between them">
        {/* substrate, stretched more than the silicon */}
        <rect x={CX - halfPx - 30 - shift(half) * 1.4} y={SUB.y} width={2 * (halfPx + 30 + shift(half) * 1.4)} height={SUB.h} rx="3" fill="#8a6a45" />
        <text x={CX} y={SUB.y + 25} textAnchor="middle" fontSize="12.5" fill="#fff8ea">organic substrate, {CTE.organic} ppm/K</text>
        {underfill && <rect x={CX - halfPx - 6} y={DIE.y + DIE.h} width={2 * halfPx + 12} height={SUB.y - DIE.y - DIE.h} fill={mat.underfill.color} opacity="0.55" />}
        {bumps.map((x) => {
          const top = CX + x * PX_PER_MM;
          const bot = top + shift(x);
          const far = Math.abs(x) / half;
          return (
            <g key={x}>
              <line x1={top} y1={DIE.y + DIE.h + 2} x2={bot} y2={SUB.y - 2} stroke={far > 0.8 && !underfill && edge > 0 ? ui.accent : '#9aa0a8'} strokeWidth="5" strokeLinecap="round" />
            </g>
          );
        })}
        <rect x={CX - halfPx} y={DIE.y} width={2 * halfPx} height={DIE.h} rx="2" fill={mat.silicon.color} />
        <text x={CX} y={DIE.y + 22} textAnchor="middle" fontSize="12.5" fill="#fff">silicon, {CTE.silicon} ppm/K</text>
        <line x1={CX} x2={CX} y1={DIE.y - 14} y2={DIE.y} stroke={ui.ink2} strokeDasharray="3 3" />
        <line x1={CX} x2={CX} y1={DIE.y + DIE.h} y2={SUB.y} stroke={ui.ink2} strokeDasharray="3 3" />
        <rect
          x={CX - halfPx}
          y={DIE.y + DIE.h}
          width={2 * halfPx}
          height={SUB.y - DIE.y - DIE.h}
          fill="transparent"
          role="button"
          tabIndex={0}
          aria-pressed={underfill}
          aria-label={`Gap between silicon and substrate. Underfill is ${underfill ? 'in' : 'out'}. Press Enter to switch.`}
          style={{ cursor: 'pointer' }}
          onClick={() => setUnderfill((u) => !u)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setUnderfill((u) => !u);
            }
          }}
        />
        <text x={CX} y={DIE.y - 18} textAnchor="middle" fontSize="11" fill={ui.ink2}>centre: no shift</text>

        <text x={CX} y={SUB.y + SUB.h + 18} textAnchor="middle" fontSize="12" fontWeight="700" fill={underfill ? ui.ok : ui.accent}>
          {underfill ? (narrow ? 'underfill shares the strain' : 'underfill: the whole face shares the strain') : narrow ? 'outer bumps take the strain alone' : 'no underfill: the outer bumps take the strain alone'}
        </text>
        {/* edge shift callout */}
        {narrow ? (
          <>
            <text x={CX} y={H - 46} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>shift at the edge = {edge.toFixed(0)} µm</text>
            <text x={CX} y={H - 28} textAnchor="middle" fontSize="12" fill={ui.ink}>= {d} ppm/K × {dT} K × {half} mm</text>
          </>
        ) : (
          <text x={CX} y={H - 30} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>
            shift at the edge = {d} ppm/K × {dT} K × {half} mm = {edge.toFixed(0)} µm
          </text>
        )}
        <text x={CX} y={H - 10} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>micro-bumps are only 25 to 55 µm apart</text>

        <DragHandle
          svgRef={svgRef}
          x={CX + halfPx}
          y={DIE.y + DIE.h / 2}
          axis="x"
          label="Half-width of the silicon"
          valueText={`${2 * half} mm across`}
          onDrag={({ x }) => setHalf(Math.max(5, Math.min(20, Math.round((x - CX) / PX_PER_MM))))}
          onStep={(dir, big) => setHalf((h) => Math.max(5, Math.min(20, h + dir * (big ? 5 : 1))))}
        />

        {/* thermometer */}
        <rect x={THERMO.x - 5} y={THERMO.top - 6} width={10} height={THERMO.bottom - THERMO.top + 12} rx="5" fill="#fffaf0" stroke={ui.ink2} />
        <rect x={THERMO.x - 3} y={tScale(dT)} width={6} height={THERMO.bottom - tScale(dT)} fill={ui.bad} />
        <circle cx={THERMO.x} cy={THERMO.bottom + 10} r={9} fill={ui.bad} />
        {(narrow ? [0, 200] : [0, 100, 200]).map((t) => (
          <text key={t} x={narrow ? THERMO.x - 10 : THERMO.x + 12} y={tScale(t) + 4} textAnchor={narrow ? 'end' : 'start'} fontSize="11" fill={ui.ink2}>{t} K</text>
        ))}
        {!narrow && <text x={THERMO.x - 14} y={THERMO.top + 4} textAnchor="end" fontSize="11" fill={ui.ink2}>heat</text>}
        <DragHandle
          svgRef={svgRef}
          x={THERMO.x}
          y={tScale(dT)}
          axis="y"
          label="Temperature change"
          valueText={`${dT} K`}
          onDrag={({ y }) => setDT(Math.max(0, Math.min(200, Math.round(tScale.invert(y) / 10) * 10)))}
          onStep={(dir, big) => setDT((t) => Math.max(0, Math.min(200, t + dir * (big ? 50 : 10))))}
        />
      </svg>
    </FigureFrame>
  );
}
