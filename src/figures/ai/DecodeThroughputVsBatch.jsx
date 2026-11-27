import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { decodeStep, cacheLimitTokensPerS, capacitySequences, weightsOnlyComputeBatch, kvBytesPerSequence, fmt, fmtInt } from './rooflineModel.js';
import { LogTicksX, LogTicksY, HaloText } from './PlotAxes.jsx';
import { useNarrow } from './useNarrow.js';

// Decode tokens/s against batch for the 6.44 B-parameter model on a 312 TFLOPS, 1555 GB/s chip.
// Every number comes from decodeStep, which is tested against the chapter's table.

const B_MIN = 1;
const B_MAX = 512;
const BATCHES = Array.from({ length: 121 }, (_, i) => 10 ** ((i / 120) * Math.log10(B_MAX)));

export default function DecodeThroughputVsBatch() {
  const [batch, setBatch] = useState(8);
  const [kvShare, setKvShare] = useState(1);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 460 : 680;
  const H = narrow ? 420 : 400;
  const M = { l: narrow ? 80 : 86, r: 16, t: 22, b: 52 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([B_MIN, B_MAX], [M.l, W - M.r]);
  const y = linear([0, 25000], [H - M.b, M.t]);

  const withCache = decodeStep(batch, { kvShare });
  const free = decodeStep(batch, { withCache: false });
  const limit = cacheLimitTokensPerS({ kvShare });
  const cap = capacitySequences(40, { kvShare });
  const fits = batch <= cap;
  const ridgeB = weightsOnlyComputeBatch();

  const paths = useMemo(() => {
    const line = (opts) => BATCHES.map((b, i) => `${i ? 'L' : 'M'}${x(b).toFixed(1)},${y(decodeStep(b, opts).tokensPerS).toFixed(1)}`).join('');
    return { cache: line({ kvShare }), free: line({ withCache: false }), full: line({ kvShare: 1 }) };
  }, [x, y, kvShare]);

  const setB = (b) => setBatch(Math.round(Math.min(B_MAX, Math.max(B_MIN, b))));
  const stepB = (dir, big) => setB(big ? batch * 2 ** dir : batch + dir * Math.max(1, Math.round(batch * 0.1)));

  return (
    <FigureFrame
      title="Decode throughput against batch size"
      kind="interactive"
      hint="Drag the batch marker to the right. The weights-only curve keeps climbing; the real one stalls because every sequence brings its own KV cache."
      caption={`Batching shares one read of the 12.9 GB of weights among all sequences, but each sequence adds ${fmt(kvBytesPerSequence({ kvShare }) / 1e9)} GB of KV cache per step. Throughput flattens towards bandwidth ÷ cache size, far below the compute roof, until the cache itself shrinks.`}
      description={`Decode tokens per second against batch size (log scale, 1 to 512) for a 6.44 billion parameter model on a 312 TFLOPS, 1555 GB/s chip. With a multi-head KV cache: 111 at batch 1, 579 at 8, 1220 at 64, 1383 at 256, approaching 1448. Weights only: 121, 965, 7724 and 24,214, meeting the compute roof near batch ${Math.round(ridgeB)}. Only 25 sequences fit in 40 GB. Current batch ${batch}${kvShare > 1 ? ' with 8 key-value heads' : ''}: ${fmtInt(withCache.tokensPerS)} tokens per second with the cache, ${fmtInt(free.tokensPerS)} weights only.`}
      controls={
        <>
          <Readout label="Batch" value={`${batch} sequences`} />
          <Readout label="Step time" value={`${fmt(withCache.memoryMs)} ms memory, ${fmt(withCache.computeMs, 2)} ms compute`} />
          <Readout label="With KV cache" value={`${fmtInt(withCache.tokensPerS)} tok/s`} />
          <Readout label="Weights only" value={`${fmtInt(free.tokensPerS)} tok/s`} />
          <Readout label="Fits in 40 GB?" value={fits ? `yes (up to ${cap})` : `no, max ${cap}`} tone={fits ? 'good' : 'bad'} />
          <Segmented
            label="Key-value heads (32 query heads)"
            value={kvShare}
            onChange={setKvShare}
            options={[
              { value: 1, label: '32: full multi-head' },
              { value: 4, label: '8: grouped-query' },
            ]}
          />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Decode throughput against batch size">
        {/* capacity wall */}
        {cap < B_MAX && (
          <g>
            <rect x={x(cap)} y={M.t} width={W - M.r - x(cap)} height={H - M.b - M.t} fill={ui.bad} opacity="0.06" />
            <line x1={x(cap)} x2={x(cap)} y1={M.t} y2={H - M.b} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
            <HaloText x={x(cap) + 6} y={M.t + 16} fontSize={fs} fontWeight="700" fill={ui.bad}>
              {cap} sequences fill 40 GB
            </HaloText>
          </g>
        )}
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label="batch size (sequences decoded together, log scale)" ticks={[1, 2, 4, 8, 16, 32, 64, 128, 256, 512]} fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="decode tokens per second" ticks={[0, 5000, 10000, 15000, 20000, 25000]} format={(v) => v.toLocaleString('en-US')} fs={fs - 0.5} titleGap={narrow ? 66 : 64} />
        <line x1={M.l} x2={W - M.r} y1={y(limit)} y2={y(limit)} stroke={ui.blue} strokeDasharray="3 4" />
        {kvShare > 1 && <path d={paths.full} fill="none" stroke={ui.blue} strokeWidth="2" opacity="0.3" />}
        <path d={paths.free} fill="none" stroke={ui.ink2} strokeWidth="2.5" strokeDasharray="7 5" />
        <path d={paths.cache} fill="none" stroke={ui.blue} strokeWidth="3.5" />
        <HaloText x={x(100) - 10} y={y(decodeStep(100, { withCache: false }).tokensPerS)} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink2}>
          weights only (cache free)
        </HaloText>
        <HaloText x={x(ridgeB)} y={y(24214) - 10} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>
          compute roof
        </HaloText>
        <HaloText x={W - M.r - 4} y={y(limit) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.blue}>
          {kvShare > 1 ? '8 KV heads' : 'with KV cache'}: limit {fmtInt(limit)} tok/s
        </HaloText>

        <line x1={x(batch)} x2={x(batch)} y1={y(free.tokensPerS)} y2={H - M.b} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx={x(batch)} cy={y(free.tokensPerS)} r="5" fill={ui.paper} stroke={ui.ink2} strokeWidth="2.5" />
        <HaloText x={x(batch) - 10} y={y(free.tokensPerS) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink2}>
          {fmtInt(free.tokensPerS)}
        </HaloText>
        <DragHandle
          svgRef={svgRef}
          x={x(batch)}
          y={y(withCache.tokensPerS)}
          axis="x"
          label="Batch size"
          valueText={`batch ${batch}: ${fmtInt(withCache.tokensPerS)} tokens per second with the cache`}
          onDrag={(p) => setB(x.invert(p.x))}
          onStep={stepB}
        />
        <HaloText x={x(batch) + (batch > 100 ? -14 : 14)} y={y(withCache.tokensPerS) - 30} textAnchor={batch > 100 ? 'end' : 'start'} fontSize={fs + 1} fontWeight="800" fill={ui.accent}>
          batch {batch}: {fmtInt(withCache.tokensPerS)} tok/s
        </HaloText>
      </svg>
    </FigureFrame>
  );
}
