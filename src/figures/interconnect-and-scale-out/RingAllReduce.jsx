import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, series } from '../kit/theme.js';
import { ringAllReduce, ringBytesPerGpu } from './interconnectModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, bytesText } from './format.js';

// Ring all-reduce, step by step. Each GPU's data is cut into N chunks (A, B, C, ...). Each chunk cell shows
// one coloured stripe per GPU whose numbers it already contains; a fully summed chunk has every stripe and a
// green outline. The learner steps with the controls or by clicking the middle of the ring, and adds or
// removes GPUs with the buttons on the drawing.

const LETTERS = 'ABCDEF';
const GPU_COLORS = [series[1], series[2], series[3], series[4], series[5], '#5a8f9e'];
const S = 1e9; // 1 GB of gradients per GPU

function caption(step, n) {
  if (step.phase === 'start') return `Start: each of the ${n} GPUs holds its own gradients (one colour each), cut into ${n} chunks. Every GPU needs the sum of all of them.`;
  if (step.phase === 'reduce-scatter') {
    const last = step.index === n - 1;
    return `Reduce-scatter, step ${step.index} of ${n - 1}: every GPU sends one chunk to its right-hand neighbour, which adds it to its own copy. All ${n} links are busy at once.${last ? ' Now each GPU owns one chunk that is fully summed (green outline).' : ''}`;
  }
  const last = step.index === n - 1;
  return `All-gather, step ${step.index} of ${n - 1}: every GPU passes a finished chunk to its neighbour, which copies it.${last ? ' Done: every GPU holds every chunk, fully summed.' : ''}`;
}

export default function RingAllReduce() {
  const narrow = useNarrow();
  const [n, setN] = useState(4);
  const run = useMemo(() => ringAllReduce(n), [n]);
  const count = run.steps.length;
  const stepper = useStepper(count, { intervalMs: 1400 });
  const step = run.steps[Math.min(stepper.step, count - 1)];
  // A new ring (new N) starts again from step 0.
  const onAdd = () => {
    stepper.reset();
    setN((v) => Math.min(6, v + 1));
  };
  const onRemove = () => {
    stepper.reset();
    setN((v) => Math.max(2, v - 1));
  };

  const W = narrow ? 420 : 600;
  const cellW = n <= 4 ? 22 : n === 5 ? 18 : 16;
  const cellH = 30;
  const boxW = n * cellW + 12;
  const boxH = cellH + 34;
  const R = n <= 4 ? 148 : n === 5 ? 160 : 176;
  const cy = 56 + R + boxH / 2 + 4;
  const H = cy + R + boxH / 2 + 24;
  const cx = W / 2;
  const fs = narrow ? 15 : 13;
  const angle = (r) => -Math.PI / 2 + (r * 2 * Math.PI) / n;
  const at = (r) => [cx + R * Math.cos(angle(r)), cy + R * Math.sin(angle(r))];
  const phaseColor = step.phase === 'all-gather' ? ui.blue : ui.accent;

  return (
    <FigureFrame
      title="Ring all-reduce, one chunk at a time"
      kind="animation"
      hint="Press Next, or click the middle of the ring, to move every chunk one GPU along. Use + and − to change the number of GPUs."
      caption={`Each GPU sends 2(N − 1) chunks of 1/N of the data: here ${2 * (n - 1)} × 1/${n} = ${Number(((2 * (n - 1)) / n).toFixed(2))} times its data. With more GPUs that creeps towards 2, never more.`}
      illustrative="each GPU starts with 1 GB of gradients; the stripes stand for whose numbers a chunk already includes."
      description={`${n} GPUs in a ring. ${caption(step, n)} Each GPU has sent ${step.chunksSentPerGpu} chunks so far, ${bytesText((step.chunksSentPerGpu * S) / n)} of its 1 GB.`}
      controls={
        <>
          <StepControls stepper={stepper} count={count} caption={caption(step, n)} />
          <Readout label="Phase" value={step.phase === 'start' ? 'start' : step.phase} />
          <Readout label="Sent per GPU so far" value={`${step.chunksSentPerGpu} chunks, ${bytesText((step.chunksSentPerGpu * S) / n)}`} />
          <Readout label="At the end" value={`${2 * (n - 1)} chunks, ${bytesText(ringBytesPerGpu(n, S))}`} tone="good" />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Ring all-reduce over ${n} GPUs`}>
        <defs>
          <marker id="rar-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 Z" fill={phaseColor} />
          </marker>
        </defs>
        {/* the ring itself */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#dfc59a" strokeWidth="2" strokeDasharray="5 5" />

        {/* click target in the middle */}
        <SvgButton label="Next step" onClick={() => (stepper.step >= count - 1 ? stepper.reset() : stepper.next())}>
          <circle cx={cx} cy={cy} r={narrow ? 62 : 56} fill="#fffaf0" stroke={phaseColor} strokeWidth="2" />
          <text x={cx} y={cy - 6} textAnchor="middle" fontSize={fs} fontWeight="800" fill={phaseColor}>
            {step.phase === 'start' ? 'start' : step.phase === 'reduce-scatter' ? 'add' : 'copy'}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
            {stepper.step >= count - 1 ? 'click: restart' : 'click: next'}
          </text>
        </SvgButton>

        {/* GPUs with their chunks */}
        {Array.from({ length: n }, (_, r) => {
          const [x, y] = at(r);
          const bx = x - boxW / 2;
          const by = y - boxH / 2;
          const sending = step.sends.find((s) => s.from === r);
          const receiving = step.sends.find((s) => s.to === r);
          return (
            <g key={r}>
              <rect x={bx} y={by} width={boxW} height={boxH} rx="8" fill="#fff" stroke={GPU_COLORS[r]} strokeWidth="2.5" />
              <text x={bx + 7} y={by + 16} fontSize={fs - 1} fontWeight="800" fill={GPU_COLORS[r]}>{`GPU ${r}`}</text>
              {Array.from({ length: n }, (_, c) => {
                const mask = step.holds[r][c];
                const done = mask === run.full;
                const x0 = bx + 6 + c * cellW;
                const y0 = by + 24;
                const isOut = sending && sending.chunk === c;
                const isIn = receiving && receiving.chunk === c;
                return (
                  <g key={c}>
                    {Array.from({ length: n }, (_, g) => (
                      <rect key={g} x={x0 + 1} y={y0 + (g * (cellH - 2)) / n + 1} width={cellW - 4} height={(cellH - 2) / n} fill={mask & (1 << g) ? GPU_COLORS[g] : '#f3e6cf'} />
                    ))}
                    <rect
                      x={x0}
                      y={y0}
                      width={cellW - 2}
                      height={cellH}
                      fill="none"
                      stroke={done ? ui.ok : isOut || isIn ? phaseColor : '#c9b89a'}
                      strokeWidth={done ? 3 : isOut || isIn ? 2.5 : 1}
                      strokeDasharray={isOut && !done ? '3 2' : undefined}
                    />
                    <text x={x0 + cellW / 2 - 1} y={by + boxH + 14} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>{LETTERS[c]}</text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* transfers of this step */}
        {step.sends.map((s) => {
          const gapA = Math.min(0.36, (boxW / 2 + 6) / R);
          const a0 = angle(s.from) + gapA;
          const a1 = angle(s.to) - gapA;
          const p0 = [cx + R * Math.cos(a0), cy + R * Math.sin(a0)];
          const p1 = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
          const am = (angle(s.from) + angle(s.from) + (2 * Math.PI) / n) / 2;
          const lx = cx + (R + (narrow ? 4 : 2)) * Math.cos(am);
          const ly = cy + (R + (narrow ? 4 : 2)) * Math.sin(am);
          const large = (2 * Math.PI) / n - 2 * gapA > Math.PI ? 1 : 0;
          return (
            <g key={`${s.from}-${s.to}`}>
              <path d={`M${p0[0]},${p0[1]} A${R},${R} 0 ${large} 1 ${p1[0]},${p1[1]}`} fill="none" stroke={phaseColor} strokeWidth="3.5" markerEnd="url(#rar-arrow)" />
              <circle cx={lx} cy={ly} r="13" fill={phaseColor} />
              <text x={lx} y={ly + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">{LETTERS[s.chunk]}</text>
            </g>
          );
        })}

        {/* GPU count buttons */}
        <SvgButton label="Remove a GPU" onClick={onRemove}>
          <rect x={12} y={10} width="40" height="34" rx="8" fill="#fffaf0" stroke={n <= 2 ? '#dfc59a' : ui.accent} strokeWidth="1.5" />
          <text x={32} y={34} textAnchor="middle" fontSize="22" fontWeight="800" fill={n <= 2 ? '#c9b89a' : ui.accent}>−</text>
        </SvgButton>
        <text x={60} y={33} fontSize={fs} fontWeight="800" fill={ui.ink}>{`${n} GPUs`}</text>
        <SvgButton label="Add a GPU" onClick={onAdd}>
          <rect x={130} y={10} width="40" height="34" rx="8" fill="#fffaf0" stroke={n >= 6 ? '#dfc59a' : ui.accent} strokeWidth="1.5" />
          <text x={150} y={34} textAnchor="middle" fontSize="22" fontWeight="800" fill={n >= 6 ? '#c9b89a' : ui.accent}>+</text>
        </SvgButton>
      </svg>
    </FigureFrame>
  );
}
