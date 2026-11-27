import { ui } from '../kit/theme.js';
import { Hot } from './ExplorableDoc.jsx';
import { PINS, dipPosition } from './atmega328pPins.js';

// The ATmega328P 28-pin DIP drawn from above, pin 1 at the top-left beside the notch. Each pin is a
// <Hot id="pin-N">. `label(p, { side, y, x })` draws the text beside a pin (x is the pin's outer end),
// `style(p)` returns { fill, stroke, text } for the pin stub and number.
export default function DipChip({ cx = 300, top = 30, pitch = 26, bodyW = 96, stub = 22, labelW = 150, label, style, title = 'ATmega328P' }) {
  const h = pitch * 14 + 8;
  const left = cx - bodyW / 2;
  const right = cx + bodyW / 2;
  const yOf = (row) => top + 4 + pitch / 2 + row * pitch;
  return (
    <g>
      <rect x={left} y={top} width={bodyW} height={h} rx="6" fill="#2b2b2e" />
      <path d={`M${cx - 12},${top} A12,12 0 0 0 ${cx + 12},${top}`} fill="#fffaf0" />
      <circle cx={left + 14} cy={top + 18} r="4" fill="#55555a" />
      <text x={cx} y={top + h / 2} textAnchor="middle" fontSize="13" fontWeight="800" fill="#e6e6e6" transform={`rotate(-90 ${cx} ${top + h / 2})`}>
        {title}
      </text>
      {PINS.map((p) => {
        const { side, row } = dipPosition(p.n);
        const y = yOf(row);
        const x0 = side === 'L' ? left - stub : right;
        const outer = side === 'L' ? left - stub : right + stub;
        const s = style?.(p) ?? {};
        return (
          <Hot key={p.n} id={`pin-${p.n}`} label={`Pin ${p.n}: ${p.name}${p.alt.length ? ` (${p.alt.join(', ')})` : ''}${p.arduino ? `, Arduino ${p.arduino}` : ''}`}>
            {({ lit }) => (
              <g>
                <rect x={side === 'L' ? outer - labelW : right} y={y - pitch / 2 + 1} width={labelW + stub} height={pitch - 2} fill={lit ? '#fde3cc' : 'transparent'} rx="4" />
                <rect x={x0} y={y - 5} width={stub} height="10" rx="2" fill={s.fill ?? '#c3c8cf'} stroke={lit ? ui.accent : s.stroke ?? '#8f949b'} strokeWidth={lit ? 2 : 1} />
                <text x={side === 'L' ? left + 6 : right - 6} y={y + 4} textAnchor={side === 'L' ? 'start' : 'end'} fontSize="10.5" fontWeight="700" fill={s.text ?? '#d8d8d8'}>
                  {p.n}
                </text>
                {label?.(p, { side, y, x: outer, lit })}
              </g>
            )}
          </Hot>
        );
      })}
    </g>
  );
}
