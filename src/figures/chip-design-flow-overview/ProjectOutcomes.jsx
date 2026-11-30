import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { DESIGN_COST, OUTCOMES, costFrac, hundredGrid } from './flowModel.js';
import { SplitStage } from './FlowColumn.jsx';
import { pressable } from './flowLayout.js';

// Aha: most of a chip project's effort is checking, and even so most projects need another spin and
// finish late; the money for one design runs from tens of millions to over a billion dollars.

const W = 360;
const CELL = 22;
const GX = (W - 10 * CELL) / 2;
const GY = 50;
const AX0 = 24;
const AX1 = W - 20;
const CY = GY + 10 * CELL + 70;
const H = CY + 64;
const cx = (usd) => AX0 + costFrac(usd) * (AX1 - AX0);
const fmt = (usd) => (usd >= 1e9 ? `$${usd / 1e9} billion` : `$${usd / 1e6} million`);

export default function ProjectOutcomes() {
  const [view, setView] = useState('silicon');
  const [cost, setCost] = useState(null);
  const o = OUTCOMES.find((x) => x.id === view);
  const grid = hundredGrid(o.mark);
  const pct = o.unit === '% of time';
  const c = cost && DESIGN_COST.find((x) => x.id === cost);

  return (
    <FigureFrame
      title="Where the time and the money go"
      kind="interactive"
      hint="Click a tab above the grid to change what the hundred squares count, and click a cost band below it."
      caption="From a 2024 survey of 597 chip projects: most of the effort goes into checking, and still most projects need another spin and finish late. One chip design costs tens of millions of dollars, a flagship over a billion."
      illustrative="survey answers, not measurements; the two cost ranges are one report's estimates for 2021."
      description={`${o.name}: ${o.mark} ${pct ? '% of design engineers’ time is' : 'of 100 projects'} ${o.markLabel}, ${100 - o.mark} ${o.restLabel} (Siemens EDA and Wilson Research Group, 2024). Design cost (SIA and BCG, 2021): $20 million to $200 million for a derivative or simpler chip, over $1 billion for a flagship phone system-on-chip.`}
    >
      <SplitStage
        drawingMax={400}
        drawing={
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One hundred squares and a design-cost scale">
            {OUTCOMES.map((x, i) => {
              const on = x.id === view;
              const bx = 4 + i * 118;
              return (
                <g key={x.id} {...pressable(() => setView(x.id), x.name, on)}>
                  <rect x={bx} y={4} width={114} height={30} rx="15" fill={on ? ui.ink : ui.paper} stroke={ui.ink2} strokeWidth="1.4" />
                  <text x={bx + 57} y={23.5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>
                    {x.name}
                  </text>
                </g>
              );
            })}
            {grid.map((g, k) => {
              const x = GX + (k % 10) * CELL;
              const y = GY + Math.floor(k / 10) * CELL;
              const fill = g === 'mark' ? (view === 'silicon' ? ui.ok : ui.accent) : view === 'silicon' ? '#f3b9a0' : '#e9d6b4';
              return pct ? (
                <rect key={k} x={x + 2} y={y + 2} width={CELL - 4} height={CELL - 4} rx="2" fill={fill} />
              ) : (
                <circle key={k} cx={x + CELL / 2} cy={y + CELL / 2} r={CELL / 2 - 3} fill={fill} />
              );
            })}
            <text x={W / 2} y={GY + 10 * CELL + 20} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.ink}>
              {o.mark}
              {pct ? ' %' : ''} {o.markLabel} · {100 - o.mark}
              {pct ? ' %' : ''} {o.restLabel}
            </text>

            {/* design cost on a log axis */}
            <text x={AX0} y={CY - 14} fontSize="11.5" fontWeight="800" fill={ui.ink2}>COST TO DEVELOP ONE CHIP</text>
            <line x1={AX0} x2={AX1} y1={CY + 26} y2={CY + 26} stroke={ui.ink2} />
            {[1e7, 1e8, 1e9, 1e10].map((v) => (
              <g key={v}>
                <line x1={cx(v)} x2={cx(v)} y1={CY + 26} y2={CY + 31} stroke={ui.ink2} />
                <text x={cx(v)} y={CY + 44} textAnchor={v === 1e7 ? 'start' : v === 1e10 ? 'end' : 'middle'} fontSize="11" fill={ui.ink2}>
                  {v >= 1e9 ? `$${v / 1e9}B` : `$${v / 1e6}M`}
                </text>
              </g>
            ))}
            {DESIGN_COST.map((d) => {
              const on = d.id === cost;
              const x0 = cx(d.lo);
              const x1 = d.hi ? cx(d.hi) : AX1;
              const col = d.hi ? ui.blue : ui.bad;
              return (
                <g key={d.id} {...pressable(() => setCost(d.id), d.name, on)}>
                  <rect x={x0} y={CY} width={x1 - x0} height={22} rx="4" fill={col} opacity={on ? 1 : 0.6} stroke={on ? ui.ink : 'none'} strokeWidth="2" />
                  {!d.hi && <path d={`M${AX1 - 10} ${CY + 4} L${AX1 - 2} ${CY + 11} L${AX1 - 10} ${CY + 18}`} fill="none" stroke="#fff" strokeWidth="2" />}
                  <text x={(x0 + x1) / 2} y={CY + 15} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                    {d.hi ? 'simpler chip' : 'flagship'}
                  </text>
                </g>
              );
            })}
          </svg>
        }
        panel={
          <div aria-live="polite">
            <div className="fk-panel">
              <p className="fk-panel__title">{o.name}</p>
              {view === 'silicon' && (
                <p style={{ margin: '4px 0' }}>
                  Only <strong>14 of 100</strong> projects worked at first silicon. The rest needed at least one more spin (new masks and another fab trip). The most common cause was a
                  logic or functional flaw: a bug in the design itself.
                </p>
              )}
              {view === 'schedule' && (
                <p style={{ margin: '4px 0' }}>
                  <strong>75 of 100</strong> projects finished behind their original schedule. Historically the figure was about 66.
                </p>
              )}
              {view === 'time' && (
                <p style={{ margin: '4px 0' }}>
                  Design engineers, not only verification engineers, spent on average <strong>49 %</strong> of their time on verification and 51 % on design.
                </p>
              )}
              <p className="fk-panel__meta" style={{ margin: '4px 0 0' }}>Siemens EDA and Wilson Research Group study, 2024 (597 participants).</p>
            </div>
            <div className="fk-panel" style={{ marginTop: 8 }}>
              <p className="fk-panel__title">{c ? c.name : 'Click a cost band'}</p>
              {c && (
                <p style={{ margin: '4px 0' }}>
                  {c.hi ? `${fmt(c.lo)} to ${fmt(c.hi)} to develop: a chip that reuses much of an earlier design, or a simpler one on an older process.` : `Could well exceed ${fmt(c.lo)}, including the specialised blocks for audio, video and wireless.`}
                </p>
              )}
              <p className="fk-panel__meta" style={{ margin: '4px 0 0' }}>SIA and BCG report, 2021.</p>
            </div>
          </div>
        }
      />
    </FigureFrame>
  );
}
