import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Slider } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { COND_ROWS } from './datasheetModel.js';

// Three rows from the Vishay TLHR5400 red LED datasheet (document 83012), each with the conditions
// printed beside it. The learner sets their own circuit (LED current and air temperature) and each row
// says whether its number applies as printed. Clicking a row explains it.

const TONE = { ok: ui.ok, warn: '#b38600', bad: ui.bad };
const ROW_H = 92;
const TOP = 40;

export default function LedConditions() {
  const [boxRef, narrow] = useNarrow();
  const W = narrow ? 360 : 560;
  const L = narrow ? 10 : 16;
  const H = TOP + COND_ROWS.length * ROW_H + 6;
  const [i, setI] = useState(20);
  const [t, setT] = useState(25);
  const [sel, setSel] = useState(0);
  const results = COND_ROWS.map((r) => r.check(i, t));
  const row = COND_ROWS[sel];
  const res = results[sel];

  return (
    <FigureFrame
      title="Every number comes with its conditions"
      kind="interactive"
      hint="Set your LED's current and the air temperature, and watch which rows still apply. Click a row to read why."
      caption="A row applies only when your circuit matches the conditions printed beside it. Change the current or the temperature and most of the numbers stop being promises."
      description={`Three rows of the Vishay TLHR5400 red LED datasheet: ${COND_ROWS.map((r, k) => `${r.name}, ${r.value}, conditions ${r.cond}: ${results[k].short}`).join('; ')}. Your circuit: ${i} mA in air at ${t} °C.`}
      controls={
        <>
          <Slider label="Your LED current" value={i} min={0} max={40} step={1} unit="mA" onChange={setI} />
          <Slider label="Air temperature" value={t} min={-40} max={100} step={5} unit="°C" onChange={setT} />
        </>
      }
    >
      <div ref={boxRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three datasheet rows and whether each applies to your circuit">
          <text x={L} y={18} fontSize="14" fontWeight="800" fill={ui.ink}>Vishay TLHR5400 red LED</text>
          <text x={L} y={34} fontSize="12" fill={ui.ink2}>{narrow ? 'Tables: 25 °C unless a row says otherwise' : 'Both tables: Tamb = 25 °C unless a row says otherwise'}</text>
          {COND_ROWS.map((r, k) => {
            const y0 = TOP + k * ROW_H + 6;
            const on = k === sel;
            const c = TONE[results[k].tone];
            const chipW = results[k].short.length * 7 + 18;
            return (
              <g
                key={r.id}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`${r.name}, ${r.value}, conditions ${r.cond}: ${results[k].short}`}
                onClick={() => setSel(k)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSel(k);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={L - 6} y={y0} width={W - 2 * L + 12} height={ROW_H - 8} rx="6" fill={on ? '#fff' : ui.paper} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2 : 1} />
                <rect x={L - 6} y={y0} width="6" height={ROW_H - 8} rx="3" fill={c} />
                <text x={L + 8} y={y0 + 22} fontSize="14" fontWeight="800" fill={ui.ink}>{narrow ? r.shortName ?? r.name : r.name}</text>
                <text x={L + 8} y={y0 + 44} fontSize="14" fontWeight="700" fill={ui.ink}>
                  {r.value} <tspan fontWeight="400" fill={ui.ink2} fontSize="12.5">({r.kind})</tspan>
                </text>
                <text x={L + 8} y={y0 + 66} fontSize="13" fill={ui.ink2}>
                  conditions: <tspan fontWeight="800" fill={ui.blue}>{r.cond}</tspan>
                </text>
                {!narrow && (
                  <g>
                    <rect x={W - L - chipW} y={y0 + 10} width={chipW} height="24" rx="12" fill={c} opacity="0.16" />
                    <text x={W - L - chipW / 2} y={y0 + 26.5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={c}>{results[k].short}</text>
                  </g>
                )}
                {narrow && (
                  <text x={W - L} y={y0 + 22} textAnchor="end" fontSize="12" fontWeight="800" fill={c}>{results[k].short}</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite" style={{ '--c': TONE[res.tone] }}>
        <p className="fk-panel__title">{row.name}: {row.value}, at {row.cond}</p>
        <p>{res.text}</p>
        <p className="fk-panel__meta">From the Vishay TLHR540x datasheet, document 83012, Rev 2.7 (2024).</p>
      </div>
    </FigureFrame>
  );
}
