// Schematic symbols drawn in SVG, shared by the reading figures.
//
// Two-terminal symbols are drawn vertically in a 60-unit box: pin 1 at (0, 0), pin 2 at (0, 60).
// Rotate them with <Place x y rot>.
// `c` is the stroke colour, `w` the stroke width.
import { ui } from '../kit/theme.js';

const INK = ui.ink;

export function Place({ x = 0, y = 0, rot = 0, scale = 1, children }) {
  return <g transform={`translate(${x} ${y}) rotate(${rot})${scale !== 1 ? ` scale(${scale})` : ''}`}>{children}</g>;
}

const base = (c, w) => ({ fill: 'none', stroke: c, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' });

export function ResistorUS({ c = INK, w = 2 }) {
  const zig = [0, 12, -7, 15, 7, 21, -7, 27, 7, 33, -7, 39, 7, 45, 0, 48];
  let d = 'M0,0 L0,12';
  for (let i = 2; i < zig.length; i += 2) d += ` L${zig[i]},${zig[i + 1]}`;
  d += ' L0,60';
  return <path d={d} {...base(c, w)} />;
}

export function ResistorIEC({ c = INK, w = 2, fill = 'none' }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,12 M0,48 L0,60" />
      <rect x="-7" y="12" width="14" height="36" fill={fill} />
    </g>
  );
}

export function Capacitor({ c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,26 M0,34 L0,60" />
      <path d="M-13,26 L13,26 M-13,34 L13,34" strokeWidth={w + 0.6} />
    </g>
  );
}

/** Polarised capacitor: straight + plate at pin 1, curved plate at pin 2. */
export function PolarisedCap({ c = INK, w = 2, plus = true }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,26 M0,36 L0,60" />
      <path d="M-13,26 L13,26" strokeWidth={w + 0.6} />
      <path d="M-13,39 Q0,31 13,39" strokeWidth={w + 0.6} />
      {plus && <path d="M8,14 L16,14 M12,10 L12,18" strokeWidth={1.6} />}
    </g>
  );
}

export function Inductor({ c = INK, w = 2 }) {
  return <path d="M0,0 L0,10 A5,5 0 0 1 0,20 A5,5 0 0 1 0,30 A5,5 0 0 1 0,40 A5,5 0 0 1 0,50 L0,60" {...base(c, w)} />;
}

/** Diode with anode at pin 1 (top) and cathode bar at pin 2 (bottom). */
export function Diode({ c = INK, w = 2, fill, kind = 'plain', barColor }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,20 M0,38 L0,60" />
      <path d="M-11,20 L11,20 L0,38 Z" fill={fill ?? 'none'} />
      {kind === 'zener' ? (
        <path d="M-15,42 L-11,38 L11,38 L15,34" stroke={barColor ?? c} strokeWidth={w + 0.6} />
      ) : (
        <path d="M-11,38 L11,38" stroke={barColor ?? c} strokeWidth={w + 0.6} />
      )}
      {kind === 'led' && (
        <g strokeWidth={1.6}>
          <path d="M14,22 L24,14 M20,14 L24,14 L24,18" />
          <path d="M14,31 L24,23 M20,23 L24,23 L24,27" />
        </g>
      )}
    </g>
  );
}

/** Normally-open push-button. `pressed` closes it. Pins at (0,0) and (0,60). */
export function PushButton({ c = INK, w = 2, pressed = false }) {
  const bx = pressed ? -3 : -13;
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,20 M0,40 L0,60" />
      <circle cx="0" cy="20" r="2.2" fill={c} />
      <circle cx="0" cy="40" r="2.2" fill={c} />
      <g style={{ transition: 'transform 160ms ease-out' }} transform={`translate(${bx} 0)`}>
        <path d="M0,15 L0,45" strokeWidth={w + 0.6} />
        <path d="M0,30 L-12,30 M-12,23 L-12,37" />
      </g>
    </g>
  );
}

/** Single-pole switch drawn as a lever (for the symbol sheet). */
export function Switch({ c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,18 M0,44 L0,60" />
      <circle cx="0" cy="18" r="2.2" fill={c} />
      <circle cx="0" cy="44" r="2.2" fill={c} />
      <path d="M0,18 L13,40" />
    </g>
  );
}

export function Crystal({ c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,17 M0,43 L0,60" />
      <path d="M-12,17 L12,17 M-12,43 L12,43" strokeWidth={w + 0.4} />
      <rect x="-8" y="22" width="16" height="16" />
    </g>
  );
}

export function Fuse({ c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,60" />
      <rect x="-6" y="14" width="12" height="32" />
    </g>
  );
}

/** NPN or PNP. The emitter arrow points out of an NPN and into a PNP. */
export function BJT({ type = 'npn', c = INK, w = 2, arrowColor }) {
  const npn = type === 'npn';
  // collector/emitter diagonals; for the PNP the emitter is at the top
  const top = 'M-9,-6 L10,-20 L10,-30';
  const bot = 'M-9,6 L10,20 L10,30';
  // arrow on the emitter diagonal
  const ac = arrowColor ?? c;
  const arrowOut = 'M7.15,17.9 L-1.66,16.38 L3.08,9.94 Z'; // pointing away from the base, along bottom diagonal
  const arrowInTop = 'M-4.25,-9.5 L4.56,-11.02 L-0.18,-17.46 Z'; // pointing at the base, along top diagonal
  return (
    <g {...base(c, w)}>
      <circle cx="0" cy="0" r="22" strokeWidth={1.2} opacity="0.55" />
      <path d="M-30,0 L-9,0 M-9,-13 L-9,13" />
      <path d={top} />
      <path d={bot} />
      {npn ? (
        <path d={arrowOut} fill={ac} stroke={ac} strokeWidth={1.4} />
      ) : (
        <path d={arrowInTop} fill={ac} stroke={ac} strokeWidth={1.4} />
      )}
    </g>
  );
}

/** Enhancement MOSFET, simplified three-pin symbol with the body arrow on the source connection. */
export function MOSFET({ type = 'n', c = INK, w = 2, arrowColor }) {
  const n = type === 'n';
  const ac = arrowColor ?? c;
  // drain at the top for N, source at the top for P
  const srcY = n ? 12 : -12;
  return (
    <g {...base(c, w)}>
      <path d="M-30,0 L-14,0 M-14,-13 L-14,13" />
      <path d="M-8,-17 L-8,-7 M-8,-5 L-8,5 M-8,7 L-8,17" strokeWidth={w + 0.4} />
      <path d="M-8,-12 L10,-12 L10,-30 M-8,12 L10,12 L10,30" />
      <path d={`M-8,0 L10,0 L10,${srcY}`} />
      {n ? (
        <path d="M-7,0 L1,-4.5 L1,4.5 Z" fill={ac} stroke={ac} strokeWidth={1.2} />
      ) : (
        <path d="M9,0 L1,-4.5 L1,4.5 Z" fill={ac} stroke={ac} strokeWidth={1.2} />
      )}
    </g>
  );
}

export function OpAmp({ c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M-24,-28 L-24,28 L26,0 Z" fill="#fffaf0" />
      <path d="M-34,-12 L-24,-12 M-34,12 L-24,12 M26,0 L34,0" />
      <path d="M-19,-12 L-12,-12" strokeWidth={1.8} />
      <path d="M-19,12 L-12,12 M-15.5,8.5 L-15.5,15.5" strokeWidth={1.8} />
    </g>
  );
}

/** Ground symbols. kind: 'signal' (open triangle), 'chassis' (rake), 'earth' (stacked lines). Pin at (0,0). */
export function Ground({ kind = 'signal', c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <path d="M0,0 L0,10" />
      {kind === 'signal' && <path d="M-11,10 L11,10 L0,22 Z" />}
      {kind === 'earth' && <path d="M-13,10 L13,10 M-8,15 L8,15 M-3.5,20 L3.5,20" />}
      {kind === 'chassis' && <path d="M-13,10 L13,10 M-13,10 L-18,18 M-4,10 L-9,18 M5,10 L0,18 M13,10 L8,18" />}
    </g>
  );
}

/** Supply rail flag (a bar on a stub) with its name above. Pin at (0,0), drawn upwards. */
export function RailFlag({ name, c = INK, w = 2, fontSize = 13 }) {
  return (
    <g>
      <path d="M0,0 L0,-12 M-11,-12 L11,-12" {...base(c, w)} />
      <text x="0" y="-18" textAnchor="middle" fontSize={fontSize} fontWeight="700" fill={c}>
        {name}
      </text>
    </g>
  );
}

export function Dot({ x, y, c = INK, r = 4 }) {
  return <circle cx={x} cy={y} r={r} fill={c} />;
}

/** A connector drawn as a box of numbered pins along its left edge. Pins at (0, i*20). */
export function Connector({ pins = 4, c = INK, w = 2 }) {
  return (
    <g {...base(c, w)}>
      <rect x="10" y="-10" width="24" height={pins * 20} fill="#fffaf0" />
      {Array.from({ length: pins }, (_, i) => (
        <g key={i}>
          <path d={`M0,${i * 20} L16,${i * 20}`} />
          <circle cx="16" cy={i * 20} r="2.5" fill={c} />
          <text x="27" y={i * 20 + 4} fontSize="10" textAnchor="middle" fill={c} stroke="none">
            {i + 1}
          </text>
        </g>
      ))}
    </g>
  );
}
