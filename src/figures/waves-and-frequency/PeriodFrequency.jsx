import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Axes, Curve, Dim, Txt } from './Plot.jsx';
import { plotLayout, samples } from './plotModel.js';
import { sineAt, frequencyOf, fullCycles, clamp, TIME_UNITS } from './wavesModel.js';

// Period and frequency. The learner drags the end of the first cycle to set the period T; the graph
// always shows one unit of time (1 s, 1 ms or 1 µs), and the full cycles that fit are numbered, so
// "cycles per unit of time" and "1 ÷ T" are visibly the same number.

const num = (x) => `${Number(x.toPrecision(3))}`;

export default function PeriodFrequency() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [T, setT] = useState(0.25); // in the chosen unit
  const [unit, setUnit] = useState('s');
  const U = TIME_UNITS[unit];

  const fs = narrow ? 14 : 13;
  const W = narrow ? 400 : 760;
  const P = plotLayout(narrow ? { x: 24, y: 58, w: 360, h: 150, t: [0, 1], v: [-1.25, 1.25] } : { x: 30, y: 58, w: 700, h: 190, t: [0, 1], v: [-1.25, 1.25] });
  const H = P.y + P.h + 52;

  const f = frequencyOf(T);
  const n = fullCycles(1, T);
  const bands = Array.from({ length: n }, (_, i) => i);
  const wave = (t) => sineAt(t, { peak: 1, period: T });
  const tTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <FigureFrame
      title="Count the cycles in one second: that is the frequency"
      kind="interactive"
      hint="Drag the orange handle at the end of the first cycle to make each cycle shorter or longer, then switch the time unit."
      caption="The period T is the time one cycle takes. The frequency f is how many cycles fit in one second, so f = 1 ÷ T. The unit is the hertz (Hz), one cycle per second. The same picture in milliseconds gives kilohertz, and in microseconds gives megahertz."
      description={`A sine wave over 1 ${U.word}. Each cycle lasts ${num(T)} ${U.time}, so ${n} full cycles fit, and the frequency is 1 ÷ ${num(T)} ${U.time} = ${num(f)} ${U.freq}.`}
      controls={
        <>
          <Segmented
            label="Time axis in"
            value={unit}
            onChange={setUnit}
            options={[{ value: 's', label: 'seconds' }, { value: 'ms', label: 'milliseconds' }, { value: 'us', label: 'microseconds' }]}
          />
          <Readout label="Period T" value={`${num(T)} ${U.time}`} />
          <Readout label={`Full cycles in 1 ${U.time}`} value={`${n}`} />
          <Readout label="Frequency f = 1 ÷ T" value={`${num(f)} ${U.freq}`} tone="good" />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Sine wave with an adjustable period">
        <text x={P.x} y={20} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
          {`f = 1 ÷ ${num(T)} ${U.time} = ${num(f)} ${U.freq}`}
        </text>
        <text x={P.x} y={40} fontSize={fs - 1} fill={ui.ink2}>{`${n} full cycle${n === 1 ? '' : 's'} fit in one ${U.word}`}</text>
        <Axes P={P} tTicks={tTicks} fmtT={(t) => `${t} ${U.time}`} tLabel="time" fs={fs}>
          {bands.map((i) => (
            <g key={i}>
              <rect x={P.sx(i * T)} y={P.y} width={P.sx(T) - P.sx(0)} height={P.h} fill={i % 2 ? ui.accent : ui.blue} opacity="0.07" />
              {P.sx(T) - P.sx(0) > 16 && (
                <text x={P.sx((i + 0.5) * T)} y={P.y + P.h - 6} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>{i + 1}</text>
              )}
            </g>
          ))}
          <Curve P={P} points={samples(wave, 0, 1, 900)} />
        </Axes>
        <Dim x1={P.sx(0)} x2={P.sx(T)} y1={P.y + 10} y2={P.y + 10} color={ui.accent} />
        <Txt x={P.sx(T) + 8} y={P.y + 15} fs={fs - 1} color={ui.accent}>{`T = ${num(T)} ${U.time}`}</Txt>
        <DragHandle
          svgRef={svgRef}
          x={P.sx(T)}
          y={P.sy(0)}
          axis="x"
          label="Period of one cycle"
          valueText={`${num(T)} ${U.time}, frequency ${num(f)} ${U.freq}`}
          onDrag={(p) => setT(Math.round(clamp(P.sx.invert(p.x), 0.05, 1) * 100) / 100)}
          onStep={(dir, big) => setT(Math.round(clamp(T + dir * (big ? 0.05 : 0.01), 0.05, 1) * 100) / 100)}
        />
      </svg>
    </FigureFrame>
  );
}
