import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { NUMBERS } from '../../data/numbers.js';
import { layerOps, mb, modelProfile, perByte, sig } from './workloadModel.js';
import { useWidth } from './useWidth.js';

// Aha: sort by time, then divide FLOPs by bytes. The row that takes 84 % of the time does 1 FLOP per byte;
// it is waiting on memory, and no amount of extra compute would speed it up.

const PEAK = NUMBERS['a100.fp16Tensor'].value * 1e12;
const BW = NUMBERS['a100.memBandwidth'].value * 1e9;
const COLORS = { qkv: '#2457b5', attn: '#8e1f6b', out: '#b38600', up: '#2a6b43', down: '#6aa57f' };
const prof = modelProfile(layerOps({ mode: 'decode', batch: 64, context: 2048 }), { peakFlops: PEAK, bandwidth: BW });
const ms = (s) => sig(s * 1e3, 3);
const tf = (f) => sig(f / 1e12, 3);

export default function ProfileTable() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const [sel, setSel] = useState('attn');
  const [byTime, setByTime] = useState(false);
  const rows = byTime ? [...prof.rows].sort((a, b) => b.timeS - a.timeS) : prof.rows;
  const r = prof.rows.find((x) => x.id === sel);

  const W = narrow ? 400 : 680;
  const fs = narrow ? 15 : 13;
  const rowH = narrow ? 40 : 34;
  const top = 36;
  const H = top + rows.length * rowH + 2 * fs + 30;
  // column anchors: name, time bar start, time bar end, then right-aligned numbers
  const C = narrow
    ? { name: 14, bar0: 132, bar1: 290, cols: [{ k: 'ib', x: W - 14 }] }
    : { name: 16, bar0: 196, bar1: 312, cols: [{ k: 'gf', x: 410 }, { k: 'mb', x: 488 }, { k: 'ib', x: 578 }, { k: 'tf', x: W - 16 }] };
  const headers = { gf: 'GFLOP', mb: 'MB', ib: narrow ? 'FLOP/B' : 'FLOP/byte', tf: 'TFLOPS' };
  const cell = (row, k) =>
    ({ gf: sig(row.flops / 1e9, 3), mb: mb(row.bytes), ib: perByte(row.intensity), tf: tf(row.achieved) })[k];
  const pct = (v) => `${Math.round(v * 100)} %`;

  return (
    <div ref={wrapRef}>
      <FigureFrame
        title="Reading a profile table"
        kind="interactive"
        hint="Click the Time header to sort by time, then click a row to see how its columns are derived."
        caption="Sort by time first: one row dominates. Divide its FLOPs by its bytes: 1 FLOP per byte, far below the chip's ridge of about 200, so it runs at the memory's speed and reaches a tiny fraction of the peak. That row, not the matrix multiplies, is the one to fix."
        illustrative="a modelled profile, not a measurement: one layer of batch-64 decode (2048 cached tokens each) on an NVIDIA A100 at its 312 TFLOPS FP16 Tensor Core peak and 1,555 GB/s; each row takes the longer of its compute time and its memory time."
        description={`Modelled profile of one decode layer, batch 64, on an A100: ${prof.rows
          .map((x) => `${x.label} ${pct(x.share)} of time, ${sig(x.flops / 1e9, 3)} GFLOP, ${mb(x.bytes)} MB, ${perByte(x.intensity)} FLOP per byte, ${tf(x.achieved)} TFLOPS`)
          .join('; ')}. Whole layer ${ms(prof.totalS)} ms, ${tf(prof.achieved)} TFLOPS, ${Math.round(prof.fractionOfPeak * 100)} % of peak.`}
        controls={
          <>
            <Readout label="Layer time" value={`${ms(prof.totalS)} ms`} />
            <Readout label="Achieved" value={`${tf(prof.achieved)} TFLOPS`} />
            <Readout label="Share of peak" value={pct(prof.fractionOfPeak)} tone="bad" />
          </>
        }
      >
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Profile table of a decode layer">
          {/* header */}
          <text x={C.name} y={top - 12} fontSize={fs - 1} fontWeight="800" fill={ui.ink2}>
            Operation
          </text>
          <g
            role="button"
            tabIndex={0}
            aria-pressed={byTime}
            aria-label="Sort by time"
            style={{ cursor: 'pointer' }}
            onClick={() => setByTime((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setByTime((v) => !v);
              }
            }}
          >
            <rect x={C.bar0 - 6} y={top - 30} width={C.bar1 - C.bar0 + 12} height="26" rx="6" fill={byTime ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="1.5" />
            <text x={(C.bar0 + C.bar1) / 2} y={top - 12} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={byTime ? '#fff' : ui.accent}>
              Time {byTime ? '▼ sorted' : '(click to sort)'}
            </text>
          </g>
          {C.cols.map((c) => (
            <text key={c.k} x={c.x} y={top - 12} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={ui.ink2}>
              {headers[c.k]}
            </text>
          ))}
          {rows.map((row, i) => {
            const y = top + i * rowH;
            const on = row.id === sel;
            const bw = row.share * (C.bar1 - C.bar0);
            return (
              <g
                key={row.id}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`${row.label}: ${pct(row.share)} of time, ${perByte(row.intensity)} FLOP per byte`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSel(row.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSel(row.id);
                  }
                }}
              >
                <rect x={4} y={y + 2} width={W - 8} height={rowH - 4} rx="6" fill={on ? '#fde3cf' : i % 2 ? '#fffaf0' : '#f8ecd6'} stroke={on ? ui.accent : 'none'} strokeWidth="2" />
                <rect x={C.name} y={y + rowH / 2 - 6} width="12" height="12" fill={COLORS[row.id]} />
                <text x={C.name + 18} y={y + rowH / 2 + 5} fontSize={fs - 1} fontWeight={on ? 800 : 600} fill={ui.ink}>
                  {narrow ? row.short : row.label}
                </text>
                <rect x={C.bar0} y={y + rowH / 2 - 8} width={Math.max(bw, 1)} height="16" fill={COLORS[row.id]} opacity="0.85" />
                <text x={bw > 60 ? C.bar0 + bw - 4 : C.bar0 + bw + 4} y={y + rowH / 2 + 5} textAnchor={bw > 60 ? 'end' : 'start'} fontSize={fs - 2} fontWeight="800" fill={bw > 60 ? '#fff' : ui.ink}>
                  {pct(row.share)}
                </text>
                {C.cols.map((c) => (
                  <text key={c.k} x={c.x} y={y + rowH / 2 + 5} textAnchor="end" fontSize={fs - 1} fontWeight={c.k === 'ib' ? 800 : 500} fill={c.k === 'ib' ? (row.intensity < prof.ridge ? ui.bad : ui.ok) : ui.ink}>
                    {cell(row, c.k)}
                  </text>
                ))}
              </g>
            );
          })}
          {[
            `Chip ridge: ${NUMBERS['a100.fp16Tensor'].value} TFLOPS ÷ ${NUMBERS['a100.memBandwidth'].value.toLocaleString('en-US')} GB/s = ${sig(prof.ridge, 4)} FLOP per byte.`,
            'Red intensities are below it: memory-bound.',
          ].map((line, i) => (
            <text key={line} x={C.name} y={top + rows.length * rowH + 20 + i * (fs + 2)} fontSize={fs - 2} fill={ui.ink2}>
              {line}
            </text>
          ))}
        </svg>
        <div className={`fk-panel${r.bound === 'memory' ? ' fk-panel--bad' : ' fk-panel--ok'}`} aria-live="polite">
          <p className="fk-panel__title">
            {r.label}: {pct(r.share)} of the time
          </p>
          <p>
            Intensity = {sig(r.flops / 1e9, 3)} GFLOP ÷ {mb(r.bytes)} MB = <b>{perByte(r.intensity)} FLOP per byte</b>,{' '}
            {r.intensity < prof.ridge ? 'below' : 'above'} the ridge of {sig(prof.ridge, 4)}, so it is {r.bound}-bound.
          </p>
          <p>
            Time = the longer of {mb(r.bytes)} MB ÷ {NUMBERS['a100.memBandwidth'].value.toLocaleString('en-US')} GB/s = {ms(r.memoryS)} ms (memory) and {sig(r.flops / 1e9, 3)} GFLOP ÷ {NUMBERS['a100.fp16Tensor'].value} TFLOPS = {ms(r.computeS)} ms (compute).
            Achieved = {sig(r.flops / 1e9, 3)} GFLOP ÷ {ms(r.timeS)} ms = <b>{tf(r.achieved)} TFLOPS</b>, {sig((r.achieved / PEAK) * 100, 2)} % of peak.
          </p>
        </div>
      </FigureFrame>
    </div>
  );
}
