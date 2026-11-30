import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { ringAllReduceTime, crossoverBytes, ringBytesPerGpu } from './interconnectModel.js';
import { useNarrow, bytesText, timeText } from './format.js';

// Time of a ring all-reduce against message size, from the α–β model. The flat blue line is the latency
// part, 2(N − 1)·α; the green slope is the bandwidth part, 2(N − 1)/N · S / B; the black curve is their sum.
// Drag the orange dot along the curve to change the message size, and drag the blue dot up the latency line
// to put more GPUs in the ring.

const ALPHA = 5e-6; // s per message, assumed
const BW = 50e9; // bytes/s each way: a 400 Gb/s network card
const SIZES = [1e4, 1e10];
const TIMES = [1e-6, 1];
const N_OPTIONS = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024];

export default function AllReduceTime() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [bytes, setBytes] = useState(4e6);
  const [nIdx, setNIdx] = useState(5);
  const n = N_OPTIONS[nIdx];
  const t = ringAllReduceTime({ n, bytes, bw: BW, alpha: ALPHA });
  const star = crossoverBytes(n, ALPHA, BW);

  const W = narrow ? 420 : 640;
  const H = narrow ? 400 : 380;
  const fs = narrow ? 15 : 13;
  const M = { l: narrow ? 58 : 62, r: 16, t: 26, b: 46 };
  const xs = log10(SIZES, [M.l, W - M.r]);
  const ys = log10(TIMES, [H - M.b, M.t]);
  const clampY = (v) => Math.max(M.t, Math.min(H - M.b, ys(Math.max(TIMES[0], Math.min(TIMES[1], v)))));

  const curve = (fn) => {
    const pts = [];
    for (let e = 4; e <= 10.0001; e += 0.05) {
      const s = 10 ** e;
      const v = fn(ringAllReduceTime({ n, bytes: s, bw: BW, alpha: ALPHA }));
      if (v >= TIMES[0] && v <= TIMES[1]) pts.push(`${xs(s).toFixed(1)},${ys(v).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const latY = ys(t.latency);
  const nHandleX = M.l + 26;
  const setNFromY = (y) => {
    let best = 0;
    for (let i = 0; i < N_OPTIONS.length; i++) {
      const yi = ys(2 * (N_OPTIONS[i] - 1) * ALPHA);
      if (Math.abs(yi - y) < Math.abs(ys(2 * (N_OPTIONS[best] - 1) * ALPHA) - y)) best = i;
    }
    setNIdx(best);
  };
  const starX = xs(star);

  return (
    <FigureFrame
      title="What an all-reduce costs"
      kind="interactive"
      hint="Drag the orange dot along the curve to change the message size; drag the blue dot up the flat line to add GPUs."
      caption="Left of the dotted line, the fixed start-up cost of each step (latency) dominates, and it grows with the number of GPUs. Right of it, bandwidth dominates, and that part hardly changes with more GPUs."
      illustrative={`latency α = 5 µs per step and B = 50 GB/s each way (a 400 Gb/s network card) are assumed round numbers; real libraries switch to other algorithms, such as trees, for small messages.`}
      description={`${n} GPUs, ${bytesText(bytes)} per GPU: latency part ${timeText(t.latency)}, bandwidth part ${timeText(t.bandwidth)}, total ${timeText(t.total)}, limited by ${t.limitedBy}. The two parts are equal at ${bytesText(star)} (N × α × B).`}
      controls={
        <>
          <Readout label="GPUs in the ring" value={n} />
          <Readout label="Data per GPU" value={bytesText(bytes)} />
          <Readout label="Latency part" value={timeText(t.latency)} tone={t.limitedBy === 'latency' ? 'bad' : undefined} />
          <Readout label="Bandwidth part" value={timeText(t.bandwidth)} tone={t.limitedBy === 'bandwidth' ? 'good' : undefined} />
          <Readout label="Total" value={timeText(t.total)} />
          <Readout label="Sent per GPU" value={bytesText(ringBytesPerGpu(n, bytes))} />
          <Button onClick={() => { setBytes(4e6); setNIdx(5); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="All-reduce time against message size">
        {[1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{timeText(v)}</text>
          </g>
        ))}
        {[1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10].filter((v, i) => !narrow || i % 2 === 0).map((v) => (
          <text key={`x${v}`} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{bytesText(v)}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 8} textAnchor="middle" fontSize={fs} fill={ui.ink}>data per GPU (log scale)</text>
        <text x={M.l} y={M.t - 10} fontSize={fs} fill={ui.ink}>time (log scale)</text>

        {starX > M.l && starX < W - M.r && (
          <g>
            <line x1={starX} x2={starX} y1={M.t} y2={H - M.b} stroke={ui.ink2} strokeDasharray="2 4" strokeWidth="1.5" />
            <text x={starX + 5} y={H - M.b - 8} fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>{`N·α·B = ${bytesText(star)}`}</text>
          </g>
        )}
        <polyline points={curve((r) => r.latency)} fill="none" stroke={ui.blue} strokeWidth="2.5" strokeDasharray="7 4" />
        <polyline points={curve((r) => r.bandwidth)} fill="none" stroke={ui.ok} strokeWidth="2.5" strokeDasharray="7 4" />
        <polyline points={curve((r) => r.total)} fill="none" stroke={ui.ink} strokeWidth="3" />
        <text x={W - M.r - 4} y={narrow ? latY + 20 : latY - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.blue}>{`latency: 2(N − 1)·α`}</text>
        <text x={xs(1e6) + 10} y={clampY(ringAllReduceTime({ n, bytes: 1e6, bw: BW, alpha: ALPHA }).bandwidth) + 20} fontSize={fs} fontWeight="700" fill={ui.ok}>{narrow ? 'bandwidth' : 'bandwidth: 2(N − 1)/N · S/B'}</text>

        <DragHandle
          svgRef={svgRef}
          x={nHandleX}
          y={latY}
          axis="y"
          label="Number of GPUs in the ring"
          valueText={`${n} GPUs`}
          onDrag={({ y }) => setNFromY(y)}
          onStep={(dir) => setNIdx((i) => Math.max(0, Math.min(N_OPTIONS.length - 1, i + dir)))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <text x={nHandleX + 14} y={latY + 20} fontSize={fs} fontWeight="800" fill={ui.blue}>{`N = ${n}`}</text>

        <DragHandle
          svgRef={svgRef}
          x={xs(bytes)}
          y={clampY(t.total)}
          axis="x"
          label="Data per GPU"
          valueText={bytesText(bytes)}
          onDrag={({ x }) => setBytes(Number(Math.min(SIZES[1], Math.max(SIZES[0], xs.invert(x))).toPrecision(2)))}
          onStep={(dir, big) => setBytes((v) => Math.min(SIZES[1], Math.max(SIZES[0], Number((v * (dir > 0 ? (big ? 10 : 2) : big ? 0.1 : 0.5)).toPrecision(2)))))}
        />
        <text
          x={xs(bytes) + (xs(bytes) > W - 150 ? -14 : 14)}
          y={clampY(t.total) - 18}
          textAnchor={xs(bytes) > W - 150 ? 'end' : 'start'}
          fontSize={fs}
          fontWeight="800"
          fill={ui.accent}
          stroke={ui.paper}
          strokeWidth="4"
          paintOrder="stroke"
        >
          {`${timeText(t.total)}, ${t.limitedBy}-bound`}
        </text>
      </svg>
    </FigureFrame>
  );
}
