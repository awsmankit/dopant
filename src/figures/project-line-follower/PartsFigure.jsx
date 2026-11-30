import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, materials } from '../kit/theme.js';
import { CAR, sensorOffset } from './lineFollowerModel.js';
import { PARTS } from './lineFollowerData.js';
import { GEOM, PLASTIC, WHEEL } from './carGeom.js';

// The whole car from above. Every part is a button: click it (or Tab to it and press Enter) and the
// panel below says what it does and the one number from its datasheet that matters for this build.

const W = 340;
const S = 2; // px per mm
const AX = W / 2;
const AY = 30 + 87 * S; // axle line: room for the sensor bar and its label above
const H = AY + 92 * S + 26;

function Part({ id, sel, setSel, children }) {
  const part = PARTS.find((p) => p.id === id);
  const on = sel === id;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={part.name}
      style={{ cursor: 'pointer' }}
      onClick={() => setSel(id)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(id))}
      filter={on ? 'url(#lf-glow)' : undefined}
    >
      {children(on)}
    </g>
  );
}

const ring = (on) => (on ? { stroke: ui.accent, strokeWidth: 1.6 } : { stroke: ui.ink, strokeWidth: 0.6 });
const T = ({ x, y, children, size = 6.8, color = ui.ink, weight = 700, anchor = 'middle', rotate, halo }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor} transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined} pointerEvents="none" stroke={halo ? '#fbf6ec' : undefined} strokeWidth={halo ? 1.6 : undefined} paintOrder="stroke" strokeLinejoin="round">
    {children}
  </text>
);

export default function PartsFigure() {
  const [sel, setSel] = useState('sensors');
  const part = PARTS.find((p) => p.id === sel);
  const g = GEOM;

  return (
    <FigureFrame
      title="Six parts and a chassis"
      kind="interactive"
      hint="Click any part of the car to see what it does."
      caption="The sensors look at the floor, the Arduino decides, the driver switches the battery’s current into the motors, and the caster lets the car pivot."
      illustrative="sizes are close to the parts named, but the layout is one of many that work, and the wires are left out (see the wiring drawing)."
      description={`A two-wheel car seen from above, front at the top. Parts: ${PARTS.map((p) => p.name).join(', ')}. Selected: ${part.name}. ${part.what} ${part.spec}`}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 460, margin: '0 auto' }} role="group" aria-label="The car from above; each part is a button">
        <defs>
          <filter id="lf-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="1.6" floodColor={ui.accent} floodOpacity="0.9" />
          </filter>
        </defs>
        {/* floor with the black line running under the car */}
        <rect x="0" y="0" width={W} height={H} fill="#fbf6ec" />
        <rect x={AX - (CAR.lineWidth / 2) * S} y="0" width={CAR.lineWidth * S} height={H} fill="#1d1d1f" opacity="0.9" />
        <text x={8} y={H - 8} fontSize="11" fill={ui.ink2}>black line on a white floor</text>

        <g transform={`translate(${AX} ${AY}) scale(${S})`}>
          <Part id="chassis" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={g.plate.x} y={g.plate.y} width={g.plate.w} height={g.plate.h} rx="12" fill={PLASTIC} {...ring(on)} />
                <line x1="0" x2="0" y1={g.plate.y} y2={g.bar.y + 5} stroke={ui.ink} strokeWidth="3" />
                <T x={g.plate.x + 4} y={g.plate.y + g.plate.h - 5} anchor="start" size={6.2} color={ui.ink2}>chassis</T>
              </>
            )}
          </Part>
          <Part id="caster" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <circle cy={g.caster.y} r={g.caster.r} fill="#e8d3ad" {...ring(on)} />
                <circle cy={g.caster.y} r={g.caster.r * 0.45} fill="#bfc3c8" stroke={ui.ink2} strokeWidth="0.4" />
                <T x={g.caster.r + 3} y={g.caster.y + 2} anchor="start" size={6.2} color={ui.ink2}>caster</T>
              </>
            )}
          </Part>
          <Part id="motors" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                {[-1, 1].map((s) => (
                  <g key={s}>
                    <rect x={s * g.half - g.wheelW / 2} y={-g.wheelR} width={g.wheelW} height={2 * g.wheelR} rx="5" fill={WHEEL} {...(on ? ring(true) : {})} />
                    <rect x={s > 0 ? g.motor.x : -g.motor.x - g.motor.w} y={g.motor.y} width={g.motor.w} height={g.motor.h} rx="3" fill="#f2c94c" {...ring(on)} />
                    <T x={s * (g.motor.x + g.motor.w / 2)} y={g.motor.y + g.motor.h / 2} size={6.2} rotate={-90}>motor</T>
                  </g>
                ))}
              </>
            )}
          </Part>
          <Part id="arduino" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={g.uno.x} y={g.uno.y} width={g.uno.w} height={g.uno.h} rx="2.5" fill="#1f7a8c" {...ring(on)} />
                <rect x={-8} y={g.uno.y + 22} width="16" height="30" rx="1" fill="#2b2b2e" />
                <rect x={g.uno.x + 4} y={g.uno.y + g.uno.h - 13} width="12" height="11" fill={materials.aluminium.color} />
                <T x={0} y={g.uno.y + 14} color="#fff">Arduino</T>
                <T x={0} y={g.uno.y + 62} color="#fff" size={5.2} weight={500}>USB</T>
              </>
            )}
          </Part>
          <Part id="driver" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={g.driver.x} y={g.driver.y} width={g.driver.w} height={g.driver.h} rx="2" fill="#b5122c" {...ring(on)} />
                <rect x={-4} y={g.driver.y + 6} width="8" height="8" fill="#2b2b2e" />
                <T x={g.driver.x + g.driver.w + 3} y={g.driver.y + 9} anchor="start" size={6.2}>motor</T>
                <T x={g.driver.x + g.driver.w + 3} y={g.driver.y + 16} anchor="start" size={6.2}>driver</T>
              </>
            )}
          </Part>
          <Part id="battery" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={g.battery.x} y={g.battery.y} width={g.battery.w} height={g.battery.h} rx="2" fill="#3a3a3e" {...ring(on)} />
                {[0, 1, 2, 3].map((k) => (
                  <rect key={k} x={g.battery.x + 3 + k * 12.4} y={g.battery.y + 3} width="11" height={g.battery.h - 6} rx="5" fill="#c9a23a" opacity="0.85" />
                ))}
                <T x={0} y={g.battery.y + g.battery.h / 2 + 2} color="#fff" size={6.2}>4 × AA</T>
              </>
            )}
          </Part>
          <Part id="sensors" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={-g.bar.w / 2} y={g.bar.y - g.bar.h / 2} width={g.bar.w} height={g.bar.h} rx="3" fill={materials.solderMask.color} {...ring(on)} />
                {Array.from({ length: CAR.sensors }, (_, i) => (
                  <g key={i}>
                    <circle cx={sensorOffset(i) - 2.2} cy={g.bar.y} r="2" fill="#4a90d9" />
                    <circle cx={sensorOffset(i) + 2.2} cy={g.bar.y} r="2" fill="#1d1d1f" stroke="#ddd" strokeWidth="0.3" />
                  </g>
                ))}
                <T x={0} y={g.bar.y - g.bar.h / 2 - 3} size={6.2} halo>infrared sensor bar</T>
              </>
            )}
          </Part>
        </g>
        <text x={W - 8} y={H - 8} textAnchor="end" fontSize="11" fill={ui.ink2}>front ↑</text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.what}</p>
        <p className="fk-panel__meta">{part.spec}</p>
      </div>
    </FigureFrame>
  );
}
