import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { series, ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import {
  K1_FLOOR, K1_MAX, NA_MIN, NA_IMMERSION_MAX, SOURCES, PRESETS,
  halfPitch, minPitch, dofScale, exposuresNeeded, maxNA, needsImmersion, patterningName,
} from './rayleighModel.js';

// Two panels of 360 × 430 user units each: the optics (what the learner drags) and the wafer (what
// prints). Side by side when there is room, stacked on a phone so the text stays readable.
const PW = 360;
const PH = 430;
const MASK_COLORS = [ui.accent, ui.blue, series[3], series[4], series[5], ui.ink2];
const f1 = (x) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));

// ---------- Panel A: source, lens, k1 ----------
// Light sources are discrete, so the marker snaps between three evenly spaced stops.
const LAM_STOPS = [70, 190, 290];
const lamX = (l) => LAM_STOPS[Math.max(0, SOURCES.findIndex((s) => s.lambda === l))];
const LENS_Y = 146;
const FOCUS_Y = 296;
const CX = 180;
const apert = linear([NA_MIN, NA_IMMERSION_MAX], [30, 118]);
const k1X = linear([K1_FLOOR, K1_MAX], [60, 320]);
const dofH = (d) => Math.max(6, Math.min(60, 6 + 22 * Math.log10(d / 30)));

function OpticsPanel({ svgRef, off, lambda, na, k1, setLambda, setNa, setK1 }) {
  const a = apert(na);
  const dof = dofScale(lambda, na);
  const h = dofH(dof);
  const wet = needsImmersion(na);
  const loc = (p) => ({ x: p.x - off[0], y: p.y - off[1] });
  const snapLambda = (x) => {
    let best = 0;
    LAM_STOPS.forEach((sx, i) => {
      if (Math.abs(sx - x) < Math.abs(LAM_STOPS[best] - x)) best = i;
    });
    return SOURCES[best].lambda;
  };
  const stepLambda = (dir) => {
    const i = SOURCES.findIndex((s) => s.lambda === lambda);
    setLambda(SOURCES[Math.min(SOURCES.length - 1, Math.max(0, i + dir))].lambda);
  };
  return (
    <g transform={`translate(${off[0]} ${off[1]})`}>
      <text x={20} y={22} fontSize="14" fontWeight="700" fill={ui.ink}>1 · Light source: drag to pick λ</text>
      <line x1={LAM_STOPS[0]} x2={LAM_STOPS[2]} y1={52} y2={52} stroke={ui.ink2} strokeWidth="2" />
      {SOURCES.map((s) => (
        <g key={s.id}>
          <line x1={lamX(s.lambda)} x2={lamX(s.lambda)} y1={46} y2={58} stroke={ui.ink2} strokeWidth="2" />
          <text x={lamX(s.lambda)} y={78} fontSize="12" textAnchor="middle" fill={s.lambda === lambda ? ui.accent : ui.ink2} fontWeight={s.lambda === lambda ? 700 : 400}>
            {s.label}
          </text>
        </g>
      ))}
      <DragHandle svgRef={svgRef} x={lamX(lambda)} y={52} axis="x" label="Wavelength" valueText={`${lambda} nanometres`}
        onDrag={(p) => setLambda(snapLambda(loc(p).x))} onStep={(d) => stepLambda(d)} />

      {/* light cone from the lens to the focus on the wafer */}
      {wet && <rect x={CX - 150} y={LENS_Y + 6} width={300} height={FOCUS_Y - LENS_Y - 6} fill="#9cc6e8" opacity="0.35" />}
      <path d={`M${CX - a},${LENS_Y + 8} L${CX},${FOCUS_Y} L${CX + a},${LENS_Y + 8} Z`} fill={lambda < 100 ? '#b38ad8' : '#7fa9e0'} opacity="0.4" />
      <line x1={CX - a} y1={LENS_Y + 8} x2={CX} y2={FOCUS_Y} stroke={ui.ink2} strokeWidth="1" />
      <line x1={CX + a} y1={LENS_Y + 8} x2={CX} y2={FOCUS_Y} stroke={ui.ink2} strokeWidth="1" />
      <ellipse cx={CX} cy={LENS_Y} rx={a} ry={13} fill="#e3eef7" stroke={ui.ink} strokeWidth="2" />
      <text x={20} y={LENS_Y - 42} fontSize="14" fontWeight="700" fill={ui.ink}>2 · Lens: drag its edge to widen (NA)</text>
      <text x={CX} y={LENS_Y - 18} fontSize="13" textAnchor="middle" fill={ui.accent} fontWeight="700">NA {na.toFixed(2)}{needsImmersion(na) ? ' (immersion)' : ''}</text>
      <DragHandle svgRef={svgRef} x={CX + a} y={LENS_Y} axis="x" label="Numerical aperture" valueText={`NA ${na.toFixed(2)}`}
        onDrag={(p) => setNa(Math.round(Math.min(maxNA(lambda), Math.max(NA_MIN, apert.invert(loc(p).x - CX))) * 100) / 100)}
        onStep={(d, big) => setNa(Math.round(Math.min(maxNA(lambda), Math.max(NA_MIN, na + d * (big ? 0.1 : 0.01))) * 100) / 100)} />
      {wet && <text x={CX - 146} y={FOCUS_Y - 22} fontSize="11" fill={ui.blue} fontWeight="700">water (n ≈ 1.44)</text>}
      {wet && <text x={CX - 146} y={FOCUS_Y - 8} fontSize="11" fill={ui.blue}>lets NA pass 1</text>}

      {/* wafer and the depth-of-focus band */}
      <rect x={30} y={FOCUS_Y} width={300} height={14} fill="#8a96a8" />
      <text x={CX} y={FOCUS_Y + Math.max(h / 2, 14) + 16} fontSize="12" textAnchor="middle" fill={ui.accent} fontWeight="700">depth of focus ∝ λ/NA² = {Math.round(dof)} nm</text>
      <rect x={CX - 34} y={FOCUS_Y - h / 2} width={68} height={h} fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="4 3" />

      <text x={20} y={358} fontSize="14" fontWeight="700" fill={ui.ink}>3 · k₁: resist, illumination, mask tricks</text>
      <line x1={k1X(K1_FLOOR)} x2={k1X(K1_MAX)} y1={398} y2={398} stroke={ui.ink2} strokeWidth="2" />
      <line x1={k1X(K1_FLOOR)} x2={k1X(K1_FLOOR)} y1={386} y2={410} stroke={ui.bad} strokeWidth="4" />
      <text x={k1X(K1_FLOOR) - 6} y={426} fontSize="11" fill={ui.bad} textAnchor="start">0.25 physical floor</text>
      <text x={k1X(K1_MAX)} y={426} fontSize="11" fill={ui.ink2} textAnchor="end">0.5 relaxed</text>
      <DragHandle svgRef={svgRef} x={k1X(k1)} y={398} axis="x" label="k1 factor" valueText={`k1 ${k1.toFixed(2)}`}
        onDrag={(p) => setK1(Math.round(Math.min(K1_MAX, Math.max(K1_FLOOR, k1X.invert(loc(p).x))) * 100) / 100)}
        onStep={(d, big) => setK1(Math.round(Math.min(K1_MAX, Math.max(K1_FLOOR, k1 + d * (big ? 0.05 : 0.01))) * 100) / 100)} />
      <text x={k1X(k1) + 16} y={392} fontSize="12" textAnchor="start" fill={ui.accent} fontWeight="700">{k1.toFixed(2)}</text>
    </g>
  );
}

// ---------- Panel B: the pattern on the wafer and the comparison bars ----------
const NM = 0.8; // px per nm in the wafer window
const GX = 20;
const GW = 320;
const BAR = 96;
const rX = linear([0, 60], [0, BAR]);
const dX = linear([0, 300], [0, BAR]);

function WaferPanel({ svgRef, off, lambda, na, k1, target, setTarget, applyPreset }) {
  const single = minPitch(k1, lambda, na);
  const n = exposuresNeeded(target, single);
  const loc = (p) => ({ x: p.x - off[0], y: p.y - off[1] });
  const lines = [];
  for (let i = 0; GX + i * target * NM < GX + GW; i++) lines.push(i);
  const bracket = Math.min(GW, single * NM);
  const rows = [...PRESETS.map((p) => ({ ...p, k1: 0.25 })), { id: 'you', label: 'Your setting', lambda, na, k1 }];
  return (
    <g transform={`translate(${off[0]} ${off[1]})`}>
      <text x={20} y={22} fontSize="14" fontWeight="700" fill={ui.ink}>On the wafer (a 400 nm wide window)</text>
      {/* the finest pitch one exposure can print */}
      <line x1={GX} x2={GX + bracket} y1={44} y2={44} stroke={ui.ink} strokeWidth="2" />
      <line x1={GX} x2={GX} y1={38} y2={50} stroke={ui.ink} strokeWidth="2" />
      <line x1={GX + bracket} x2={GX + bracket} y1={38} y2={50} stroke={ui.ink} strokeWidth="2" />
      <text x={GX + 4} y={64} fontSize="12" fill={ui.ink}>
        finest pitch in one exposure: {f1(single)} nm{single * NM > GW ? ' (wider than window)' : ''}
      </text>
      {/* the pattern the designer wants, coloured by which exposure prints each line */}
      <rect x={GX} y={74} width={GW} height={86} fill="#cfd6df" />
      {lines.map((i) => (
        <rect key={i} x={GX + i * target * NM} y={74} width={Math.min((target / 2) * NM, GX + GW - (GX + i * target * NM))} height={86} fill={MASK_COLORS[i % n] ?? ui.ink2} opacity={n > 6 ? 0.6 : 0.9} />
      ))}
      <line x1={GX} x2={GX + target * NM} y1={172} y2={172} stroke={ui.accent} strokeWidth="2" />
      <line x1={GX} x2={GX} y1={166} y2={178} stroke={ui.accent} strokeWidth="2" />
      <DragHandle svgRef={svgRef} x={GX + target * NM} y={172} axis="x" label="Target pitch" valueText={`${target} nanometres`}
        onDrag={(p) => setTarget(Math.round(Math.min(200, Math.max(10, (loc(p).x - GX) / NM))))}
        onStep={(d, big) => setTarget(Math.min(200, Math.max(10, target + d * (big ? 10 : 1))))} />
      <text x={GX + target * NM + 16} y={176} fontSize="12" fill={ui.accent} fontWeight="700">target pitch {target} nm (drag)</text>
      <text x={20} y={204} fontSize="13" fontWeight="700" fill={n === 1 ? ui.ok : n <= 4 ? ui.ink : ui.bad}>
        {n === 1 ? '1 exposure' : `${n} exposures`}: {patterningName(n)}
      </text>
      {n > 1 && <text x={20} y={222} fontSize="11.5" fill={ui.ink2}>each colour is one exposure, its lines {f1(n * target)} nm apart</text>}

      {/* comparison bars */}
      <text x={20} y={252} fontSize="13" fontWeight="700" fill={ui.ink}>Half-pitch R = k₁λ/NA</text>
      <text x={244} y={252} fontSize="13" fontWeight="700" fill={ui.blue}>Depth of focus</text>
      {rows.map((r, i) => {
        const y = 266 + i * 32;
        const R = halfPitch(r.k1, r.lambda, r.na);
        const D = dofScale(r.lambda, r.na);
        const you = r.id === 'you';
        return (
          <g key={r.id} role={you ? undefined : 'button'} tabIndex={you ? undefined : 0} aria-label={you ? undefined : `Use ${r.label}, NA ${r.na}`}
            style={{ cursor: you ? 'default' : 'pointer' }}
            onClick={() => !you && applyPreset(r)}
            onKeyDown={(e) => { if (!you && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); applyPreset(r); } }}>
            <rect x={14} y={y - 2} width={332} height={30} rx={4} fill={you ? '#fde6cf' : 'transparent'} />
            <text x={20} y={y + 11} fontSize="11.5" fill={ui.ink} fontWeight={you ? 700 : 500}>{r.label}</text>
            {!you && <text x={20} y={y + 25} fontSize="11" fill={ui.ink2}>NA {r.na}, k₁ 0.25</text>}
            <rect x={132} y={y + 2} width={Math.min(BAR, rX(R))} height={10} fill={ui.accent} />
            <text x={132} y={y + 25} fontSize="11" fill={ui.ink2}>{f1(R)} nm{rX(R) > BAR ? ' ▸' : ''}</text>
            <rect x={244} y={y + 2} width={Math.min(BAR, dX(D))} height={10} fill={ui.blue} />
            <text x={244} y={y + 25} fontSize="11" fill={ui.ink2}>{Math.round(D)} nm{dX(D) > BAR ? ' ▸' : ''}</text>
          </g>
        );
      })}
    </g>
  );
}

export default function RayleighInteractive() {
  const [lambda, setLambdaRaw] = useState(193);
  const [na, setNa] = useState(1.35);
  const [k1, setK1] = useState(0.25);
  const [target, setTarget] = useState(40);
  const svgRef = useRef(null);
  const [boxRef, width] = useWidth();
  const stacked = width < 640;
  const W = stacked ? PW : PW * 2 + 10;
  const H = stacked ? PH * 2 + 10 : PH;
  const offB = stacked ? [0, PH + 10] : [PW + 10, 0];

  const setLambda = (l) => {
    setLambdaRaw(l);
    setNa((v) => Math.min(maxNA(l), v));
  };
  const applyPreset = (p) => {
    setLambdaRaw(p.lambda);
    setNa(p.na);
    setK1(0.25);
  };
  const R = halfPitch(k1, lambda, na);
  const single = minPitch(k1, lambda, na);
  const dof = dofScale(lambda, na);
  const n = exposuresNeeded(target, single);

  return (
    <FigureFrame
      title="Resolution: R = k₁ × λ / NA"
      kind="interactive"
      hint="Drag the lens edge, the wavelength marker or k₁ and watch how fine a pitch one exposure can print; drag the target pitch to see when the pattern must be split."
      caption="Three levers shrink the printable half-pitch: a shorter wavelength, a wider lens (NA) and a lower k₁. k₁ stops at 0.25, and a wider lens costs depth of focus (it falls as 1/NA²). Past the limit, the only ways on are to split the pattern into several exposures or to change to a shorter wavelength."
      description={`Optics diagram and wafer pattern. Current setting: wavelength ${lambda} nm, NA ${na.toFixed(2)}${needsImmersion(na) ? ' (water immersion)' : ''}, k1 ${k1.toFixed(2)}. Minimum half-pitch ${f1(R)} nm, minimum pitch ${f1(single)} nm, depth-of-focus scale ${Math.round(dof)} nm. A target pitch of ${target} nm needs ${n} exposure${n > 1 ? 's' : ''} (${patterningName(n)}). At k1 = 0.25 the four reference systems give half-pitches of 51.9 nm (ArF dry, NA 0.93), 35.7 nm (ArF immersion, 1.35), 10.2 nm (EUV, 0.33) and 6.1 nm (High-NA EUV, 0.55), with depth-of-focus scales of 223, 106, 124 and 45 nm.`}
      controls={
        <>
          <Readout label="Half-pitch R" value={`${f1(R)} nm`} />
          <Readout label="Single-exposure pitch" value={`${f1(single)} nm`} />
          <Readout label="Depth of focus scale" value={`${Math.round(dof)} nm`} />
          <Readout label={`Exposures for ${target} nm`} value={`${n}`} tone={n === 1 ? 'good' : n > 4 ? 'bad' : undefined} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Reference systems at k1 0.25">
            {PRESETS.map((p) => (
              <Button key={p.id} onClick={() => applyPreset(p)}>{p.label} {p.na}</Button>
            ))}
          </div>
        </>
      }
    >
      <div ref={boxRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Lithography optics and the pattern it prints" style={{ userSelect: 'none' }}>
          <OpticsPanel svgRef={svgRef} off={[0, 0]} lambda={lambda} na={na} k1={k1} setLambda={setLambda} setNa={setNa} setK1={setK1} />
          {!stacked && <line x1={PW + 5} x2={PW + 5} y1={10} y2={PH - 10} stroke={ui.grid} strokeWidth="2" />}
          <WaferPanel svgRef={svgRef} off={offB} lambda={lambda} na={na} k1={k1} target={target} setTarget={setTarget} applyPreset={applyPreset} />
        </svg>
      </div>
    </FigureFrame>
  );
}
