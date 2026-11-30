import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { layerOps, mb, perByte, sig } from './workloadModel.js';
import { useWidth } from './useWidth.js';

// Aha: the same layer is two different workloads. Prefill does ~1000 FLOPs per byte. Decode reads every
// weight for one token per sequence (1 FLOP per byte); batching shares the weights, but each sequence
// brings its own KV cache, so attention takes over the bytes and intensity stays low.

const COLORS = { qkv: '#2457b5', attn: '#8e1f6b', out: '#b38600', up: '#2a6b43', down: '#6aa57f' };
const BATCHES = [1, 2, 4, 8, 16, 32, 64, 128, 256];
const CONTEXT = 2048;

const gflop = (f) => (f >= 100e9 ? sig(f / 1e9, 4) : sig(f / 1e9, 3));

export default function PrefillDecodeLayer() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [mode, setMode] = useState('prefill');
  const [batch, setBatch] = useState(1);
  const ops = layerOps(mode === 'prefill' ? { mode, tokens: 2048 } : { mode, batch, context: CONTEXT });
  const attn = ops.rows.find((r) => r.id === 'attn');

  const W = narrow ? 400 : 680;
  const fs = narrow ? 15 : 13;
  const L = narrow ? 14 : 20;
  const R = narrow ? 14 : 20;
  const tabH = narrow ? 50 : 34;
  const trackY = tabH + 46;
  const barX = narrow ? L : 90;
  const barW = W - R - barX;
  const flopsY = trackY + 52;
  const bytesY = flopsY + (narrow ? 74 : 66);
  const barH = 28;
  const tableY = bytesY + barH + 34;
  const rowH = narrow ? 26 : 23;
  const H = tableY + 7 * rowH + 4;
  const bx = log10([1, 256], [narrow ? 40 : 150, W - (narrow ? 40 : 60)]);
  const snap = (v) => BATCHES.reduce((b, c) => (Math.abs(Math.log2(c / v)) < Math.abs(Math.log2(b / v)) ? c : b), 1);

  const tabs = [
    { id: 'prefill', label: narrow ? ['Prefill', '2048-token prompt'] : ['Prefill: a 2048-token prompt'] },
    { id: 'decode', label: narrow ? ['Decode', 'one new token each'] : ['Decode: one new token per sequence'] },
  ];
  const tabW = (W - L - R - 12) / 2;

  const stacked = (key, y, total, totalText, title) => {
    const starts = ops.rows.map((_, i) => ops.rows.slice(0, i).reduce((t, q) => t + (q[key] / total) * barW, 0));
    return (
      <g>
        {narrow ? (
          <text x={barX} y={y - 8} fontSize={fs - 1} fontWeight="800" fill={ui.ink}>
            {title}: <tspan fontWeight="700" fill={ui.ink2}>{totalText}</tspan>
          </text>
        ) : (
          <>
            <text x={barX - 10} y={y + barH / 2 + 5} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.ink}>
              {title}
            </text>
            <text x={barX + barW} y={y - 7} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>
              {totalText}
            </text>
          </>
        )}
        {ops.rows.map((r, i) => {
          const w = (r[key] / total) * barW;
          const x = barX + starts[i];
          return (
            <g key={r.id}>
              <rect x={x} y={y} width={Math.max(w, 0.6)} height={barH} fill={COLORS[r.id]} stroke="#fff" strokeWidth="0.8" />
              {w > 34 && (
                <text x={x + w / 2} y={y + barH / 2 + 5} textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill="#fff">
                  {Math.round((r[key] / total) * 100)} %
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const cols = narrow ? [L + 20, 210, 300, W - R] : [L + 20, 380, 520, W - R];

  return (
    <div ref={wrapRef}>
      <FigureFrame
        title="One layer, two workloads: prefill and decode"
        kind="interactive"
        hint="Click Prefill or Decode. In Decode, drag the orange dot to batch more sequences and watch attention take over the bytes."
        caption="Prefill shares every weight among 2048 tokens: about 1000 FLOPs per byte. Decode reads every weight to make one token per sequence: 1 FLOP per byte. Batching sequences shares the weights, but each sequence reads its own cached keys and values, so attention stays at 1 and soon owns the bytes."
        illustrative="one layer of the example model (d_model = 4096, 32 heads, d_ff = 16384, FP16, ordinary multi-head attention), 2048 tokens of context, minimum bytes with fused attention and no causal discount."
        description={`${mode === 'prefill' ? 'Prefill of one 2048-token prompt' : `Decode of ${batch} sequence${batch > 1 ? 's' : ''}, each with 2048 cached tokens`}: ${gflop(ops.flops)} GFLOP and ${mb(ops.bytes)} MB, ${perByte(ops.intensity)} FLOP per byte. ${ops.rows
          .map((r) => `${r.label}: ${gflop(r.flops)} GFLOP, ${mb(r.bytes)} MB, ${perByte(r.intensity)} FLOP per byte`)
          .join('; ')}. Attention is ${Math.round((attn.bytes / ops.bytes) * 100)} % of the bytes.`}
        controls={
          <>
            <Readout label="Intensity" value={`${perByte(ops.intensity)} FLOP/byte`} tone={ops.intensity < 100 ? 'bad' : 'good'} />
            <Readout label="Attention share of bytes" value={`${Math.round((attn.bytes / ops.bytes) * 100)} %`} />
          </>
        }
      >
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="FLOPs and bytes of one transformer layer in prefill and decode">
          {tabs.map((t, i) => {
            const on = mode === t.id;
            const x = L + i * (tabW + 12);
            return (
              <g
                key={t.id}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={t.label.join(' ')}
                style={{ cursor: 'pointer' }}
                onClick={() => setMode(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setMode(t.id);
                  }
                }}
              >
                <rect x={x} y={8} width={tabW} height={tabH} rx="8" fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth="1.5" />
                {t.label.map((line, j) => (
                  <text key={line} x={x + tabW / 2} y={8 + (t.label.length === 1 ? tabH / 2 + 5 : 20 + j * 18)} textAnchor="middle" fontSize={j ? fs - 2 : fs} fontWeight={j ? 600 : 800} fill={on ? '#fff' : ui.ink}>
                    {line}
                  </text>
                ))}
              </g>
            );
          })}

          {mode === 'decode' ? (
            <g>
              <line x1={bx(1)} x2={bx(256)} y1={trackY} y2={trackY} stroke={ui.ink2} strokeWidth="2" />
              {BATCHES.map((v) => (
                <g key={v}>
                  <line x1={bx(v)} x2={bx(v)} y1={trackY - 4} y2={trackY + 4} stroke={ui.ink2} />
                  <text x={bx(v)} y={trackY + fs + 6} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>
                    {v}
                  </text>
                </g>
              ))}
              {!narrow && (
                <text x={L} y={trackY + 5} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
                  sequences
                </text>
              )}
              {narrow && (
                <text x={W / 2} y={trackY - 14} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={ui.ink}>
                  sequences in the batch: {batch}
                </text>
              )}
              <DragHandle
                svgRef={svgRef}
                x={bx(batch)}
                y={trackY}
                axis="x"
                label="Sequences in the decode batch"
                valueText={`${batch} sequences`}
                onDrag={(p) => setBatch(snap(bx.invert(Math.max(bx(1), Math.min(bx(256), p.x)))))}
                onStep={(d) => setBatch((b) => BATCHES[Math.max(0, Math.min(BATCHES.length - 1, BATCHES.indexOf(b) + d))])}
              />
            </g>
          ) : (
            <text x={W / 2} y={trackY + 4} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
              All 2048 prompt tokens go through the layer together.
            </text>
          )}

          {stacked('flops', flopsY, ops.flops, `${gflop(ops.flops)} GFLOP`, 'FLOPs')}
          {stacked('bytes', bytesY, ops.bytes, `${mb(ops.bytes)} MB`, 'Bytes')}

          {/* the table */}
          <g fontSize={fs - 1}>
            {[narrow ? 'Operation' : 'Operation', 'GFLOP', 'MB', narrow ? 'FLOP/B' : 'FLOP per byte'].map((h, i) => (
              <text key={h} x={cols[i] - (i === 0 ? 20 : 0)} y={tableY} textAnchor={i === 0 ? 'start' : 'end'} fontWeight="800" fill={ui.ink2}>
                {h}
              </text>
            ))}
            <line x1={L} x2={W - R} y1={tableY + 6} y2={tableY + 6} stroke={ui.ink2} />
            {ops.rows.map((r, i) => {
              const yy = tableY + (i + 1) * rowH;
              return (
                <g key={r.id}>
                  <rect x={L} y={yy - 11} width="12" height="12" fill={COLORS[r.id]} />
                  <text x={cols[0]} y={yy} fill={ui.ink}>
                    {narrow ? r.label.replace(' (QKᵀ and PV)', '') : r.label}
                  </text>
                  <text x={cols[1]} y={yy} textAnchor="end" fill={ui.ink}>
                    {gflop(r.flops)}
                  </text>
                  <text x={cols[2]} y={yy} textAnchor="end" fill={ui.ink}>
                    {mb(r.bytes)}
                  </text>
                  <text x={cols[3]} y={yy} textAnchor="end" fontWeight="700" fill={r.intensity < 100 ? ui.bad : ui.ok}>
                    {perByte(r.intensity)}
                  </text>
                </g>
              );
            })}
            <line x1={L} x2={W - R} y1={tableY + 5 * rowH + 8} y2={tableY + 5 * rowH + 8} stroke={ui.ink2} />
            <g fontWeight="800">
              <text x={cols[0] - 20} y={tableY + 6 * rowH + 4} fill={ui.ink}>
                Layer total
              </text>
              <text x={cols[1]} y={tableY + 6 * rowH + 4} textAnchor="end" fill={ui.ink}>
                {gflop(ops.flops)}
              </text>
              <text x={cols[2]} y={tableY + 6 * rowH + 4} textAnchor="end" fill={ui.ink}>
                {mb(ops.bytes)}
              </text>
              <text x={cols[3]} y={tableY + 6 * rowH + 4} textAnchor="end" fill={ops.intensity < 100 ? ui.bad : ui.ok}>
                {perByte(ops.intensity)}
              </text>
            </g>
          </g>
        </svg>
      </FigureFrame>
    </div>
  );
}
