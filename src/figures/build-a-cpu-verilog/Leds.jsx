import { ui } from '../kit/theme.js';
import { MONO } from './cpuStyle.js';

/** Eight LEDs showing the bits of `value`, bit 7 on the left. */
export function Leds({ x, y, value, r = 7, gap = 18, label = true, fs = 10 }) {
  return (
    <g>
      {Array.from({ length: 8 }, (_, i) => {
        const bit = 7 - i;
        const on = (value >>> bit) & 1;
        const cx = x + i * gap;
        return (
          <g key={bit}>
            {on ? <circle cx={cx} cy={y} r={r + 4} fill={ui.accentSoft} opacity="0.35" /> : null}
            <circle cx={cx} cy={y} r={r} fill={on ? ui.accent : '#e9dcc4'} stroke={on ? '#a8410f' : ui.ink2} strokeWidth="1.2" />
            {label && (
              <text x={cx} y={y + r + fs + 1} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} fontFamily={MONO}>
                {on}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
