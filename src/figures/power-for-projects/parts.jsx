// Small shared pieces for the "Power for projects" figures: a clickable SVG group that behaves like a
// button for keyboard users, a pill-shaped chip, and plot axes.
import { ui } from '../kit/theme.js';
import { Label } from '../electronics/schematic.jsx';

/** Any SVG part the learner can click: focusable, Enter/Space activate it, and it shows a pointer. */
export function Clickable({ onClick, label, pressed, role = 'button', children }) {
  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };
  const aria = role === 'radio' ? { 'aria-checked': !!pressed } : pressed == null ? {} : { 'aria-pressed': !!pressed };
  return (
    <g role={role} tabIndex={0} aria-label={label} onClick={onClick} onKeyDown={onKeyDown} style={{ cursor: 'pointer' }} className="fk-drag" {...aria}>
      {children}
    </g>
  );
}

/** A rounded pill with a text label, used for picking an option on the drawing itself. */
export function Chip({ x, y, w, h = 28, text, active, onClick, label, role = 'radio', size = 12 }) {
  return (
    <Clickable onClick={onClick} label={label ?? text} pressed={active} role={role}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={active ? ui.accent : ui.paper} stroke={active ? ui.accent : ui.ink2} strokeWidth="1.5" />
      <Label x={x + w / 2} y={y + h / 2 + size * 0.36} anchor="middle" size={size} color={active ? '#fff' : ui.ink} weight={700} stroke={active ? ui.accent : ui.paper}>
        {text}
      </Label>
    </Clickable>
  );
}

/** Horizontal and vertical axes with ticks for a plot area. */
export function Axes({ x, y, xTicks, yTicks, fmtX = (v) => v, fmtY = (v) => v, xLabel, yLabel, yRight, grid = true }) {
  const [x0, x1] = x.range;
  const [y0, y1] = y.range; // y0 is the bottom
  return (
    <g>
      {grid &&
        yTicks.map((v) => <line key={`gy${v}`} x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={ui.grid} strokeWidth="1" />)}
      {grid &&
        xTicks.map((v) => <line key={`gx${v}`} x1={x(v)} x2={x(v)} y1={y0} y2={y1} stroke={ui.grid} strokeWidth="1" />)}
      <line x1={x0} x2={x1} y1={y0} y2={y0} stroke={ui.ink2} strokeWidth="1.4" />
      <line x1={x0} x2={x0} y1={y0} y2={y1} stroke={ui.ink2} strokeWidth="1.4" />
      {xTicks.map((v) => (
        <Label key={`tx${v}`} x={x(v)} y={y0 + 17} anchor="middle" size={11}>
          {fmtX(v)}
        </Label>
      ))}
      {yTicks.map((v) => (
        <Label key={`ty${v}`} x={x0 - 6} y={y(v) + 4} anchor="end" size={11}>
          {fmtY(v)}
        </Label>
      ))}
      {xLabel && (
        <Label x={(x0 + x1) / 2} y={y0 + 36} anchor="middle" size={12} color={ui.ink}>
          {xLabel}
        </Label>
      )}
      {yLabel && (
        <Label x={x0} y={y1 - 10} anchor="start" size={12} color={ui.ink}>
          {yLabel}
        </Label>
      )}
      {yRight}
    </g>
  );
}
