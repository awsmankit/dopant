import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { BOARDS, KB, MB, GB, KWS_PARAMS, PRECISIONS, fits, fmtBytes, fmtCount, modelBytes } from './edgeAiModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, clamp } from './layout.js';

// The model's size as a bar the learner drags, against the memory that would hold its weights on
// each board. Log scale, because the boards span 32 KB to 8 GB.

const MIN_P = 1000;
const MAX_P = 4e9;
const round2 = (v) => {
  const p = 10 ** Math.floor(Math.log10(v) - 1);
  return Math.round(v / p) * p;
};

export default function ModelFit() {
  const [svgRef, narrow] = useNarrow();
  const [params, setParams] = useState(KWS_PARAMS);
  const [prec, setPrec] = useState('int8');

  const W = narrow ? 360 : 700;
  const fs = narrow ? 15 : 14;
  const M = { l: 14, r: narrow ? 16 : 24 };
  const xs = log10([512, 16 * GB], [M.l, W - M.r]);
  const rowH = 50;
  const top = 74;
  const modelY = top + 22;
  const rows0 = top + rowH + 14;
  const axisY = rows0 + BOARDS.length * rowH + 4;
  const H = axisY + 30;

  const bytes = modelBytes(params, prec);
  const set = (p) => setParams(clamp(round2(p), MIN_P, MAX_P));
  const kwsBytes = modelBytes(KWS_PARAMS, prec);
  const nFit = BOARDS.filter((b) => fits(bytes, b)).length;

  const chip = (key, x) => {
    const on = prec === key;
    const w = narrow ? 150 : 170;
    return (
      <SvgButton key={key} onClick={() => setPrec(key)} label={`${PRECISIONS[key].label}, ${PRECISIONS[key].bytes} bytes per parameter`} pressed={on}>
        <rect x={x} y={8} width={w} height={34} rx="17" fill={on ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="2" />
        <text x={x + w / 2} y={30} textAnchor="middle" fontSize={fs} fontWeight="700" fill={on ? '#fff' : ui.ink}>
          {PRECISIONS[key].label} · {PRECISIONS[key].bytes} {PRECISIONS[key].bytes === 1 ? 'byte' : 'bytes'}
        </text>
      </SvgButton>
    );
  };

  return (
    <FigureFrame
      title="Will the model fit?"
      kind="interactive"
      hint="Drag the end of the orange model bar to change the number of parameters, and click float32 or int8."
      caption="Size = parameters × bytes per parameter. Switching float32 to int8 makes the bar 4 times shorter, but the boards differ by a million times: kilobytes on a microcontroller, gigabytes on a Raspberry Pi."
      illustrative="only the weights are counted. A real model file is a little bigger, and the board also needs working memory and room for its own program."
      description={`${fmtCount(params)} parameters in ${prec} take ${bytes.toLocaleString('en-US')} bytes (${fmtBytes(bytes)}). ${BOARDS.map((b) => `${b.name}, ${fmtBytes(b.store)} of ${b.storeName}: ${fits(bytes, b) ? 'fits' : 'too big'}`).join('. ')}.`}
      controls={
        <>
          <Readout label="Parameters" value={fmtCount(params)} />
          <Readout label="Model size" value={`${fmtCount(params)} × ${PRECISIONS[prec].bytes} = ${fmtCount(bytes)} bytes`} />
          <Readout label="Boards it fits" value={`${nFit} of ${BOARDS.length}`} tone={nFit ? 'good' : 'bad'} />
          <Button onClick={() => setParams(KWS_PARAMS)}>Keyword model (38,600)</Button>
          <Button onClick={() => setParams(1e9)}>1 billion parameters</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Model size against each board's memory">
        {chip('float32', M.l)}
        {chip('int8', M.l + (narrow ? 162 : 184))}

        {/* grid lines */}
        {[KB, MB, GB].map((v) => (
          <line key={v} x1={xs(v)} x2={xs(v)} y1={top} y2={axisY} stroke={ui.grid} strokeWidth="1.5" />
        ))}

        {/* the model */}
        <text x={M.l} y={top + 8} fontSize={fs} fontWeight="800" fill={ui.accent}>
          {`Your model: ${fmtCount(bytes)} bytes = ${fmtBytes(bytes)}`}
        </text>
        <rect x={xs(512)} y={modelY} width={Math.max(2, xs(bytes) - xs(512))} height="18" rx="4" fill={ui.accent} />
        <g>
          <line x1={xs(kwsBytes)} x2={xs(kwsBytes)} y1={modelY - 4} y2={modelY + 22} stroke={ui.ink} strokeWidth="2" />
          {!narrow && <text x={xs(kwsBytes) + 4} y={modelY + 36} fontSize={fs - 2} fill={ui.ink2} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">keyword model</text>}
        </g>
        <DragHandle
          svgRef={svgRef}
          x={xs(bytes)}
          y={modelY + 9}
          axis="x"
          label="Number of parameters"
          valueText={`${fmtCount(params)} parameters, ${fmtBytes(bytes)}`}
          onDrag={({ x }) => set(xs.invert(clamp(x, M.l, W - M.r)) / PRECISIONS[prec].bytes)}
          onStep={(dir, big) => set(params * (big ? 10 : 2) ** dir)}
        />
        <line x1={xs(bytes)} x2={xs(bytes)} y1={modelY + 20} y2={axisY} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 4" />

        {/* boards */}
        {BOARDS.map((b, i) => {
          const y = rows0 + i * rowH;
          const ok = fits(bytes, b);
          const tone = ok ? ui.ok : ui.bad;
          return (
            <g key={b.id}>
              <text x={M.l} y={y + 12} fontSize={fs} fill={ui.ink} stroke={ui.paper} strokeWidth="5" paintOrder="stroke">
                <tspan fontWeight="700">{b.name}</tspan>
                <tspan fill={ui.ink2}>{`  ${fmtBytes(b.store)} ${b.storeName}`}</tspan>
              </text>
              <rect x={xs(512)} y={y + 20} width={xs(b.store) - xs(512)} height="16" rx="4" fill={tone} opacity={ok ? 0.85 : 0.35} />
              <text
                x={ok ? xs(b.store) - 6 : Math.min(W - M.r - 4, xs(b.store) + 8)}
                y={y + 33}
                textAnchor={ok ? 'end' : 'start'}
                fontSize={fs - 1}
                fontWeight="800"
                fill={ok ? '#fff' : ui.bad}
                stroke={ok ? 'none' : ui.paper}
                strokeWidth="5"
                paintOrder="stroke"
              >
                {ok ? 'fits' : 'too big'}
              </text>
            </g>
          );
        })}

        {/* axis */}
        {[
          [KB, '1 KB'],
          [MB, '1 MB'],
          [GB, '1 GB'],
        ].map(([v, t]) => (
          <text key={t} x={xs(v)} y={axisY + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{t}</text>
        ))}
      </svg>
    </FigureFrame>
  );
}
