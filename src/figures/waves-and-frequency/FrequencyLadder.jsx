import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, decadeTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { EXAMPLES, AUDIO, LADDER, snapFrequency, periodOf, fmtHz, fmtS, countWords } from './wavesModel.js';

// A ladder of real frequencies on a log axis (each step up is ten times faster), with the matching
// period beside every rung. The learner drags the pointer up and down; it snaps onto the examples.

export default function FrequencyLadder() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [f, setF] = useState(50);

  const fs = narrow ? 13 : 13;
  const W = narrow ? 400 : 640;
  const ax = narrow ? 138 : 190;
  const px = ax - (narrow ? 78 : 84); // right edge of the period column
  const top = 44;
  const bottom = 404;
  const H = bottom + 30;
  const y = log10([LADDER.lo, LADDER.hi], [bottom, top]);
  const ticks = decadeTicks(LADDER.lo, LADDER.hi);
  const lx = ax + 32;
  const T = periodOf(f);

  const rungs = [
    { f: 1, label: EXAMPLES.find((e) => e.id === 'one').label },
    { f: 55, label: 'mains: 50 or 60 Hz, by country', ticks: [50, 60] },
    { f: 1e6, label: EXAMPLES.find((e) => e.id === 'square').label },
    { f: 16e6, label: EXAMPLES.find((e) => e.id === 'clock').label },
  ];
  const audioMid = Math.sqrt(AUDIO.lo * AUDIO.hi);
  const set = (v) => setF(snapFrequency(v));

  return (
    <FigureFrame
      title="From mains to a chip clock: a ladder of frequencies"
      kind="interactive"
      hint="Drag the orange pointer up the ladder. It snaps onto mains, sound and the Arduino clock; read the period beside each frequency."
      caption="Each step up this ladder is ten times faster, so mains at 50 Hz and a 16 MHz chip clock fit on one drawing. As the frequency goes up, the period goes down by the same factor: 50 Hz lasts 20 ms a cycle, 16 MHz only 62.5 ns."
      description={`A vertical log scale from 1 Hz to 100 MHz with the period beside each step (1 s down to 10 ns). Marked: 1 Hz; mains at 50 Hz or 60 Hz; the band of hearing from 20 Hz to 20 kHz; 1 MHz; the Arduino Uno's 16 MHz clock. Selected: ${fmtHz(f)}, period ${fmtS(T)}, ${countWords(f)} cycles each second.`}
      controls={
        <>
          <Readout label="Frequency f" value={fmtHz(f)} />
          <Readout label="Period T = 1 ÷ f" value={fmtS(T)} tone="good" />
          <Readout label="Cycles each second" value={countWords(f)} />
          <Button onClick={() => setF(50)}>Mains 50 Hz</Button>
          <Button onClick={() => setF(16e6)}>16 MHz clock</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Ladder of frequencies on a log scale">
        <text x={px} y={20} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink2}>period</text>
        <text x={ax - 10} y={20} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>frequency</text>
        <line x1={ax} x2={ax} y1={top - 10} y2={bottom + 6} stroke={ui.ink} strokeWidth="2" />
        <path d={`M${ax - 6},${top - 4} L${ax},${top - 16} L${ax + 6},${top - 4} Z`} fill={ui.ink} />
        <text x={ax + 10} y={top - 14} fontSize={fs - 2} fill={ui.ink2}>faster</text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={ax - 6} x2={ax} y1={y(t)} y2={y(t)} stroke={ui.ink} strokeWidth="1.5" />
            <text x={ax - 10} y={y(t) + 4} textAnchor="end" fontSize={fs} fill={ui.ink} className="fk-num">{fmtHz(t)}</text>
            <text x={px} y={y(t) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2} className="fk-num">{fmtS(periodOf(t))}</text>
          </g>
        ))}

        {/* band of hearing */}
        <rect x={ax + 10} y={y(AUDIO.hi)} width="10" height={y(AUDIO.lo) - y(AUDIO.hi)} rx="4" fill={ui.blue} opacity="0.75" />
        <text x={lx} y={y(audioMid) - 4} fontSize={fs} fill={ui.blue} fontWeight="700">
          <tspan x={lx}>sound you can hear:</tspan>
          <tspan x={lx} dy={fs + 3}>20 Hz to 20 kHz</tspan>
        </text>

        {rungs.map((r) => (
          <g key={r.label}>
            {(r.ticks ?? [r.f]).map((tf) => (
              <circle key={tf} cx={ax} cy={y(tf)} r="4" fill={ui.ink} />
            ))}
            <line x1={ax + 4} x2={lx - 4} y1={y(r.f)} y2={y(r.f)} stroke={ui.ink2} strokeDasharray="2 3" />
            <text x={lx} y={y(r.f) + 4} fontSize={fs} fill={ui.ink}>{r.label}</text>
          </g>
        ))}

        <rect x={px - 52} y={y(f) - 11} width={ax - px + 52} height="22" rx="4" fill={ui.accent} opacity="0.14" />
        <text x={px} y={y(f) + 4} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.accent} stroke="#f8ecd6" strokeWidth="4" paintOrder="stroke" className="fk-num">{fmtS(T)}</text>
        <text x={ax - 16} y={y(f) + 4} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.accent} stroke="#f8ecd6" strokeWidth="4" paintOrder="stroke" className="fk-num">{fmtHz(f)}</text>
        <DragHandle
          svgRef={svgRef}
          x={ax}
          y={y(f)}
          axis="y"
          label="Frequency pointer"
          valueText={`${fmtHz(f)}, period ${fmtS(T)}`}
          onDrag={(p) => set(y.invert(Math.min(bottom, Math.max(top, p.y))))}
          onStep={(dir, big) => set(Math.min(LADDER.hi, Math.max(LADDER.lo, f * 10 ** (dir * (big ? 1 : 0.1)))))}
        >
          <circle r="12" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <path d="M-12,-8 L4,0 L-12,8 Z" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
