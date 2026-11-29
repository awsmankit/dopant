import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useNarrow } from './useNarrow.js';
import { GRADE_ROWS, snap, zoneAt } from './datasheetModel.js';

// Three rulers from the ATmega328P datasheet, each split by the datasheet's own limits. The learner drags
// a value along each ruler and sees which kind of number it is up against: a recommended range, a test
// condition, an absolute maximum, or a typical value that is not a promise.

const TONE = { ok: ui.ok, warn: '#b38600', bad: ui.bad, grey: '#8a7a68' };
const ROW_H = 116;
const H = GRADE_ROWS.length * ROW_H + 8;
const BAR_H = 26;

// The zone's label if it fits in `w` viewBox units, else its short name, else nothing.
const zoneText = (z, w) => [z.label, z.short].find((t) => t && w > t.length * 6.8 + 6) ?? null;
const fmt = (row, v) => `${row.step < 1 ? v.toFixed(1) : v} ${row.unit}`;

export default function SpecGrades() {
  const svgRef = useRef(null);
  const [boxRef, narrow] = useNarrow();
  // Wide and narrow (phone) layouts: the narrow one keeps the text readable instead of shrinking it.
  const W = narrow ? 340 : 560;
  const L = narrow ? 12 : 24;
  const R = W - L;
  const [values, setValues] = useState(() => Object.fromEntries(GRADE_ROWS.map((r) => [r.id, r.start])));
  const [active, setActive] = useState(GRADE_ROWS[0].id);

  const set = (row, v) => {
    setValues((s) => ({ ...s, [row.id]: snap(row, v) }));
    setActive(row.id);
  };
  const activeRow = GRADE_ROWS.find((r) => r.id === active);
  const activeZone = zoneAt(activeRow, values[active]);

  return (
    <FigureFrame
      title="Limits, conditions and promises"
      kind="interactive"
      hint="Drag the orange dots along each scale and watch which kind of number you run into."
      caption="Only the green zones are design territory. The absolute maximum is a cliff edge, not a target, and a typical value is not a promise: budget with the maximum."
      description={GRADE_ROWS.map((r) => `${r.name}: ${fmt(r, values[r.id])}, ${zoneAt(r, values[r.id]).title}.`).join(' ') + ' Numbers from the ATmega328P datasheet (Microchip DS40002061B).'}
      controls={<Button onClick={() => setValues(Object.fromEntries(GRADE_ROWS.map((r) => [r.id, r.start])))}>Reset</Button>}
    >
      <div ref={boxRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three rulers: supply voltage, pin current and supply-current budget">
        {GRADE_ROWS.map((row, i) => {
          const y0 = i * ROW_H + 6;
          const xs = linear([row.min, row.max], [L, R]);
          const v = values[row.id];
          const zone = zoneAt(row, v);
          const barY = y0 + 30;
          return (
            <g key={row.id}>
              <text x={L} y={y0 + 18} fontSize="15" fontWeight="800" fill={ui.ink}>{narrow ? row.shortName ?? row.name : row.name} <tspan fontWeight="600" fill={ui.ink2}>({row.unit})</tspan></text>
              {row.zones.map((z) => {
                const w = xs(z.to) - xs(z.from);
                const on = z === zone;
                return (
                  <g key={z.from}>
                    <rect x={xs(z.from)} y={barY} width={w} height={BAR_H} fill={TONE[z.tone]} opacity={on ? 0.42 : 0.16} />
                    {zoneText(z, w) && (
                      <text x={xs(z.from) + w / 2} y={barY + 17.5} textAnchor="middle" fontSize="12.5" fontWeight={on ? 800 : 600} fill={ui.ink}>{zoneText(z, w)}</text>
                    )}
                  </g>
                );
              })}
              <rect x={L} y={barY} width={R - L} height={BAR_H} fill="none" stroke={ui.ink2} strokeWidth="1" />
              {row.ticks.map((t) => (
                <g key={t}>
                  <line x1={xs(t)} x2={xs(t)} y1={barY + BAR_H} y2={barY + BAR_H + 5} stroke={ui.ink2} />
                  {!row.marks?.some((m) => Math.abs(xs(m.v) - xs(t)) < 28) && (
                    <text x={xs(t)} y={barY + BAR_H + 19} textAnchor="middle" fontSize="12.5" fill={ui.ink2}>{t}</text>
                  )}
                </g>
              ))}
              {row.marks?.map((m) => (
                <g key={m.v}>
                  <line x1={xs(m.v)} x2={xs(m.v)} y1={barY - 3} y2={barY + BAR_H + 5} stroke={ui.ink} strokeWidth="2" />
                  <text x={xs(m.v)} y={barY + BAR_H + 19} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.ink}>{m.label}</text>
                </g>
              ))}
              <text x={L} y={y0 + 98} fontSize="13.5" fontWeight="800" fill={TONE[zone.tone]}>
                {fmt(row, v)} · {narrow ? zone.short : zone.title}
              </text>
              <DragHandle
                svgRef={svgRef}
                x={xs(v)}
                y={barY + BAR_H / 2}
                axis="x"
                label={row.name}
                valueText={`${fmt(row, v)}, ${zone.title}`}
                onDrag={({ x }) => set(row, xs.invert(x))}
                onStep={(dir, big) => set(row, v + dir * row.step * (big ? 10 : row.step < 1 ? 1 : 2))}
              />
            </g>
          );
        })}
      </svg>
      </div>
      <div className="fk-panel" aria-live="polite" style={{ '--c': TONE[activeZone.tone] }}>
        <p className="fk-panel__title">{activeRow.name}: {fmt(activeRow, values[active])}</p>
        <p>{activeZone.text}</p>
        <p className="fk-panel__meta">From the ATmega328P datasheet (Microchip DS40002061B).</p>
      </div>
    </FigureFrame>
  );
}
