import { ui, materials } from '../kit/theme.js';
import { CAR, sensorOffset } from './lineFollowerModel.js';
import { GEOM, PLASTIC, WHEEL } from './carGeom.js';

// The car seen from above, drawn in millimetres with the wheel axle's middle at (0, 0) and the front
// pointing up (−y). Place it with transform="translate(x y) rotate(deg) scale(px per mm)".

/** Simple outline used in the small drawings: plate, wheels, caster and sensor bar. */
export function CarTop({ stroke = ui.ink, sensorsLit = null, strokeScale = 1, faded = false }) {
  const g = GEOM;
  const sw = 2 * strokeScale;
  return (
    <g opacity={faded ? 0.45 : 1}>
      <rect x={g.plate.x} y={g.plate.y} width={g.plate.w} height={g.plate.h} rx="14" fill={PLASTIC} stroke={stroke} strokeWidth={sw} />
      <circle cy={g.caster.y} r={g.caster.r} fill="none" stroke={ui.ink2} strokeWidth={sw * 0.8} strokeDasharray={`${3 * strokeScale} ${3 * strokeScale}`} />
      {[-1, 1].map((s) => (
        <rect key={s} x={s * g.half - g.wheelW / 2} y={-g.wheelR} width={g.wheelW} height={2 * g.wheelR} rx="5" fill={WHEEL} />
      ))}
      <line x1="0" x2="0" y1={g.plate.y} y2={g.bar.y + g.bar.h / 2} stroke={stroke} strokeWidth={sw * 2} />
      <rect x={-g.bar.w / 2} y={g.bar.y - g.bar.h / 2} width={g.bar.w} height={g.bar.h} rx="3" fill={materials.solderMask.color} />
      {Array.from({ length: CAR.sensors }, (_, i) => (
        <circle
          key={i}
          cx={sensorOffset(i)}
          cy={g.bar.y}
          r="4"
          fill={sensorsLit ? (sensorsLit[i] > 500 ? ui.accent : '#f6e7c8') : '#f6e7c8'}
          stroke="#0d2b1b"
          strokeWidth={0.8 * strokeScale}
        />
      ))}
    </g>
  );
}
