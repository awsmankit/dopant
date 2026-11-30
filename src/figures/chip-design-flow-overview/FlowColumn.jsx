import { ui } from '../kit/theme.js';
import { FLOW } from './flowModel.js';
import { COL, TONES, pressable } from './flowLayout.js';

// The flow drawn as one column of boxes, grouped into front end, back end, sign-off and after tape-out.
// Shared by the flow, failure and late-bug figures so the learner sees the same map each time.

/** Renders the column. `toneOf(id)` picks a tone; `onPick(id)` makes boxes clickable. */
export function FlowColumn({ layout, toneOf, onPick, labelOf }) {
  const { pos, headers, H } = layout;
  const tapeY = headers.find((h) => h.id === 'after').y - 2;
  return (
    <g>
      {/* spine: the direction of the flow */}
      <line x1={10} x2={10} y1={COL.TOP + 8} y2={H - 10} stroke={ui.ink2} strokeWidth="1.5" opacity="0.5" />
      <path d={`M5 ${H - 16} L10 ${H - 6} L15 ${H - 16}`} fill="none" stroke={ui.ink2} strokeWidth="1.5" opacity="0.5" />
      {headers.map((h) => (
        <text key={h.id} x={COL.BX} y={h.y + 14} fontSize="11.5" fontWeight="800" fill={h.id === 'after' ? ui.bad : ui.ink2} letterSpacing="0.3">
          {h.name.toUpperCase()}
        </text>
      ))}
      <line x1={2} x2={COL.W - 2} y1={tapeY} y2={tapeY} stroke={ui.accent} strokeWidth="2.5" strokeDasharray="6 4" />
      {FLOW.map((s) => {
        const t = TONES[toneOf(s.id)] ?? TONES.normal;
        const y = pos[s.id];
        const box = (
          <>
            <rect x={COL.BX} y={y + 1.5} width={COL.BW} height={COL.RH - 4} rx="5" fill={t.fill} stroke={t.stroke} strokeWidth={t === TONES.normal || t === TONES.dim ? 1.2 : 2} />
            <text x={COL.BX + 9} y={y + COL.RH / 2 + 4} fontSize="12.5" fontWeight="600" fill={t.text}>
              {labelOf ? labelOf(s) : s.name}
            </text>
          </>
        );
        return onPick ? (
          <g key={s.id} {...pressable(() => onPick(s.id), `${s.name}`, toneOf(s.id) === 'active')} className="cdf-box">
            {box}
          </g>
        ) : (
          <g key={s.id}>{box}</g>
        );
      })}
    </g>
  );
}

/** Side-by-side drawing and panel on wide screens, stacked on phones. */
export function SplitStage({ drawing, panel, drawingMax = 380 }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: `1 1 280px`, maxWidth: drawingMax, minWidth: 0 }}>{drawing}</div>
      <div style={{ flex: '1 1 240px', minWidth: 0 }}>{panel}</div>
    </div>
  );
}
