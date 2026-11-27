import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, decadeTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { LEVELS, densityLabel, densityPerMm2, pitchLabel } from './pitchModel.js';

// Connection density against pitch on log-log axes. The learner drags the dot along the line; a square
// beside the plot draws the actual grid of connections at that pitch.
const W = 600;
const H = 400;
const M = { l: 74, r: 16, t: 16, b: 52 };
const P_MIN = 1;
const P_MAX = 1000;
const BAND = { balls: '#8a7a68', c4: '#2457b5', micro: '#d9621f', hybrid: '#2a6b43' };
const SNAP = [1, 10, 25, 45, 55, 100, 130, 1000];
const fmt = (v) => Math.round(v).toLocaleString('en-US');
const fmtPitch = (p) => (p >= 10 ? `${Math.round(p)} µm` : `${p.toFixed(1)} µm`);
const SHORT = { balls: 'board BGA balls', c4: 'flip-chip bumps', micro: '2.5D micro-bumps', hybrid: 'hybrid bonding' };

export default function BumpPitchDensity() {
  const [logP, setLogP] = useState(Math.log10(130));
  const svgRef = useRef(null);
  // Clamp to the axis, and snap gently to the pitches the chapter quotes so they are easy to land on.
  const clamp = (v) => {
    const c = Math.min(3, Math.max(0, v));
    const near = SNAP.map(Math.log10).find((s) => Math.abs(s - c) < 0.025);
    return near ?? c;
  };
  const p = 10 ** logP;
  const dens = densityPerMm2(p);
  const x = log10([P_MIN, P_MAX], [M.l, W - M.r]);
  const y = log10([1, 1e6], [H - M.b, M.t]);
  const level = LEVELS.find((l) => p >= l.pitch[0] * (l.approx ? 0.8 : 0.999) && p <= l.pitch[1] * (l.approx ? 1.2 : 1.001));
  const half = p / 2;

  const line = useMemo(() => `M${x(P_MIN)},${y(densityPerMm2(P_MIN))}L${x(P_MAX)},${y(densityPerMm2(P_MAX))}`, [x, y]);

  return (
    <FigureFrame
      title="Halve the pitch, get four times the connections"
      kind="interactive"
      hint="Drag the orange dot along the line from board balls down to hybrid bonding, and watch the square fill with connections."
      caption="A grid of connections at pitch p has 1 / p² of them per mm², so every halving of the pitch quadruples the density. Going from board balls to hybrid bonding buys about six orders of magnitude, which is why pitch is the number to ask about in any packaging claim."
      description={`Log-log plot of connection density (1 to 1,000,000 per mm²) against pitch (1 to 1,000 µm): a straight line of slope −2, density = 1,000,000 / p² with p in µm. Bands: board BGA balls ${pitchLabel(LEVELS[0])} (${densityLabel(LEVELS[0])}); flip-chip bumps on organic substrate 100 to 130 µm (59 to 100 per mm²); 2.5D micro-bumps 25 to 55 µm (331 to 1,600 per mm²); hybrid bonding 10 µm and below (10,000 per mm² and up). Current pitch ${fmtPitch(p)}, giving ${fmt(dens)} connections per mm²${level ? `, in the ${SHORT[level.id]} range` : ''}. Half that pitch would give ${fmt(densityPerMm2(half))}.`}
      controls={
        <>
          <Readout label="Pitch" value={fmtPitch(p)} />
          <Readout label="Connections per mm²" value={fmt(dens)} />
          <Readout label="Where this pitch is used" value={level ? SHORT[level.id] : 'between the usual ranges'} />
          <Button onClick={() => setLogP(clamp(logP - Math.log10(2)))} disabled={logP <= 0}>Halve the pitch</Button>
          <Button onClick={() => setLogP(clamp(logP + Math.log10(2)))} disabled={logP >= 3}>Double the pitch</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', padding: '8px 10px', alignItems: 'center', justifyContent: 'center' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ flex: '1 1 380px', maxWidth: 720 }} role="group" aria-label="Connection density against pitch">
          {LEVELS.map((l) => {
            const [a, b] = l.approx ? [l.pitch[0] * 0.8, l.pitch[1]] : l.pitch;
            return (
              <g key={l.id}>
                <rect x={x(a)} y={M.t} width={Math.max(4, x(b) - x(a))} height={H - M.b - M.t} fill={BAND[l.id]} opacity={level?.id === l.id ? 0.28 : 0.13} />
              </g>
            );
          })}
          {decadeTicks(P_MIN, P_MAX).map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={M.t} y2={H - M.b} stroke={ui.grid} />
              <text x={x(t)} y={H - M.b + 18} textAnchor="middle" fontSize="13" fill={ui.ink2}>{t.toLocaleString('en-US')}</text>
            </g>
          ))}
          {decadeTicks(1, 1e6).map((t) => (
            <g key={t}>
              <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke={ui.grid} />
              <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize="13" fill={ui.ink2}>{t.toLocaleString('en-US')}</text>
            </g>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="13" fill={ui.ink2}>pitch, µm (log scale): finer to the left</text>
          <text x={16} y={(M.t + H - M.b) / 2} fontSize="13" fill={ui.ink2} textAnchor="middle" transform={`rotate(-90 16 ${(M.t + H - M.b) / 2})`}>connections per mm² (log)</text>
          {/* band names, along the bottom of the plot */}
          {LEVELS.map((l, i) => {
            const mid = l.approx ? x(l.pitch[0]) - 8 : x(Math.sqrt(l.pitch[0] * l.pitch[1]));
            return (
              <text key={l.id} x={mid} y={l.id === 'hybrid' ? H - M.b - 12 : M.t + 18 + (i % 2) * 18} textAnchor={l.approx ? 'end' : 'middle'} fontSize="12.5" fontWeight="700" fill={BAND[l.id]}>
                {SHORT[l.id]}
              </text>
            );
          })}
          <path d={line} stroke={ui.ink} strokeWidth="2.5" fill="none" />
          {/* the "halve it" step */}
          {half >= P_MIN && (
            <g pointerEvents="none">
              <line x1={x(p)} x2={x(half)} y1={y(dens)} y2={y(dens)} stroke={ui.accent} strokeDasharray="4 3" strokeWidth="1.6" />
              <line x1={x(half)} x2={x(half)} y1={y(dens)} y2={y(dens * 4)} stroke={ui.accent} strokeDasharray="4 3" strokeWidth="1.6" />
              <circle cx={x(half)} cy={y(dens * 4)} r={4.5} fill="#fff" stroke={ui.accent} strokeWidth="2" />
              <text x={x(half) - 8} y={y(dens * 2)} textAnchor="end" fontSize="13" fontWeight="700" fill={ui.accent}>× 4</text>
              <text x={(x(p) + x(half)) / 2} y={y(dens) + 16} textAnchor="middle" fontSize="12" fill={ui.accent}>½ pitch</text>
            </g>
          )}
          <text x={x(p) + 12} y={y(dens) - 12} fontSize="13" fontWeight="700" fill={ui.ink}>
            {fmtPitch(p)}: {fmt(dens)} per mm²
          </text>
          <DragHandle
            svgRef={svgRef}
            x={x(p)}
            y={y(dens)}
            axis="xy"
            label="Connection pitch"
            valueText={`${fmtPitch(p)}, ${fmt(dens)} connections per square millimetre`}
            onDrag={(pt) => {
              // Project the pointer onto the line: use whichever axis moved the dot further.
              const fromX = Math.log10(x.invert(pt.x));
              const fromY = (6 - Math.log10(y.invert(pt.y))) / 2;
              const v = Math.abs(pt.x - x(p)) >= Math.abs(pt.y - y(dens)) ? fromX : fromY;
              setLogP(clamp(v));
            }}
            onStep={(dir, big) => setLogP(clamp(logP + dir * (big ? Math.log10(2) : 0.05)))}
          />
        </svg>
        <GridSquare pitch={p} />
      </div>
    </FigureFrame>
  );
}

// The real grid of connections in a square, at the current pitch. The square shrinks by 10x steps so that
// fine pitches stay drawable; the count is always converted back to per mm².
function GridSquare({ pitch }) {
  const BOX = 190;
  const sideUm = pitch >= 25 ? 1000 : pitch >= 2.5 ? 100 : 10;
  const cell = (BOX * pitch) / sideUm;
  const r = Math.max(0.8, Math.min(cell * 0.32, 14));
  const count = Math.ceil(BOX / cell);
  const dots = [];
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) dots.push([(i + 0.5) * cell, (j + 0.5) * cell]);
  const sideLabel = sideUm === 1000 ? '1 mm × 1 mm' : sideUm === 100 ? '0.1 mm × 0.1 mm (zoomed 10×)' : '0.01 mm × 0.01 mm (zoomed 100×)';
  return (
    <svg className="fk-svg" viewBox={`0 0 ${BOX + 20} ${BOX + 64}`} style={{ flex: '0 1 230px', maxWidth: 260 }} role="img" aria-label={`${sideLabel} square filled with connections at ${Math.round(pitch)} µm pitch`}>
      <text x={10} y={16} fontSize="13" fontWeight="700" fill={ui.ink}>{sideLabel}</text>
      <defs>
        <clipPath id="bpd-square">
          <rect width={BOX} height={BOX} />
        </clipPath>
      </defs>
      <g transform="translate(10 26)">
        <rect width={BOX} height={BOX} fill="#e9edf2" stroke={ui.ink} />
        <g clipPath="url(#bpd-square)">
        {dots.map(([cx, cy], k) => (
          <circle key={k} cx={cx} cy={cy} r={r} fill="#b9bec6" stroke="#6f757e" strokeWidth={r > 3 ? 0.8 : 0} />
        ))}
        </g>
      </g>
      <text x={10} y={BOX + 50} fontSize="13" fill={ui.ink}>
        one dot per {pitch >= 10 ? Math.round(pitch) : pitch.toFixed(1)} µm square cell
      </text>
    </svg>
  );
}
