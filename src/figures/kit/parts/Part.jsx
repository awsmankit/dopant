// Draw a part's artwork (see index.js) at true relative size, and the pieces Fritzing leaves to the app:
// jumper wires, bent component legs and meter probes, drawn in the same look.

/**
 * Place a part's artwork so that `anchor` (a point in its own units, e.g. a pin) lands on `at`.
 * `ppi` is the drawing's scale in viewBox units per inch; `flip` mirrors it left to right about the
 * anchor; `rotate` turns it (degrees) about the anchor.
 */
export function PartArt({ part, src, ppi, at = [0, 0], anchor = [0, 0], rotate = 0, flip = false, opacity, style, size }) {
  const k = ppi / (part.perInch ?? 1);
  const [w, h] = size ?? [part.width * k, part.height * k];
  const sx = size ? size[0] / part.width : k;
  const sy = size ? size[1] / part.height : k;
  return (
    <g transform={`translate(${at[0]} ${at[1]})${rotate ? ` rotate(${rotate})` : ''}${flip ? ' scale(-1 1)' : ''}`} opacity={opacity} style={style}>
      <image href={src ?? part.src} x={-anchor[0] * sx} y={-anchor[1] * sy} width={w} height={h} preserveAspectRatio="none" />
    </g>
  );
}

/**
 * A solid-core jumper wire along path `d`, in insulation colour `color`, with the bare ends shown at
 * `ends` (points where it goes into a hole). `w` is the insulation width in viewBox units.
 */
export function Jumper({ d, color, ends = [], w = 5, dim = false }) {
  return (
    <g opacity={dim ? 0.35 : 1}>
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth={w + 1.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#fff" strokeOpacity="0.38" strokeWidth={Math.max(0.8, w * 0.26)} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${-w * 0.14} ${-w * 0.16})`} />
      {ends.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={w * 0.62} fill="#4a4a4a" />
          <circle cx={x} cy={y} r={w * 0.36} fill="#c9ccd0" />
        </g>
      ))}
    </g>
  );
}

/** A bare tinned component leg (resistor or LED lead) along path `d`. */
export function Lead({ d, w = 2.6 }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#6f7378" strokeWidth={w + 0.9} />
      <path d={d} stroke="#a9adb2" strokeWidth={w} />
      <path d={d} stroke="#e4e6e8" strokeWidth={w * 0.32} transform={`translate(0 ${-w * 0.18})`} />
    </g>
  );
}

/**
 * A multimeter test probe whose tip touches (x, y), handle pointing down-right at `angle` degrees from
 * vertical, and its lead running to (toX, toY). `color` is 'red' or 'black'.
 */
export function Probe({ x, y, color, angle = -35, toX, toY, scale = 1 }) {
  const body = color === 'red' ? '#c8102e' : '#1f1f22';
  const shine = color === 'red' ? '#ff6b6b' : '#5a5d63';
  const rad = (angle * Math.PI) / 180;
  const len = 74 * scale;
  const endX = x - Math.sin(rad) * len;
  const endY = y + Math.cos(rad) * len;
  return (
    <g pointerEvents="none">
      <path d={`M${endX},${endY} C${endX + 30},${endY + 50} ${toX - 60},${toY - 10} ${toX},${toY}`} fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth={5.2 * scale} strokeLinecap="round" />
      <path d={`M${endX},${endY} C${endX + 30},${endY + 50} ${toX - 60},${toY - 10} ${toX},${toY}`} fill="none" stroke={body} strokeWidth={3.8 * scale} strokeLinecap="round" />
      <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
        {/* steel tip, finger guard, then the moulded handle */}
        <path d="M-0.5,0 L0.5,0 L1.3,15 L-1.3,15 Z" fill="#b9bdc2" stroke="#6d7177" strokeWidth="0.5" />
        <rect x="-2.2" y="15" width="4.4" height="5" fill="#9a9ea4" />
        <rect x="-8" y="20" width="16" height="5" rx="2" fill={body} />
        <rect x="-5" y="25" width="10" height="44" rx="4" fill={body} />
        <rect x="-3.6" y="27" width="2.4" height="38" rx="1.2" fill={shine} opacity="0.55" />
        <rect x="-3.4" y="69" width="6.8" height="6" rx="1.5" fill={body} />
      </g>
    </g>
  );
}

/** Radial glow for a lit LED (put once in <defs>). */
export function LedGlowDef({ id, color = '#ff3b30' }) {
  return (
    <radialGradient id={id}>
      <stop offset="0%" stopColor="#fff3d6" stopOpacity="0.95" />
      <stop offset="22%" stopColor={color} stopOpacity="0.85" />
      <stop offset="55%" stopColor={color} stopOpacity="0.3" />
      <stop offset="100%" stopColor={color} stopOpacity="0" />
    </radialGradient>
  );
}
