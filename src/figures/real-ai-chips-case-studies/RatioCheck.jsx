import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { RATIOS, USER_SPEEDUP, fmtRatio, ratio } from './chipsModel.js';
import { RacStyle } from './chipParts.jsx';
import { useNarrow } from './useNarrow.js';

// Aha: each headline ratio compares a chosen pair of quantities. Changing what the H100 side counts moves
// the ratio, and none of them is the speed-up a user sees, which the same slides put at 5× to 20×.

const LANE = 24;
const H = 44 + (RATIOS.length + 1) * LANE;
const COLORS = ['#2457b5', '#2a6b43', '#8e1f6b', '#d9621f'];

export default function RatioCheck() {
  const [pick, setPick] = useState(() => Object.fromEntries(RATIOS.map((r) => [r.id, 0])));
  const narrow = useNarrow();
  const W = narrow ? 340 : 560;
  const xs = log10([1, 10000], [24, W - 24]);
  const cycle = (id, count) => setPick((p) => ({ ...p, [id]: (p[id] + 1) % count }));

  return (
    <FigureFrame
      title="Translate a marketing ratio"
      kind="interactive"
      hint="Click the dashed H100 value in a row to change what the H100 side counts, and watch that row’s dot move."
      caption="Every ratio is “this, against that”; dashed rings mark the slide’s own figures. The memory-bandwidth ratio sets on-chip SRAM against off-chip HBM, and none of these ratios is the speed-up that users saw."
      illustrative="WSE-3 figures and the slide’s ratios are from Cerebras’s Hot Chips 2024 slides; H100 figures from its whitepaper (2022) and datasheet (2023). The user speed-ups (Llama 3.1 70B) are vendor-presented results the slides credit to Artificial Analysis."
      description={`${RATIOS.map((r) => `${r.label}: ${r.wse3Text} against ${r.options[pick[r.id]].text} = ${fmtRatio(ratio(r, pick[r.id]))} times (slide: ${r.slide.toLocaleString('en-GB')} times)`).join('; ')}. User-visible speed-up in the same slides: ${USER_SPEEDUP.low} to ${USER_SPEEDUP.high} times.`}
    >
      <RacStyle />
      <div className="rac-wrap">
        {RATIOS.map((r, i) => {
          const o = r.options[pick[r.id]];
          const v = ratio(r, pick[r.id]);
          return (
            <div key={r.id} className="rac-ratio" style={{ borderLeft: `5px solid ${COLORS[i]}` }}>
              <span className="rac-ratio__label">{r.label}</span>
              <span className="rac-ratio__num" aria-live="polite">{fmtRatio(v)}×</span>
              <span className="rac-ratio__line">
                WSE-3 {r.wse3Text} ÷ H100{' '}
                {r.options.length > 1 ? (
                  <button type="button" className="rac-opt" onClick={() => cycle(r.id, r.options.length)} aria-label={`H100 side: ${o.text}. Click to count something else`}>
                    {o.text}
                  </button>
                ) : (
                  <strong>{o.text}</strong>
                )}
                <br />
                <span style={{ color: ui.ink2 }}>Slide: {r.slide.toLocaleString('en-GB')}×. {o.why}</span>
              </span>
            </div>
          );
        })}
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The ratios on one log scale, beside the user-visible speed-up">
          <rect x={xs(USER_SPEEDUP.low)} y="8" width={xs(USER_SPEEDUP.high) - xs(USER_SPEEDUP.low)} height={H - 34} fill={ui.ok} opacity="0.14" />
          {[1, 10, 100, 1000, 10000].map((t) => (
            <g key={t}>
              <line x1={xs(t)} x2={xs(t)} y1="8" y2={H - 26} stroke={ui.grid} />
              <text x={xs(t)} y={H - 10} textAnchor="middle" fontSize="12" fill={ui.ink2}>{t.toLocaleString('en-GB')}×</text>
            </g>
          ))}
          <text x={xs(USER_SPEEDUP.high) + 6} y={22 + RATIOS.length * LANE} fontSize="12.5" fontWeight="700" fill={ui.ok}>
            users saw {USER_SPEEDUP.low}× to {USER_SPEEDUP.high}× faster
          </text>
          {RATIOS.map((r, i) => {
            const v = ratio(r, pick[r.id]);
            const x = xs(v);
            const y = 22 + i * LANE;
            const left = x > W - (narrow ? 150 : 200) || xs(r.slide) > x + 8;
            return (
              <g key={r.id}>
                <circle cx={xs(r.slide)} cy={y} r="5" fill="none" stroke={COLORS[i]} strokeWidth="1.5" strokeDasharray="2 2" />
                <circle cx={x} cy={y} r="6.5" fill={COLORS[i]} style={{ transition: 'cx 0.3s ease' }} />
                <text x={x + (left ? -12 : 12)} y={y + 4} textAnchor={left ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={COLORS[i]}>
                  {r.label.toLowerCase()} {fmtRatio(v)}×
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
