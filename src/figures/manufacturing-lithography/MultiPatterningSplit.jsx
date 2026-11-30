import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { series, ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import {
  MASK_NAMES, PITCH_MAX, PITCH_MIN, SINGLE_PITCH, WINDOW_NM,
  alternate, conflicts, linePositions, maskPitch, masksInUse, masksNeeded,
} from './lithoModel.js';

// The wanted row of lines at a pitch the learner drags; each line is clicked to put it on mask A, B or
// C. Below, each mask on its own, checked against the finest pitch one immersion exposure prints.
const K = 1.1; // px per nm
const LX = 36;
const VW = 440;
const COLORS = [series[1], series[2], series[3]];
const MAX_LINES = Math.floor(WINDOW_NM / PITCH_MIN) + 1;
const ROW_Y = 64;
const ROW_H = 64;
const fmt = (v) => (Number.isFinite(v) ? `${Math.round(v)} nm` : 'one line');

export default function MultiPatterningSplit() {
  const svgRef = useRef(null);
  const [boxRef, width] = useWidth();
  const z = width < 480 ? 1.35 : 1; // larger text on a phone
  const [pitch, setPitch] = useState(40);
  const [masks, setMasks] = useState(() => alternate(MAX_LINES, 2));
  const xs = linePositions(pitch);
  const m = masks.slice(0, xs.length);
  const bad = conflicts(xs, m);
  const used = [...new Set(m)].sort();
  const need = masksNeeded(pitch);
  const lw = Math.max(4, (pitch / 2) * K);
  const H = 196 + used.length * 58 - 8;
  const px = (nm) => LX + nm * K;

  const cycle = (i) => setMasks((old) => old.map((v, j) => (j === i ? (v + 1) % 3 : v)));
  const setP = (p) => setPitch(Math.round(Math.min(PITCH_MAX, Math.max(PITCH_MIN, p))));

  return (
    <FigureFrame
      title="Too dense for one mask? Split it."
      kind="interactive"
      hint="Drag the orange pitch handle to squeeze the lines together. Click a line to move it to another mask, and clear every red conflict."
      caption={`One 193 nm immersion exposure prints lines no closer than ${SINGLE_PITCH} nm apart (ASML's 38 nm half-pitch). Give alternate lines to two masks and each mask sees twice the pitch. Below ${SINGLE_PITCH / 2} nm even that fails, because three neighbours are all too close: a third mask, or EUV, is needed.`}
      illustrative="a regular row of equal lines. Real layers have wires of many shapes, and the tightest workable pitch also depends on overlay between the exposures."
      description={`A row of ${xs.length} lines at a ${pitch} nm pitch across a ${WINDOW_NM} nm window. Masks in use: ${used.map((u) => MASK_NAMES[u]).join(', ')}. ${used.map((u) => `Mask ${MASK_NAMES[u]}: tightest pitch ${fmt(maskPitch(xs, m, u))}`).join('; ')}. ${bad.length} pair${bad.length === 1 ? '' : 's'} of lines on the same mask are closer than ${SINGLE_PITCH} nm. At this pitch at least ${need} mask${need > 1 ? 's are' : ' is'} needed.`}
      controls={
        <>
          <Readout label="Pitch" value={`${pitch} nm`} />
          <Readout label="Fewest masks" value={`${need}`} tone={need === 1 ? 'good' : undefined} />
          <Readout label="Masks in use" value={`${masksInUse(m)}`} />
          <Readout label="Conflicts" value={`${bad.length}`} tone={bad.length ? 'bad' : 'good'} />
          <Button onClick={() => setMasks(alternate(MAX_LINES, 1))}>All on one mask</Button>
          <Button onClick={() => setMasks(alternate(MAX_LINES, 2))}>Alternate A, B</Button>
          <Button onClick={() => setMasks(alternate(MAX_LINES, 3))}>Alternate A, B, C</Button>
        </>
      }
    >
      <div ref={boxRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${VW} ${H}`} style={{ maxWidth: 640, margin: '0 auto', display: 'block', userSelect: 'none' }} role="group" aria-label="Lines and the masks that print them">
        <text x={8} y={18} fontSize={13 * z} fontWeight="700" fill={ui.ink}>Wanted on the wafer</text>
        {z === 1 && <text x={VW - 8} y={18} fontSize={11.5 * z} textAnchor="end" fill={ui.ink2}>click a line to change its mask</text>}
        {/* conflicts: same-mask lines too close, drawn as red arcs */}
        {bad.map(([i, j]) => {
          const a = px(xs[i]) + lw / 2;
          const b = px(xs[j]) + lw / 2;
          const h = 10 + (j - i) * 6;
          return <path key={`${i}-${j}`} d={`M${a},${ROW_Y - 2} Q${(a + b) / 2},${ROW_Y - 2 - 2 * h} ${b},${ROW_Y - 2}`} fill="none" stroke={ui.bad} strokeWidth="2" />;
        })}
        {xs.map((x, i) => (
          <g key={i} role="button" tabIndex={0} aria-label={`Line ${i + 1}, on mask ${MASK_NAMES[m[i]]}`} style={{ cursor: 'pointer' }}
            onClick={() => cycle(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(i); } }}>
            <rect x={px(x) - 4} y={ROW_Y - 4} width={lw + 8} height={ROW_H + 8} fill="transparent" />
            <rect x={px(x)} y={ROW_Y} width={lw} height={ROW_H} fill={COLORS[m[i]]} stroke={bad.some(([a, b]) => a === i || b === i) ? ui.bad : 'none'} strokeWidth="2" />
            {lw >= 9 && <text x={px(x) + lw / 2} y={ROW_Y + ROW_H / 2 + 4} textAnchor="middle" fontSize={11 * z} fontWeight="700" fill="#fff">{MASK_NAMES[m[i]]}</text>}
          </g>
        ))}
        {/* the pitch, dragged at the second line; and the 76 nm single-exposure ruler beneath */}
        <line x1={px(0)} x2={px(pitch)} y1={ROW_Y + ROW_H + 16} y2={ROW_Y + ROW_H + 16} stroke={ui.accent} strokeWidth="2" />
        <line x1={px(0)} x2={px(0)} y1={ROW_Y + ROW_H + 10} y2={ROW_Y + ROW_H + 22} stroke={ui.accent} strokeWidth="2" />
        <DragHandle svgRef={svgRef} x={px(pitch)} y={ROW_Y + ROW_H + 16} axis="x" label="Pitch" valueText={`${pitch} nanometres`}
          onDrag={(p) => setP((p.x - LX) / K)} onStep={(d, big) => setP(pitch + d * (big ? 10 : 1))} />
        <text x={px(pitch) + 16} y={ROW_Y + ROW_H + 20} fontSize={12 * z} fontWeight="700" fill={ui.accent}>pitch {pitch} nm</text>
        <rect x={px(0)} y={ROW_Y + ROW_H + 30} width={SINGLE_PITCH * K} height={6} fill={ui.ink2} />
        <text x={px(SINGLE_PITCH) + 6} y={ROW_Y + ROW_H + 37} fontSize={11.5 * z} fill={ui.ink2}>{SINGLE_PITCH} nm: finest pitch of one exposure</text>

        {used.map((u, k) => {
          const y = 196 + k * 58;
          const mp = maskPitch(xs, m, u);
          const ok = !(mp < SINGLE_PITCH);
          return (
            <g key={u}>
              <text x={8} y={y} fontSize={12.5 * z} fontWeight="700" fill={COLORS[u]}>Mask {MASK_NAMES[u]}</text>
              <text x={8 + 64 * z} y={y} fontSize={12 * z} fill={ok ? ui.ok : ui.bad} fontWeight="600">
                {ok ? `lines ${fmt(mp)} apart: prints` : `lines ${fmt(mp)} apart: too close (< ${SINGLE_PITCH})`}
              </text>
              <rect x={LX - 4} y={y + 6} width={WINDOW_NM * K + lw + 8} height={34} fill={ok ? '#eef5ee' : '#f8e3e3'} />
              {xs.map((x, i) => (m[i] === u ? <rect key={i} x={px(x)} y={y + 10} width={lw} height={26} fill={COLORS[u]} /> : null))}
            </g>
          );
        })}
      </svg>
      </div>
    </FigureFrame>
  );
}
