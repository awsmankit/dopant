import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { PARTS as ART, PART_CREDIT } from '../kit/parts/index.js';
import { PartArt } from '../kit/parts/Part.jsx';
import { DrawnDefs, SensorBar, Wheel, BallCaster } from '../kit/parts/drawn.jsx';
import unoArtUrl from '../microcontrollers-arduino/assets/uno-r3-fritzing.svg?url';
import { CAR, sensorOffset } from './lineFollowerModel.js';
import { PARTS } from './lineFollowerData.js';
import { GEOM } from './carGeom.js';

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

// Artwork, all at true size in millimetres (25.4 per inch): Fritzing's Uno, TB6612FNG breakout, TT gear
// motor and 4 × AA holder; the wheels, caster, sensor bar and acrylic plate are drawn from datasheets.
const MM = 25.4;
const UNO = { src: unoArtUrl, width: 212.372, height: 151.2, perInch: 72 };
const TT = ART.ttGearMotor;
const BAT = ART.battery4xAA;
const BAT_K = GEOM.battery.h / BAT.box[3]; // the holder fitted to the plate's battery bay
const DRV = ART.tb6612fng;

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
      illustrative={`sizes are close to the parts named, but the layout is one of many that work, and the wires are left out (see the wiring drawing). The sensor bar is shown lens side up so its sensors show; on the car they face the floor. ${PART_CREDIT} Wheels, caster, sensor bar and plate drawn by Dopant from their datasheets.`}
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
          <DrawnDefs id="lfp" />
          <clipPath id="lfp-bat">
            <rect x={-(BAT.box[2] * BAT_K) / 2} y={g.battery.y} width={BAT.box[2] * BAT_K} height={g.battery.h} rx="1" />
          </clipPath>
          <Part id="chassis" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <rect x={g.plate.x + 1.5} y={g.plate.y + 2.5} width={g.plate.w} height={g.plate.h} rx="12" fill="#000" opacity="0.18" />
                <rect x={g.plate.x} y={g.plate.y} width={g.plate.w} height={g.plate.h} rx="12" fill="url(#lfp-acrylic)" {...ring(on)} />
                <rect x={g.plate.x + 3} y={g.plate.y + 3} width={g.plate.w - 6} height="5" rx="2.5" fill="#fff" opacity="0.45" />
                {[[-40, -60], [36, -60], [-40, 60], [36, 60], [-40, 0], [36, 0]].map(([hx, hy]) => (
                  <rect key={`${hx},${hy}`} x={hx} y={hy} width="4" height="9" rx="2" fill="#fbf6ec" stroke="#c9a96a" strokeWidth="0.4" />
                ))}
                {/* aluminium strut carrying the sensor bar */}
                <rect x="-2.5" y={g.bar.y} width="5" height={g.plate.y - g.bar.y + 4} rx="1" fill="#c3c8cf" stroke="#7d838b" strokeWidth="0.4" />
                <rect x="-1.4" y={g.bar.y} width="1" height={g.plate.y - g.bar.y + 4} fill="#fff" opacity="0.6" />
                <T x={g.plate.x + 4} y={g.plate.y + g.plate.h - 5} anchor="start" size={6.2} color={ui.ink2} halo>chassis</T>
              </>
            )}
          </Part>
          <Part id="caster" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <BallCaster id="lfp" y={g.caster.y} r={g.caster.r} />
                {on && <circle cy={g.caster.y} r={g.caster.r + 1} fill="none" {...ring(true)} />}
                <T x={g.caster.r + 7} y={g.caster.y + 8} anchor="start" size={6.2} color={ui.ink2} halo>caster</T>
              </>
            )}
          </Part>
          <Part id="motors" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                {[-1, 1].map((s) => (
                  <g key={s}>
                    <Wheel id="lfp" x={s * g.half} r={g.wheelR} w={g.wheelW} />
                    <g transform={s > 0 ? 'scale(-1 1)' : undefined}>
                      <PartArt part={TT} ppi={MM} at={[-(g.motor.x + g.motor.w / 2), 0]} anchor={TT.shaft} rotate={-90} />
                    </g>
                    {on && <rect x={s > 0 ? g.motor.x : -g.motor.x - g.motor.w} y={g.motor.y} width={g.motor.w} height={g.motor.h} rx="3" fill="none" {...ring(true)} />}
                    <T x={s * (g.motor.x + g.motor.w / 2)} y={g.motor.y + g.motor.h / 2 + 8} size={6.2} rotate={-90} halo>motor</T>
                  </g>
                ))}
              </>
            )}
          </Part>
          <Part id="arduino" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <PartArt part={UNO} ppi={MM} at={[g.uno.x, g.uno.y + g.uno.h]} anchor={[17.972, 0]} rotate={-90} />
                {on && <rect x={g.uno.x} y={g.uno.y} width={g.uno.w} height={g.uno.h} rx="2.5" fill="none" {...ring(true)} />}
                <T x={0} y={g.uno.y + 12} halo>Arduino</T>
                <T x={g.uno.x + 9} y={g.uno.y + g.uno.h - 13} size={5.2} weight={500} halo>USB</T>
              </>
            )}
          </Part>
          <Part id="driver" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <PartArt part={DRV} ppi={MM} at={[0, g.driver.y + g.driver.h / 2]} anchor={[DRV.width / 2, DRV.height / 2]} />
                {on && <rect x={g.driver.x} y={g.driver.y} width={g.driver.w} height={g.driver.h} rx="2" fill="none" {...ring(true)} />}
                <T x={g.driver.x + g.driver.w + 3} y={g.driver.y + 9} anchor="start" size={6.2} halo>motor</T>
                <T x={g.driver.x + g.driver.w + 3} y={g.driver.y + 16} anchor="start" size={6.2} halo>driver</T>
              </>
            )}
          </Part>
          <Part id="battery" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <g clipPath="url(#lfp-bat)">
                  <PartArt part={{ ...BAT, perInch: 1 }} ppi={BAT_K} at={[0, g.battery.y + g.battery.h / 2]} anchor={[BAT.box[2] / 2, BAT.box[1] + BAT.box[3] / 2]} />
                </g>
                {on && <rect x={-(BAT.box[2] * BAT_K) / 2} y={g.battery.y} width={BAT.box[2] * BAT_K} height={g.battery.h} rx="2" fill="none" {...ring(true)} />}
                <T x={0.4} y={g.battery.y + g.battery.h / 2 + 2.6} color="#fff" size={6.2}>4 × AA</T>
              </>
            )}
          </Part>
          <Part id="sensors" sel={sel} setSel={setSel}>
            {(on) => (
              <>
                <SensorBar id="lfp" y={g.bar.y} w={g.bar.w} h={g.bar.h} xs={Array.from({ length: CAR.sensors }, (_, i) => sensorOffset(i))} />
                {on && <rect x={-g.bar.w / 2} y={g.bar.y - g.bar.h / 2} width={g.bar.w} height={g.bar.h} rx="3" fill="none" {...ring(true)} />}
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
