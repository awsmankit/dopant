import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { FRAME_30FPS, IMAGE_CONV, TARGETS, YESNO_DENSE, convMacs, denseMacs, fmtCount, fmtTime, inferenceSeconds } from './edgeAiModel.js';
import { useNarrow, clamp } from './layout.js';

// Time per answer ≈ MACs ÷ MACs per second, on a log time axis, for every board in the chapter and
// the AI HAT+. The learner drags the amount of work along a MACs scale.

const DENSE = denseMacs(YESNO_DENSE.inputs, YESNO_DENSE.outputs); // 7,840
const CONV = convMacs(IMAGE_CONV); // 636,192
const SNAPS = [
  { macs: DENSE, label: 'dense layer' },
  { macs: CONV, label: 'image layer' },
];
const round2 = (v) => {
  const p = 10 ** Math.floor(Math.log10(v) - 1);
  return Math.round(v / p) * p;
};

export default function LatencyBars() {
  const [svgRef, narrow] = useNarrow();
  const [macs, setMacs] = useState(CONV);

  const W = narrow ? 360 : 700;
  const fs = narrow ? 15 : 14;
  const M = { l: 16, r: narrow ? 18 : 26 };
  const ms = log10([1e3, 1e10], [M.l + 6, W - M.r - 6]);
  const ts = log10([1e-9, 10], [M.l, W - M.r]);
  const mY = 54;
  const rows0 = narrow ? 128 : 118;
  const rowH = 44;
  const axisY = rows0 + TARGETS.length * rowH;
  const H = axisY + 34;

  const set = (x) => {
    const m = ms.invert(clamp(x, ms(1e3), ms(1e10)));
    const near = SNAPS.find((s) => Math.abs(ms(s.macs) - ms(m)) < 10);
    setMacs(near ? near.macs : clamp(round2(m), 1e3, 1e10));
  };
  const step = (dir, big) => setMacs((m) => clamp(round2(m * (big ? 10 : 2) ** dir), 1e3, 1e10));
  const late = TARGETS.filter((t) => inferenceSeconds(macs, t.rate) > FRAME_30FPS).length;

  return (
    <FigureFrame
      title="From MACs to milliseconds"
      kind="interactive"
      hint="Drag the orange marker along the MACs scale to change how much work one answer takes."
      caption="Time ≈ MACs ÷ MACs per second. Each step down the list multiplies the rate, and the 13 TOPS AI HAT+ is about 400,000 times faster than the Uno (6.5 trillion ÷ 16 million), because it has many MAC units working at once."
      illustrative="the processors are assumed to do one MAC per clock cycle on one core, and the AI HAT+ its advertised peak (TOPS ÷ 2). Real code can be several times faster or slower, so measure."
      description={`${fmtCount(macs)} MACs per answer. ${TARGETS.map((t) => `${t.name}: ${fmtTime(inferenceSeconds(macs, t.rate))}`).join('. ')}. ${late} of ${TARGETS.length} are slower than one video frame at 30 frames per second (33 ms).`}
      controls={
        <>
          <Readout label="Work per answer" value={`${fmtCount(macs)} MACs`} />
          <Readout label="Slower than a 30 fps frame" value={`${late} of ${TARGETS.length}`} tone={late ? 'bad' : 'good'} />
          <Button onClick={() => setMacs(DENSE)}>Dense layer (7,840)</Button>
          <Button onClick={() => setMacs(CONV)}>Image layer (636,192)</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Time per answer on each board">
        {/* MACs scale */}
        <text x={M.l} y={20} fontSize={fs} fill={ui.ink}>
          work: <tspan fontWeight="800" fill={ui.accent}>{fmtCount(macs)} MACs</tspan> per answer
        </text>
        <line x1={ms(1e3)} x2={ms(1e10)} y1={mY} y2={mY} stroke={ui.ink2} strokeWidth="4" strokeLinecap="round" />
        {[1e3, 1e6, 1e9].map((v) => (
          <text key={v} x={ms(v)} y={mY + 24} textAnchor={v === 1e3 ? 'start' : 'middle'} fontSize={fs - 2} fill={ui.ink2}>{v === 1e3 ? '1 thousand' : v === 1e6 ? '1 million' : '1 billion'}</text>
        ))}
        {SNAPS.map((s) => (
          <g key={s.label}>
            <line x1={ms(s.macs)} x2={ms(s.macs)} y1={mY - 10} y2={mY + 8} stroke={ui.ink} strokeWidth="2" />
            {!narrow && <text x={ms(s.macs)} y={mY - 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink}>{s.label}</text>}
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={ms(macs)}
          y={mY}
          axis="x"
          label="MACs per answer"
          valueText={`${fmtCount(macs)} MACs`}
          onDrag={({ x }) => set(x)}
          onStep={step}
        />

        {/* deadline */}
        <line x1={ts(FRAME_30FPS)} x2={ts(FRAME_30FPS)} y1={rows0 - 18} y2={axisY} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
        <text x={ts(FRAME_30FPS) - 6} y={rows0 - 22} textAnchor="end" fontSize={fs - 2} fill={ui.bad}>one 30 fps frame, 33 ms</text>

        {/* bars */}
        {TARGETS.map((t, i) => {
          const s = inferenceSeconds(macs, t.rate);
          const y = rows0 + i * rowH;
          const slow = s > FRAME_30FPS;
          const end = ts(clamp(s, 1e-9, 10));
          return (
            <g key={t.id}>
              <text x={M.l} y={y + 10} fontSize={fs - 1} fill={ui.ink}>
                <tspan fontWeight="700">{t.name}</tspan>
                {!narrow && <tspan fill={ui.ink2}>{`  (${t.how})`}</tspan>}
              </text>
              <rect x={ts(1e-9)} y={y + 16} width={Math.max(2, end - ts(1e-9))} height="14" rx="3" fill={slow ? ui.bad : t.id.startsWith('hat') ? ui.accent : ui.blue} opacity="0.85" />
              <text
                x={end > W - M.r - 90 ? end - 6 : end + 6}
                y={y + 28}
                textAnchor={end > W - M.r - 90 ? 'end' : 'start'}
                fontSize={fs - 1}
                fontWeight="800"
                fill={end > W - M.r - 90 ? '#fff' : slow ? ui.bad : ui.ink}
                stroke={end > W - M.r - 90 ? 'none' : ui.paper}
                strokeWidth="5"
                paintOrder="stroke"
              >
                {fmtTime(s)}
              </text>
            </g>
          );
        })}

        {/* time axis */}
        {[
          [1e-9, '1 ns'],
          [1e-6, '1 µs'],
          [1e-3, '1 ms'],
          [1, '1 s'],
        ].map(([v, l]) => (
          <g key={l}>
            <line x1={ts(v)} x2={ts(v)} y1={axisY - 4} y2={axisY + 4} stroke={ui.ink2} />
            <text x={ts(v)} y={axisY + 22} textAnchor={v === 1e-9 ? 'start' : 'middle'} fontSize={fs - 2} fill={ui.ink2}>{l}</text>
          </g>
        ))}
        <line x1={M.l} x2={W - M.r} y1={axisY} y2={axisY} stroke={ui.ink2} />
      </svg>
    </FigureFrame>
  );
}
