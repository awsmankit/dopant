import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Axes, Curve, Dim, Txt } from './Plot.jsx';
import { plotLayout, samples } from './plotModel.js';
import { sineAt, heightOnCircle, phaseDegrees, clamp } from './wavesModel.js';

// A sine wave is the height of a point going steadily round a circle. One turn is one period (20 ms
// here, a 50 Hz wave). The learner drags the dot round the circle and sees the same point on the
// graph; then drags the blue wave's peak to shift it later in time, which is a phase shift.

const PERIOD = 20e-3;
const ms = (t) => `${Number((t * 1e3).toFixed(1))} ms`;
const wrapDeg = (d) => ((d % 360) + 360) % 360;
const wrapT = (t) => ((t % PERIOD) + PERIOD) % PERIOD;

export default function SineCirclePhase() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [angle, setAngle] = useState(60);
  const [shift, setShift] = useState(5e-3);

  const fs = narrow ? 14 : 13;
  const W = narrow ? 400 : 760;
  const P = plotLayout(narrow ? { x: 178, y: 52, w: 200, h: 180, t: [0, PERIOD], v: [-1.25, 1.25] } : { x: 270, y: 52, w: 460, h: 230, t: [0, PERIOD], v: [-1.25, 1.25] });
  const R = P.sy(0) - P.sy(1);
  const cx = narrow ? 80 : 128;
  const cy = P.sy(0);
  const H = P.y + P.h + 58;

  const phase = phaseDegrees(shift, PERIOD);
  const tNow = (angle / 360) * PERIOD;
  const hBlack = heightOnCircle(angle);
  const hBlue = heightOnCircle(angle - phase);
  const pt = (deg) => [cx + R * Math.cos((deg * Math.PI) / 180), cy - R * Math.sin((deg * Math.PI) / 180)];
  const [bx, by] = pt(angle);
  const [ux, uy] = pt(angle - phase);
  const peakT = wrapT(shift + PERIOD / 4);

  const black = (t) => sineAt(t, { period: PERIOD });
  const blue = (t) => sineAt(t, { period: PERIOD, shift });
  const tTicks = [0, 5e-3, 10e-3, 15e-3, 20e-3];

  return (
    <FigureFrame
      title="A sine wave is a point going round a circle"
      kind="interactive"
      hint="Drag the black dot round the circle and follow its height across to the graph. Then drag the blue peak sideways to shift the blue wave later."
      caption="A sine wave is the height of a point turning steadily round a circle: one full turn is one period. Phase is a shift in time, counted in degrees, where a whole cycle is 360°. A wave that runs a quarter of a cycle later is 90° behind."
      description={`A circle and a graph of one 20 ms cycle. The black dot is ${angle}° round the circle, ${ms(tNow)} into the cycle, at a height of ${hBlack.toFixed(2)} of the peak. The blue wave is shifted ${ms(shift)} later, which is ${Math.round(phase)}° behind; its height at the same moment is ${hBlue.toFixed(2)}.`}
      controls={
        <>
          <Readout label="Black dot" value={`${angle}° = ${ms(tNow)}`} />
          <Readout label="Height (× peak)" value={hBlack.toFixed(2)} />
          <Readout label="Blue shift" value={`${ms(shift)} = ${Math.round(phase)}°`} tone="good" />
          <Button onClick={() => setShift(0)}>In step (0°)</Button>
          <Button onClick={() => setShift(5e-3)}>90° behind</Button>
          <Button onClick={() => setShift(10e-3)}>180° (upside down)</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A circle and the sine wave it draws, with a phase-shifted second wave">
        <text x={P.x} y={20} fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? 'one cycle, 20 ms (50 Hz)' : 'one cycle of a 50 Hz wave: one turn = 20 ms'}</text>

        {/* circle */}
        <circle cx={cx} cy={cy} r={R} fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.2" />
        <line x1={cx - R - 6} x2={cx + R + 6} y1={cy} y2={cy} stroke={ui.ink2} />
        <line x1={cx} x2={cx} y1={cy - R - 6} y2={cy + R + 6} stroke={ui.grid} />
        <line x1={cx} y1={cy} x2={ux} y2={uy} stroke={ui.blue} strokeWidth="1.6" />
        <circle cx={ux} cy={uy} r="5" fill={ui.blue} />
        <line x1={cx} y1={cy} x2={bx} y2={by} stroke={ui.ink} strokeWidth="1.6" />
        <line x1={bx} y1={cy} x2={bx} y2={by} stroke={ui.accent} strokeWidth="3" />
        <text x={cx} y={cy - R - 10} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{narrow ? '90°' : '90°, peak'}</text>
        <text x={cx + R - 6} y={cy + 16} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>0°</text>
        <text x={cx} y={cy + R + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>270°</text>

        {/* projection lines */}
        <line x1={bx} x2={P.sx(tNow)} y1={by} y2={P.sy(hBlack)} stroke={ui.accent} strokeDasharray="4 4" opacity="0.8" />

        <Axes P={P} tTicks={tTicks} fmtT={(t) => (t === 0 ? '0' : ms(t))} tLabel="time" fs={fs}>
          <Curve P={P} points={samples(blue, 0, PERIOD, 300)} color={ui.blue} width={2} opacity={0.85} />
          <Curve P={P} points={samples(black, 0, PERIOD, 300)} />
          <line x1={P.sx(tNow)} x2={P.sx(tNow)} y1={P.y} y2={P.y + P.h} stroke={ui.ink} strokeDasharray="3 3" opacity="0.5" />
          <line x1={P.sx(tNow)} x2={P.sx(tNow)} y1={P.sy(0)} y2={P.sy(hBlack)} stroke={ui.accent} strokeWidth="3" />
          <circle cx={P.sx(tNow)} cy={P.sy(hBlack)} r="5" fill={ui.ink} />
          <circle cx={P.sx(tNow)} cy={P.sy(hBlue)} r="4" fill={ui.blue} />
        </Axes>
        <text x={P.x - 6} y={P.sy(1) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{narrow ? '' : '+peak'}</text>
        <text x={P.x - 6} y={P.sy(-1) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{narrow ? '' : '−peak'}</text>

        {/* shift between the two peaks */}
        {shift > 0.2e-3 && peakT > PERIOD / 4 && (
          <>
            <Dim x1={P.sx(PERIOD / 4)} x2={P.sx(peakT)} y1={P.sy(1.13)} y2={P.sy(1.13)} color={ui.blue} tick={4} />
            <Txt x={(P.sx(PERIOD / 4) + P.sx(peakT)) / 2} y={P.sy(1.13) - 6} fs={fs - 1} anchor="middle" color={ui.blue}>{`${ms(shift)} later = ${Math.round(phase)}°`}</Txt>
          </>
        )}

        <DragHandle
          svgRef={svgRef}
          x={bx}
          y={by}
          axis="xy"
          label="Point on the circle (angle)"
          valueText={`${angle} degrees, ${ms(tNow)} into the cycle`}
          onDrag={(p) => setAngle(Math.round(wrapDeg((Math.atan2(cy - p.y, p.x - cx) * 180) / Math.PI) / 5) * 5 % 360)}
          onStep={(dir, big) => setAngle(wrapDeg(angle + dir * (big ? 45 : 5)))}
        >
          <circle r="11" fill={ui.ink} opacity="0.18" className="fk-drag__halo" />
          <circle r="7" fill={ui.ink} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={P.sx(peakT)}
          y={P.sy(1)}
          axis="x"
          label="Shift of the blue wave"
          valueText={`${ms(shift)} later, ${Math.round(phase)} degrees`}
          onDrag={(p) => setShift(Math.round(wrapT(clamp(P.sx.invert(p.x), 0, PERIOD) - PERIOD / 4) * 2e3) / 2e3 % PERIOD)}
          onStep={(dir, big) => setShift(wrapT(Math.round((shift + dir * (big ? 5e-3 : 0.5e-3)) * 2e3) / 2e3))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
