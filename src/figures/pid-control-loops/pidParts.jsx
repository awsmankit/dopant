// Shared drawing pieces for the PID figures: time plots, a drive strip and the draggable gain bars.
// Everything is in viewBox units; the maths lives in pidModel.js.
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { Label } from '../electronics/schematic.jsx';

/** Horizontal grid with labels on the left, and a title in the top-left corner of the panel. */
export function Panel({ xs, ys, ticks, title, unit = '', id }) {
  const [x0, x1] = xs.range;
  const [y0, y1] = ys.range;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <rect x={x0} y={Math.min(y0, y1)} width={x1 - x0} height={Math.abs(y0 - y1)} />
        </clipPath>
      </defs>
      <rect x={x0} y={Math.min(y0, y1)} width={x1 - x0} height={Math.abs(y0 - y1)} fill="#fff8ec" stroke={ui.grid} />
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
          <Label x={x0 - 6} y={ys(v) + 4} anchor="end" size={12}>{`${v}${unit}`}</Label>
        </g>
      ))}
      {title && (
        <Label x={x0 + 6} y={Math.min(y0, y1) + 15} size={12.5} color={ui.ink} weight={700}>{title}</Label>
      )}
    </g>
  );
}

/** Time ticks and the axis title under the bottom panel. */
export function TimeAxis({ xs, y, ticks, title = 'time (s)' }) {
  const [x0, x1] = xs.range;
  return (
    <g>
      {ticks.map((t) => (
        <Label key={t} x={xs(t)} y={y + 16} anchor="middle" size={12}>{t}</Label>
      ))}
      <Label x={(x0 + x1) / 2} y={y + 34} anchor="middle" size={12.5} color={ui.ink}>{title}</Label>
    </g>
  );
}

/**
 * A gain drawn as a vertical bar: the learner drags the top of the bar. `max` is the top of the track;
 * `step` is one arrow-key press (Shift: five).
 */
export function GainBar({ svgRef, x, y0, y1, max, value, onChange, name, color, step, fmt = (v) => `${v}`, unit }) {
  const ys = linear([0, max], [y0, y1]);
  const set = (v) => onChange(Math.round(Math.min(max, Math.max(0, v)) / step) * step);
  const ticks = [0, max / 2, max];
  return (
    <g>
      <Label x={x} y={y1 - 26} anchor="middle" size={14} color={color} weight={700}>{name}</Label>
      <rect x={x - 9} y={y1} width={18} height={y0 - y1} rx="9" fill={ui.paper} stroke={ui.grid} />
      <rect x={x - 9} y={ys(value)} width={18} height={Math.max(0, y0 - ys(value))} rx="9" fill={color} opacity="0.75" />
      {ticks.map((v) => (
        <line key={v} x1={x + 11} x2={x + 16} y1={ys(v)} y2={ys(v)} stroke={ui.ink2} />
      ))}
      <Label x={x} y={y0 + 18} anchor="middle" size={12.5} color={ui.ink} weight={700}>{fmt(value)}</Label>
      {unit && <Label x={x} y={y0 + 32} anchor="middle" size={10.5}>{unit}</Label>}
      <DragHandle
        svgRef={svgRef}
        x={x}
        y={ys(value)}
        axis="y"
        label={`${name} gain`}
        valueText={`${name} = ${fmt(value)}`}
        onDrag={({ y }) => set(ys.invert(y))}
        onStep={(dir, big) => set(value + dir * step * (big ? 5 : 1))}
      >
        <rect x={-14} y={-7} width={28} height={14} rx="7" fill={color} stroke="#fff" strokeWidth="2" className="fk-drag__halo" />
        <line x1={-6} x2={6} y1={-2} y2={-2} stroke="#fff" strokeWidth="1.5" />
        <line x1={-6} x2={6} y1={2} y2={2} stroke="#fff" strokeWidth="1.5" />
      </DragHandle>
    </g>
  );
}
