import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { log10 } from '../kit/scales.js';
import { CAR, bangBang, clamp, nosePath, proportional, simulate, wobble } from './lineFollowerModel.js';
import { CarTop } from './carDrawing.jsx';

// The same car, the same straight line, two controllers. Each run is simulated for 4 s from the start
// position the learner drags; the trace is the path of the sensor bar. Bang-bang never stops swinging;
// proportional settles. Dragging Kp shows both failure modes: too small drifts back slowly in wide
// swings, too large wobbles like bang-bang.

const X0 = 46; // screen x of the start of the run
const SY = 1200; // px per metre sideways (several times the scale along the line)
const STRIP = 124; // height of one strip
const TOPS = [30, 30 + STRIP + 48];
const KP_Y = TOPS[1] + STRIP + 34;
const H = KP_Y + 40;
const SECONDS = 4;

function Strip({ W, SX, top, title, pts, y0, onDrag, onStep, svgRef, color }) {
  const cy = top + STRIP / 2;
  const nose = nosePath(pts);
  const line = nose.filter((_, i) => i % 4 === 0).map((p) => `${X0 + p.x * SX},${clamp(cy - p.y * SY, top + 2, top + STRIP - 2)}`).join(' ');
  const carY = cy - y0 * SY;
  return (
    <g>
      <text x="8" y={top - 10} fontSize="12.5" fontWeight="700" fill={ui.ink}>{title}</text>
      <rect x="0" y={top} width={W} height={STRIP} fill="#fbf6ec" stroke={ui.grid} />
      <rect x="0" y={cy - (0.019 / 2) * SY} width={W} height={0.019 * SY} fill="#1d1d1f" opacity="0.85" />
      {[0.5, 1, 2, 3].map((t) => (
        <text key={t} x={X0 + nose[Math.round(t / CAR.dt)].x * SX} y={top + STRIP - 4} fontSize="10.5" fill={ui.ink2} textAnchor="middle" opacity="0.8">{t} s</text>
      ))}
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round" />
      <g transform={`translate(${X0} ${carY}) rotate(90) scale(${SX / 1000})`} opacity="0.95">
        <CarTop strokeScale={2.4} />
      </g>
      <DragHandle
        svgRef={svgRef}
        x={X0}
        y={carY}
        axis="y"
        label="Start position of the car, sideways from the line"
        valueText={`${Math.round(Math.abs(y0) * 1000)} millimetres ${y0 >= 0 ? 'left' : 'right'} of the line`}
        onDrag={onDrag}
        onStep={onStep}
        hitRadius={30}
      >
        <circle r="12" fill={ui.accent} opacity="0.28" className="fk-drag__halo" />
        <path d="M0,-9 l-5,6 h10 Z M0,9 l-5,-6 h10 Z" fill="#fff" />
      </DragHandle>
    </g>
  );
}

export default function BangVsP() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 520;
  const W = narrow ? 340 : 440;
  const SX = narrow ? 290 : 400; // px per metre along the line
  const kpScale = log10([0.005, 0.5], [X0 + 20, W - 30]);
  const [y0, setY0] = useState(0.03);
  const [kp, setKp] = useState(0.05);

  const bb = useMemo(() => simulate((e) => bangBang(e, { threshold: 0 }), { y0, seconds: SECONDS }), [y0]);
  const pr = useMemo(() => simulate((e) => proportional(e, { kp }), { y0, seconds: SECONDS }), [y0, kp]);
  const wb = wobble(nosePath(bb));
  const wp = wobble(nosePath(pr));
  const mm = (w) => `±${(w.maxOff * 1000).toFixed(0)} mm`;
  const verdict = kp < 0.015 ? 'too gentle: slow, wide swings' : kp > 0.15 ? 'too strong: it wobbles' : 'settles on the line';

  const dragY = (top) => ({ y }) => setY0(clamp(Math.round(((top + STRIP / 2 - y) / SY) * 1000) / 1000, -0.035, 0.035));
  const stepY = (d, big) => setY0((v) => clamp(Math.round((v + d * (big ? 0.01 : 0.002)) * 1000) / 1000, -0.035, 0.035));
  const setKpRounded = (v) => setKp(Number(clamp(v, 0.005, 0.5).toPrecision(2)));

  return (
    <FigureFrame
      title="Bang-bang wobbles, proportional settles"
      kind="interactive"
      hint="Drag either car up or down to change where it starts, then drag the Kp dot along its scale."
      caption="Bang-bang turns just as hard for a tiny error as for a big one, so the car always overshoots and keeps zig-zagging. Proportional turns gently near the line and settles. Too small a Kp drifts back slowly; too large a Kp turns hard for small errors and wobbles like bang-bang."
      illustrative="a simulated 4 s run at base speed 120 on a straight line. Sideways distances are drawn several times larger than distances along the line. Each wheel reaches a new speed after a short lag (two 0.05 s stages), which is what makes hard switching overshoot."
      description={`The car starts ${Math.round(Math.abs(y0) * 1000)} mm ${y0 >= 0 ? 'left' : 'right'} of the line. Bang-bang is still swinging ${mm(wb)} in the last 2 s, crossing the line ${wb.crossings} times. Proportional with Kp ${kp}: ${mm(wp)}, ${wp.crossings} crossings; ${verdict}.`}
      controls={
        <>
          <Readout label="Bang-bang, last 2 s" value={`${mm(wb)}, ${wb.crossings} crossings`} tone="bad" />
          <Readout label={`Proportional, Kp ${kp}`} value={`${mm(wp)}, ${wp.crossings} crossings`} tone={kp < 0.015 || kp > 0.15 ? 'bad' : 'good'} />
          <Button onClick={() => { setY0(0.03); setKp(0.05); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 640, margin: '0 auto', userSelect: 'none' }} role="group" aria-label="Two simulated runs along a straight line: bang-bang above, proportional below">
        <Strip W={W} SX={SX} top={TOPS[0]} title={narrow ? 'Bang-bang: stop the wheel on the line’s side' : 'Bang-bang: line off centre? Stop the wheel on that side'} pts={bb} y0={y0} onDrag={dragY(TOPS[0])} onStep={stepY} svgRef={svgRef} color={ui.bad} />
        <Strip W={W} SX={SX} top={TOPS[1]} title={`Proportional: turn = Kp × error (Kp ${kp})`} pts={pr} y0={y0} onDrag={dragY(TOPS[1])} onStep={stepY} svgRef={svgRef} color={ui.ok} />

        {/* Kp scale */}
        <line x1={kpScale(0.005)} x2={kpScale(0.5)} y1={KP_Y} y2={KP_Y} stroke={ui.ok} strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        <rect x={kpScale(0.015)} y={KP_Y - 3} width={kpScale(0.15) - kpScale(0.015)} height="6" fill={ui.ok} opacity="0.35" />
        <text x="8" y={KP_Y + 4} fontSize="12.5" fontWeight="700" fill={ui.ink}>Kp</text>
        {[0.005, 0.05, 0.5].map((v) => (
          <text key={v} x={kpScale(v)} y={KP_Y + 24} fontSize="11" textAnchor="middle" fill={ui.ink2}>{v}</text>
        ))}
        <text x={kpScale(0.008)} y={KP_Y - 12} fontSize="11" textAnchor="middle" fill={ui.ink2}>gentle</text>
        <text x={kpScale(0.3)} y={KP_Y - 12} fontSize="11" textAnchor="middle" fill={ui.ink2}>strong</text>
        <DragHandle
          svgRef={svgRef}
          x={kpScale(kp)}
          y={KP_Y}
          axis="x"
          label="Kp, how hard to turn per unit of error"
          valueText={`Kp ${kp}: ${verdict}`}
          onDrag={({ x }) => setKpRounded(kpScale.invert(clamp(x, kpScale(0.005), kpScale(0.5))))}
          onStep={(d, big) => setKpRounded(kp * (d > 0 ? (big ? 2 : 1.25) : big ? 0.5 : 0.8))}
        >
          <circle r="12" fill={ui.ok} opacity="0.25" className="fk-drag__halo" />
          <circle r="7" fill={ui.ok} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
