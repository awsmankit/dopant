import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { BLINK_CODE, BLINK_HALF_MS, blinkSteps, blinkLevel, stepAtTime } from './mcuModel.js';

// The blink sketch beside the pin 13 trace it produces. Drag the time cursor along the trace (or step
// through): the line running at that moment lights up, and setup() is seen to run once while loop()
// repeats.

const PASSES = 3;
const T_END = PASSES * 2 * BLINK_HALF_MS;
const MONO = 'ui-monospace, Menlo, monospace';

export default function BlinkSketchTrace() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const steps = useMemo(() => blinkSteps(PASSES), []);
  const stepper = useStepper(steps.length, { intervalMs: 1100 });
  const [dragT, setDragT] = useState(null);
  const { step } = stepper;

  const s = steps[step];
  const t = dragT ?? (step === 0 ? 0 : s.t1);
  const wrap = (fn) => () => {
    setDragT(null);
    fn();
  };
  const controlled = { ...stepper, next: wrap(stepper.next), prev: wrap(stepper.prev), reset: wrap(stepper.reset), play: wrap(stepper.play), setStep: (n) => { setDragT(null); stepper.setStep(n); } };

  // layout
  const W = narrow ? 420 : 680;
  const code = narrow ? { x: 14, y: 14, w: 392, lh: 21 } : { x: 10, y: 30, w: 260, lh: 22 };
  const codeH = BLINK_CODE.length * code.lh + 16;
  const P = narrow ? { x: 46, y: code.y + codeH + 46, w: 350, h: 110 } : { x: 330, y: 70, w: 330, h: 150 };
  const H = P.y + P.h + 56;
  const fs = narrow ? 13 : 12;
  const xt = (ms) => P.x + (ms / T_END) * P.w;
  const yl = (lvl) => (lvl ? P.y + 14 : P.y + P.h - 14);

  // trace up to the cursor: an edge is drawn once its digitalWrite has run
  const level = step === 0 ? 0 : s.level;
  const isWrite = s.t0 === s.t1;
  const pts = [];
  if (step > 0) {
    pts.push([xt(0), yl(0)]);
    for (let e = 0; e < t || (isWrite && e === t); e += BLINK_HALF_MS) {
      pts.push([xt(e), yl(e === 0 ? 0 : blinkLevel(e - 1))], [xt(e), yl(blinkLevel(e))]);
    }
    pts.push([xt(t), yl(level)]);
  }
  const onDrag = ({ x }) => {
    const ms = Math.max(0, Math.min(T_END, ((x - P.x) / P.w) * T_END));
    const i = stepAtTime(steps, ms);
    setDragT(steps[i].t0 === steps[i].t1 ? steps[i].t0 : ms);
    stepper.pause();
    stepper.setStep(i);
  };
  const onStep = (dir, big) => controlled.setStep(step + dir * (big ? 4 : 1));
  const inSetup = s.line <= 2;

  return (
    <FigureFrame
      title="setup() once, then loop() forever"
      kind="animation"
      hint="Drag the orange time cursor along the pin trace, or press Play."
      caption="setup() runs once after reset. loop() then runs again and again: HIGH, wait 500 ms, LOW, wait 500 ms. The writes take microseconds; nearly all the time is spent waiting in delay()."
      description={`Blink sketch on pin 13. At ${Math.round(t)} ms the line running is "${BLINK_CODE[s.line].trim()}". setup() has run once; loop() is on pass ${s.pass}. The pin is ${level ? 'HIGH at 5 V' : 'LOW at 0 V'}.`}
      controls={<StepControls stepper={controlled} count={steps.length} caption={s.caption} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The blink sketch and the pin 13 voltage over time">
        {/* code */}
        <rect x={code.x} y={code.y} width={code.w} height={codeH} rx="8" fill="#2e1f14" />
        {BLINK_CODE.map((ln, i) => {
          const y = code.y + 8 + i * code.lh;
          const on = i === s.line;
          return (
            <g key={i}>
              {on && <rect x={code.x + 4} y={y} width={code.w - 8} height={code.lh} rx="4" fill={ui.accent} />}
              <text x={code.x + 12} y={y + code.lh - 6} fontSize={narrow ? 14 : 13.5} style={{ fontFamily: MONO, whiteSpace: 'pre' }} fill={on ? '#fff' : '#fbeed6'} fontWeight={on ? 700 : 400}>
                {ln.replace(/ /g, '\u00a0')}
              </text>
            </g>
          );
        })}
        {/* run counters */}
        <text x={narrow ? code.x : P.x} y={narrow ? code.y + codeH + 22 : 34} fontSize={fs + 1} fontWeight="700" fill={inSetup ? ui.accent : ui.ink}>
          setup() runs: 1
          <tspan dx="18" fill={inSetup ? ui.ink : ui.accent}>loop() pass: {s.pass || '–'}</tspan>
        </text>

        {/* pin trace */}
        <text x={P.x} y={P.y - 10} fontSize={fs} fill={ui.ink2}>pin 13</text>
        <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="#fffaf0" stroke={ui.grid} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <rect key={k} x={xt(k * BLINK_HALF_MS)} y={P.y} width={xt(BLINK_HALF_MS) - P.x} height={P.h} fill={k % 2 ? signal.low : signal.high} opacity="0.05" />
        ))}
        {[0, 1000, 2000, 3000].map((ms) => (
          <g key={ms}>
            <line x1={xt(ms)} x2={xt(ms)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} />
            <text x={xt(ms)} y={P.y + P.h + 16} fontSize={fs} textAnchor="middle" fill={ui.ink2}>{ms}</text>
          </g>
        ))}
        <text x={P.x + P.w} y={P.y + P.h + 32} fontSize={fs} textAnchor="end" fill={ui.ink2}>time (ms)</text>
        <text x={P.x - 6} y={yl(1) + 4} fontSize={fs} textAnchor="end" fill={signal.high}>5 V</text>
        <text x={P.x - 6} y={yl(0) + 4} fontSize={fs} textAnchor="end" fill={signal.low}>0 V</text>
        {pts.length > 0 && <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={ui.ink} strokeWidth="3" strokeLinejoin="round" />}
        <line x1={xt(t)} x2={xt(t)} y1={P.y - 4} y2={P.y + P.h} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 3" />
        <DragHandle
          svgRef={svgRef}
          x={xt(t)}
          y={P.y + P.h}
          axis="x"
          label="Time cursor"
          valueText={`${Math.round(t)} ms, ${BLINK_CODE[s.line].trim()}`}
          onDrag={onDrag}
          onStep={onStep}
        />
      </svg>
    </FigureFrame>
  );
}
