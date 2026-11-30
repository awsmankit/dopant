import { useRef } from 'react';
import { DragHandle } from '../figures/kit/drag.jsx';
import { useNarrow } from '../figures/ai/useNarrow.js';
import { WEEKS_PER_MONTH, hoursForWeeks, monthLabel } from './schedule.js';

// A Gantt chart of the plan, one row per part (parts already done show "done"). The learner drags the finish line: the chart works out how many hours a
// week that finish date needs, and every bar re-flows. Arrow keys on the handle do the same.

const INK = '#2e1f14';
const INK2 = '#6a4a33';
const GRID = '#e6cfa4';
const ACCENT = '#d9621f';
export const MIN_HPW = 5;
export const MAX_HPW = 40;

export default function Timeline({ tracks, schedule, hoursPerWeek, onHours, start, onPick }) {
  const svgRef = useRef(null);
  const narrow = useNarrow(640);
  const W = narrow ? 420 : 920;
  const L = narrow ? 124 : 168;
  const R = narrow ? 22 : 24;
  const ROW = narrow ? 30 : 32;
  const TOP = 30;
  const fs = narrow ? 12.5 : 13.5;

  // The axis length depends only on the plan (not on the pace), so it holds still while dragging.
  const maxWeeks = schedule.totalHours / MIN_HPW;
  const months = maxWeeks / WEEKS_PER_MONTH;
  const step = (months <= 5 ? 1 : months <= 10 ? 2 : months <= 18 ? 3 : 6) * (narrow ? 2 : 1);
  const axisMonths = Math.max(step, Math.ceil(maxWeeks / WEEKS_PER_MONTH / step) * step);
  const x = (weeks) => L + ((W - L - R) * weeks) / (axisMonths * WEEKS_PER_MONTH);
  const weeksAt = (px) => ((px - L) / (W - L - R)) * axisMonths * WEEKS_PER_MONTH;

  const rowsById = Object.fromEntries(schedule.rows.map((r) => [r.id, r]));
  const shown = tracks.filter((t) => rowsById[t.id]);
  const H = TOP + shown.length * ROW + 46;
  const finish = schedule.totalWeeks;
  const fx = x(finish);

  const ticks = [];
  for (let m = 0; m <= axisMonths; m += step / 2) ticks.push(m);

  return (
    <svg
      ref={svgRef}
      className="rm-timeline"
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label={`Timeline of the plan. At ${hoursPerWeek} hours a week you finish in ${monthLabel(start, finish)}. Drag the finish line to change it.`}
    >
      {ticks.map((m) => (
        <g key={m}>
          <line x1={x(m * WEEKS_PER_MONTH)} x2={x(m * WEEKS_PER_MONTH)} y1={TOP - 8} y2={H - 40} stroke={GRID} strokeWidth={m % step === 0 ? 1.4 : 0.8} />
          {m % step === 0 && (
            <text x={x(m * WEEKS_PER_MONTH)} y={TOP - 14} textAnchor={m === axisMonths ? 'end' : m === 0 ? 'start' : 'middle'} fontSize={fs - 2} fill={INK2}>
              {m === 0 ? 'now' : `${m} mo`}
            </text>
          )}
        </g>
      ))}

      {shown.map((t, i) => {
        const y = TOP + i * ROW;
        const r = rowsById[t.id];
        return (
          <g key={t.id} className="rm-tl-row" onClick={() => onPick(t.id)} style={{ cursor: 'pointer' }}>
            <text x={L - 10} y={y + ROW / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={INK}>
              <tspan fill={t.color} fontFamily="var(--mono)">{t.n} </tspan>
              {t.short}
            </text>
            {r.done ? (
              <text x={x(r.start) + 6} y={y + ROW / 2 + 4} fontSize={fs - 2} fontWeight="700" fill="#2a6b43">done</text>
            ) : (
              <>
                <rect
                  x={x(r.start)} y={y + 6} width={Math.max(3, x(r.end) - x(r.start))} height={ROW - 12} rx="5"
                  fill={t.color} opacity={r.branch ? 0.55 : 0.92}
                  stroke={r.branch ? INK : 'none'} strokeDasharray={r.branch ? '4 3' : undefined}
                  className="rm-tl-bar"
                />
                {!narrow && x(r.end) - x(r.start) > 64 && (
                  <text x={x(r.start) + 8} y={y + ROW / 2 + 4} fontSize={fs - 2} fontWeight="700" fill="#fff">
                    {Math.max(1, Math.round(r.end - r.start))} wk
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}

      {/* Finish line and its handle. */}
      <line x1={fx} x2={fx} y1={TOP - 6} y2={H - 40} stroke={ACCENT} strokeWidth="2.5" strokeDasharray="6 4" />
      <text
        x={Math.min(Math.max(fx, L + 70), W - R - 70)} y={H - 6}
        textAnchor="middle" fontSize={fs} fontWeight="800" fill={ACCENT}
      >
        Finish {monthLabel(start, finish)}
      </text>
      <DragHandle
        svgRef={svgRef}
        x={fx}
        y={H - 34}
        axis="x"
        label="Finish date. Drag later for fewer hours a week, earlier for more."
        valueText={`Finish ${monthLabel(start, finish)} at ${hoursPerWeek} hours a week`}
        onDrag={({ x: px }) => onHours(hoursForWeeks(schedule.totalHours, weeksAt(px), MIN_HPW, MAX_HPW))}
        onStep={(dir, big) => onHours(Math.min(MAX_HPW, Math.max(MIN_HPW, hoursPerWeek - dir * (big ? 2 : 0.5))))}
      >
        <rect x="-12" y="-11" width="24" height="22" rx="6" fill={ACCENT} stroke="#fff" strokeWidth="2" />
        <path d="M-4 -5 l-4 5 l4 5 M4 -5 l4 5 l-4 5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </DragHandle>
    </svg>
  );
}
