// Shared drawing pieces for the motor figures: a clickable group, a motor symbol that can spin, a
// vertical switch, and a wheel. Everything is in SVG viewBox units.
import { useReducedMotion } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';

/** A part of the drawing that acts as a button: click, Enter or Space. */
export function Clickable({ onClick, label, children, pressed }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      style={{ cursor: 'pointer' }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="md-click"
    >
      {children}
    </g>
  );
}

/** Focus ring and hover style for Clickable parts; render once per svg. */
export function ClickStyles() {
  return (
    <style>{`
      .md-click:focus { outline: none; }
      .md-click:focus-visible .md-focus { stroke: ${ui.accent}; stroke-width: 3; opacity: 1; }
      .md-click:hover .md-focus { opacity: 0.6; }
      @keyframes md-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    `}</style>
  );
}

/**
 * A spinning group around (cx, cy). `speed` in turns per second (sign = direction, + = clockwise on
 * screen); 0 or reduced motion keeps it still at `angle` degrees.
 */
export function Spinner({ cx, cy, speed = 0, angle = 0, radius = 40, children }) {
  const reduced = useReducedMotion();
  const moving = !reduced && Math.abs(speed) > 0.01;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${angle})`}>
      <g
        style={
          moving
            ? {
                animationName: 'md-spin',
                animationDuration: `${1 / Math.abs(speed)}s`,
                animationTimingFunction: 'linear',
                animationIterationCount: 'infinite',
                animationDirection: speed < 0 ? 'reverse' : 'normal',
                transformBox: 'fill-box',
                transformOrigin: 'center',
              }
            : undefined
        }
      >
        {/* a centred, invisible disc keeps the box symmetric so the spin stays centred */}
        <circle r={radius} fill="none" stroke="none" />
        {children}
      </g>
    </g>
  );
}

/** Motor symbol: a circle with M, and spokes that spin when `speed` is non-zero. */
export function Motor({ x, y, r = 26, speed = 0, color = ui.ink }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={ui.paper} stroke={color} strokeWidth="2.4" />
      <Spinner cx={x} cy={y} speed={speed} radius={r}>
        {[0, 120, 240].map((a) => (
          <line
            key={a}
            x1={0}
            y1={0}
            x2={(r - 5) * Math.cos((a * Math.PI) / 180)}
            y2={(r - 5) * Math.sin((a * Math.PI) / 180)}
            stroke={ui.grid}
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
      </Spinner>
      <text x={x} y={y + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill={color}>
        M
      </text>
    </g>
  );
}

/** A curved arrow showing which way a motor turns, around (x, y). dir +1 clockwise, -1 anticlockwise. */
export function TurnArrow({ x, y, r = 36, dir = 1, color = signal.high }) {
  const a0 = dir > 0 ? -150 : -30;
  const a1 = dir > 0 ? -30 : -150;
  const p = (a) => [x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)];
  const [sx, sy] = p(a0);
  const [ex, ey] = p(a1);
  const tangent = a1 + (dir > 0 ? 90 : -90);
  return (
    <g>
      <path d={`M${sx},${sy} A${r},${r} 0 0 ${dir > 0 ? 1 : 0} ${ex},${ey}`} fill="none" stroke={color} strokeWidth="2.6" />
      <path d="M8,0 L-5,-6 L-5,6Z" transform={`translate(${ex} ${ey}) rotate(${tangent})`} fill={color} />
    </g>
  );
}

/**
 * A vertical switch between (x, y1) and (x, y2): two contacts and a lever that is closed or lifted.
 * Draw it inside a Clickable to make it a toggle.
 */
export function VSwitch({ x, y1, y2, closed, color = ui.ink, label }) {
  const lever = closed ? `M${x},${y1} L${x},${y2}` : `M${x},${y1} L${x + 18},${y2 - 6}`;
  return (
    <g>
      <rect x={x - 26} y={y1 - 6} width={52} height={y2 - y1 + 12} rx="8" fill={closed ? '#fdf0e2' : 'transparent'} stroke={ui.accent} strokeWidth="1.5" opacity="0" className="md-focus" />
      <path d={lever} stroke={color} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx={x} cy={y1} r="3.6" fill={ui.paper} stroke={color} strokeWidth="2" />
      <circle cx={x} cy={y2} r="3.6" fill={ui.paper} stroke={color} strokeWidth="2" />
      {label}
    </g>
  );
}
