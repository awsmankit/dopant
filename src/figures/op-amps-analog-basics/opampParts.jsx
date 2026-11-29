// Drawing pieces shared by this chapter's figures: the op-amp triangle (inverting input on top, the
// standard way) and a terminal for an input or output.
import { ui } from '../kit/theme.js';
import { INK } from '../electronics/schematic.jsx';

/**
 * Op-amp triangle centred at (x, y). Pins: (−) at (x − 36, y − 16), (+) at (x − 36, y + 16),
 * output at (x + 36, y).
 */
export function OpAmp({ x, y, color = INK, fill = '#fffaf0' }) {
  return (
    <g stroke={color} strokeWidth="2.2" strokeLinejoin="round" fill="none">
      <path d={`M${x - 26},${y - 38} L${x - 26},${y + 38} L${x + 30},${y} Z`} fill={fill} />
      <path d={`M${x - 36},${y - 16} L${x - 26},${y - 16} M${x - 36},${y + 16} L${x - 26},${y + 16} M${x + 30},${y} L${x + 36},${y}`} />
      <path d={`M${x - 21},${y - 16} L${x - 13},${y - 16}`} strokeWidth="2" />
      <path d={`M${x - 21},${y + 16} L${x - 13},${y + 16} M${x - 17},${y + 12} L${x - 17},${y + 20}`} strokeWidth="2" />
    </g>
  );
}

/** An open-circle terminal where a signal enters or leaves. */
export function Terminal({ x, y, color = INK }) {
  return <circle cx={x} cy={y} r="4.5" fill={ui.paper} stroke={color} strokeWidth="2" />;
}
