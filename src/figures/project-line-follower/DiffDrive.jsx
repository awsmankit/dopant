import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Arrowhead } from '../electronics/schematic.jsx';
import { CAR, clamp, motion, pathAhead, wheelSpeed } from './lineFollowerModel.js';
import { CarTop } from './carDrawing.jsx';

// Differential drive. The learner drags the speed arrow beside each wheel (an analogWrite value,
// negative = backwards). The drawing shows where the car goes in the next 1.5 s, the point it turns
// about, and the forward speed, turn rate and radius from the model.

const H = 472;
const K = 400; // px per metre
const AY = 330; // axle position on screen
const ARROW = 100; // px for analogWrite 255
const SECONDS = 1.5;
const half = (CAR.track / 2) * K;
const fmtRadius = (R) => (!Number.isFinite(R) ? 'straight' : Math.abs(R) < 0.005 ? 'on the spot' : `${Math.abs(R).toFixed(2)} m`);

export default function DiffDrive() {
  const svgRef = useRef(null);
  const W = useContainerWidth(svgRef) < 520 ? 340 : 440;
  const AX = W / 2;
  const ARROW_X = { left: AX - half - 46, right: AX + half + 46 };
  const toScreen = (p) => ({ X: AX + p.x * K, Y: AY - p.y * K });
  const [pwm, setPwm] = useState({ left: 150, right: 200 });
  const vL = wheelSpeed(pwm.left);
  const vR = wheelSpeed(pwm.right);
  const m = motion(vL, vR);
  const start = { x: 0, y: 0, theta: Math.PI / 2 };
  const pts = pathAhead(start, vL, vR, SECONDS, 90).map(toScreen);
  const end = pathAhead(start, vL, vR, SECONDS, 90).at(-1);
  const endS = toScreen(end);
  const turnDeg = (m.omega * 180) / Math.PI;
  const dir = Math.abs(turnDeg) < 0.05 ? '' : turnDeg > 0 ? ' left' : ' right';
  const icc = Number.isFinite(m.R) ? { X: AX - m.R * K, Y: AY } : null;
  const spinning = Number.isFinite(m.R) && Math.abs(m.R) < 0.01;
  const ghostFar = Math.hypot(endS.X - AX, endS.Y - AY) > 80; // draw the end car only where it is clear of this one

  const set = (side, v) => setPwm((p) => ({ ...p, [side]: clamp(Math.round(v / 5) * 5, -255, 255) }));
  const arrow = (side, color) => {
    const v = pwm[side];
    const x = ARROW_X[side];
    const tip = AY - (v / 255) * ARROW;
    const up = v >= 0;
    return (
      <g key={side}>
        <line x1={x} x2={x} y1={AY - ARROW} y2={AY + ARROW} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        <line x1={x - 8} x2={x + 8} y1={AY} y2={AY} stroke={ui.ink2} strokeWidth="1.5" />
        {Math.abs(v) > 0 && (
          <>
            <line x1={x} x2={x} y1={AY} y2={tip + (up ? 8 : -8)} stroke={color} strokeWidth="5" />
            <Arrowhead x={x} y={tip} angle={up ? -90 : 90} size={11} color={color} />
          </>
        )}
        <text x={x} y={AY + ARROW + 22} fontSize="12.5" fontWeight="700" fill={color} textAnchor="middle">{side} {v}</text>
        <DragHandle
          svgRef={svgRef}
          x={x}
          y={tip}
          axis="y"
          label={`${side} wheel speed, analogWrite value`}
          valueText={`${v}`}
          onDrag={({ y }) => set(side, ((AY - y) / ARROW) * 255)}
          onStep={(d, big) => set(side, v + d * (big ? 50 : 15))}
        >
          <circle r="13" fill={color} opacity="0.22" className="fk-drag__halo" />
          <circle r="7" fill={color} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </g>
    );
  };

  return (
    <FigureFrame
      title="Steer by speed difference"
      kind="interactive"
      hint="Drag the dot at the tip of each wheel’s arrow up (faster forward) or down (backwards)."
      caption="Equal speeds drive straight. Make one wheel slower and the car curves toward that side; the bigger the difference, the tighter the turn. Opposite speeds spin it on the spot."
      illustrative={`wheels 130 mm apart, and each wheel’s speed taken as proportional to its analogWrite value, up to ${CAR.vMax} m/s at 255. Real motors need a minimum value before they move at all.`}
      description={`Left wheel ${pwm.left}, right wheel ${pwm.right} (analogWrite). Forward speed ${m.v.toFixed(2)} m/s, turning ${Math.abs(turnDeg).toFixed(0)} degrees per second${dir}, radius ${fmtRadius(m.R)}. The path for the next ${SECONDS} s is drawn ahead of the car.`}
      controls={
        <>
          <Readout label="Forward speed" value={`${m.v.toFixed(2)} m/s`} />
          <Readout label="Turning" value={`${Math.abs(turnDeg).toFixed(0)} °/s${dir}`} />
          <Readout label="Radius" value={fmtRadius(m.R)} />
          <Button onClick={() => setPwm({ left: 150, right: 150 })}>Straight</Button>
          <Button onClick={() => setPwm({ left: 0, right: 150 })}>One wheel stopped</Button>
          <Button onClick={() => setPwm({ left: -150, right: 150 })}>Spin</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 620, margin: '0 auto', userSelect: 'none' }} role="group" aria-label="Top view of the car with a speed arrow beside each wheel and the path it will follow">
        <rect x="0" y="0" width={W} height={H} fill="#fbf6ec" />
        {/* metre grid */}
        {[0.25, 0.5, 0.75].map((d) => (
          <g key={d}>
            <line x1="0" x2={W} y1={AY - d * K} y2={AY - d * K} stroke={ui.grid} strokeDasharray="3 5" />
            <text x={W - 6} y={AY - d * K - 4} fontSize="11" fill={ui.ink2} textAnchor="end">{d} m</text>
          </g>
        ))}
        {/* centre of the turn */}
        {icc && icc.X > -10 && icc.X < W + 10 && (
          <g>
            <line x1={icc.X} y1={AY} x2={AX} y2={AY} stroke={ui.accent} strokeDasharray="4 4" strokeWidth="1.5" />
            <circle cx={icc.X} cy={AY} r="5" fill={ui.accent} />
            {Math.abs(m.R) * K > 60 && <text x={clamp(icc.X, 60, W - 60)} y={AY + 22} fontSize="11.5" fill={ui.accent} textAnchor="middle" fontWeight="700">turns about here</text>}
          </g>
        )}
        {/* path ahead */}
        <polyline points={pts.map((p) => `${p.X},${p.Y}`).join(' ')} fill="none" stroke={ui.blue} strokeWidth="3" strokeDasharray="1 0" opacity="0.85" />
        {spinning || !ghostFar ? (
          <text x={AX} y={AY - 62} fontSize="12" fill={ui.accent} textAnchor="middle" fontWeight="700">{spinning ? 'spins on the spot' : `turns ${Math.abs(turnDeg * SECONDS).toFixed(0)}° in ${SECONDS} s`}</text>
        ) : (
          <>
        <g transform={`translate(${endS.X} ${endS.Y}) rotate(${-((end.theta - Math.PI / 2) * 180) / Math.PI}) scale(${K / 1000})`}>
          <CarTop faded strokeScale={2} />
        </g>
        <text x={clamp(endS.X + 26, 4, W - 70)} y={endS.Y - 26} fontSize="11.5" fill={ui.blue}>after {SECONDS} s</text>
          </>
        )}
        {/* the car now */}
        <g transform={`translate(${AX} ${AY}) scale(${K / 1000})`}>
          <CarTop strokeScale={2} />
        </g>
        {arrow('left', ui.accent)}
        {arrow('right', ui.ok)}
        <text x={AX} y={H - 4} fontSize="11" fill={ui.ink2} textAnchor="middle">front ↑</text>
      </svg>
    </FigureFrame>
  );
}
