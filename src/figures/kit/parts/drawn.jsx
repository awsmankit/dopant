// Parts with no open artwork, drawn by Dopant in the Fritzing look from their datasheets' mechanical
// drawings. All sizes in millimetres: draw them inside a group scaled to your px-per-mm.

/** Gradients and filters the drawn parts use: render once per <svg>, with a prefix unique on the page. */
export function DrawnDefs({ id }) {
  return (
    <defs>
      <linearGradient id={`${id}-pcb`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#2f7d4f" />
        <stop offset="1" stopColor="#1d5c3a" />
      </linearGradient>
      <linearGradient id={`${id}-tyre`} x1="0" x2="1">
        <stop offset="0" stopColor="#1b1b1d" />
        <stop offset="0.45" stopColor="#3a3b3f" />
        <stop offset="1" stopColor="#141416" />
      </linearGradient>
      <radialGradient id={`${id}-ball`} cx="0.38" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.35" stopColor="#c9cdd2" />
        <stop offset="1" stopColor="#5d6269" />
      </radialGradient>
      <radialGradient id={`${id}-lens-ir`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#9cc6ff" />
        <stop offset="1" stopColor="#1f4fa8" />
      </radialGradient>
      <radialGradient id={`${id}-lens-pt`} cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#6a6a70" />
        <stop offset="1" stopColor="#0b0b0d" />
      </radialGradient>
      <linearGradient id={`${id}-acrylic`} x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#f7e6bf" stopOpacity="0.95" />
        <stop offset="0.5" stopColor="#efd59f" stopOpacity="0.9" />
        <stop offset="1" stopColor="#e2c283" stopOpacity="0.95" />
      </linearGradient>
    </defs>
  );
}

/**
 * One TCRT5000 reflective sensor seen from its lens side, centred on (x, y): a 10.2 × 5.8 mm black
 * housing with the infrared LED (blue lens) and the phototransistor (black lens), 3 mm apart each side
 * of the centre (Vishay TCRT5000 datasheet, package dimensions). `lit` tints the detector when it sees
 * the floor's reflection.
 */
export function Tcrt5000({ id, x, y, lit = false }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-5.1" y="-2.9" width="10.2" height="5.8" rx="0.6" fill="#141416" stroke="#000" strokeWidth="0.2" />
      <rect x="-4.7" y="-2.5" width="9.4" height="1" rx="0.4" fill="#fff" opacity="0.12" />
      <circle cx="-2.6" cy="0" r="2.1" fill={`url(#${id}-lens-ir)`} />
      <circle cx="2.6" cy="0" r="2.1" fill={`url(#${id}-lens-pt)`} />
      {lit && <circle cx="2.6" cy="0" r="2.1" fill="#ffb347" opacity="0.55" />}
      <circle cx="-3.2" cy="-0.7" r="0.55" fill="#fff" opacity="0.7" />
      <circle cx="2" cy="-0.7" r="0.55" fill="#fff" opacity="0.45" />
    </g>
  );
}

/**
 * A sensor bar: green PCB `w` × `h` mm centred on (0, y) with TCRT5000s at the x offsets given, small
 * SMD resistors between them and a 7-pin header at the back.
 */
export function SensorBar({ id, y, w, h, xs, lit }) {
  return (
    <g>
      <rect x={-w / 2} y={y - h / 2} width={w} height={h} rx="1.5" fill={`url(#${id}-pcb)`} stroke="#0f3b24" strokeWidth="0.35" />
      {[-w / 2 + 2.4, w / 2 - 2.4].map((hx) => (
        <circle key={hx} cx={hx} cy={y} r="1.5" fill="#d8b56a" stroke="#a88a45" strokeWidth="0.3" />
      ))}
      {xs.map((sx, i) => (
        <g key={i}>
          {i < xs.length - 1 && <rect x={(sx + xs[i + 1]) / 2 - 1} y={y + h / 2 - 3.4} width="2" height="1.2" fill="#2b2b2b" stroke="#b9b9b9" strokeWidth="0.25" />}
          <Tcrt5000 id={id} x={sx} y={y - 1} lit={lit ? lit[i] : false} />
        </g>
      ))}
    </g>
  );
}

/** A 65 mm "TT" robot wheel seen from above: rubber tyre with tread, centred on (x, 0). */
export function Wheel({ id, x, r = 32.5, w = 26 }) {
  const treads = [];
  for (let t = -r + 2.5; t < r - 1; t += 4.2) treads.push(t);
  return (
    <g>
      <rect x={x - w / 2} y={-r} width={w} height={2 * r} rx="4.5" fill={`url(#${id}-tyre)`} />
      {treads.map((t) => (
        <path key={t} d={`M${x - w / 2 + 1.2},${t} l${w / 2 - 1.2},1.6 l${w / 2 - 1.2},-1.6`} fill="none" stroke="#0c0c0d" strokeWidth="1.1" opacity="0.8" />
      ))}
      <rect x={x - w / 2} y={-r} width={w} height={2 * r} rx="4.5" fill="none" stroke="#000" strokeWidth="0.4" />
    </g>
  );
}

/** A ball caster from above: steel ball in a metal housing with two screw tabs, centred on (0, y). */
export function BallCaster({ id, y, r = 9 }) {
  return (
    <g>
      <path d={`M${-r - 6},${y - 3.5} h${2 * r + 12} a3.5,3.5 0 0 1 0,7 h${-2 * r - 12} a3.5,3.5 0 0 1 0,-7 Z`} fill="#b9bec4" stroke="#6d7279" strokeWidth="0.4" />
      {[-r - 3.5, r + 3.5].map((sx) => (
        <g key={sx}>
          <circle cx={sx} cy={y} r="1.6" fill="#8c9198" stroke="#555a60" strokeWidth="0.3" />
          <path d={`M${sx - 1},${y} h2`} stroke="#3e4247" strokeWidth="0.4" />
        </g>
      ))}
      <circle cy={y} r={r} fill="#a3a8ae" stroke="#5f646b" strokeWidth="0.4" />
      <circle cy={y} r={r * 0.66} fill={`url(#${id}-ball)`} />
    </g>
  );
}
