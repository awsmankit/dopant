import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { sectorsTouched, bankAccess, WARP } from './gpuModel.js';

// Top: a warp's loads against 32-byte sectors of global memory; the learner drags thread 1's arrow to set
// the stride. Bottom: a column read of a shared-memory array, 32 or 33 words wide; clicking the pad
// column toggles the padding and the bank hits spread out.

const W = 720;
const L = 24;
const SHOWN_WORDS = 128; // 16 sectors of 8 words
const wpx = (W - 2 * L) / SHOWN_WORDS;
const tpx = (W - 2 * L) / WARP;

export default function CoalescingAndBanks() {
  const [stride, setStride] = useState(2);
  const [padded, setPadded] = useState(false);
  const svgRef = useRef(null);
  const co = sectorsTouched(stride);
  const width = padded ? 33 : 32;
  const bk = bankAccess(width);
  const touched = new Set(co.ids);

  const yT = 44; // threads row
  const yM = 130; // memory row
  const yA = 236; // shared array top
  const rowsShown = 6;
  const cpx = (W - 2 * L) / 33;
  const yB = yA + rowsShown * 16 + 88; // bank bars base
  const H = yB + 70;
  const clampS = (s) => Math.max(1, Math.min(32, Math.round(s)));

  return (
    <FigureFrame
      title="Address patterns: coalescing and bank conflicts"
      kind="interactive"
      hint="Drag the orange tip of thread 1's arrow to set the stride, then click the dashed padding column to fix the bank conflict."
      caption="Global memory serves a warp in 32-byte sectors: consecutive floats need 4 sectors, stride 2 needs 8 with half of each wasted. Shared memory has 32 banks: reading a column of a [32][32] array hits bank 0 thirty-two times, while one word of padding per row spreads the column across all 32 banks."
      description={`Global memory: with a stride of ${stride} words, a warp of 32 threads reading 4-byte values touches ${co.sectors} sectors and moves ${co.bytesMoved} bytes for 128 useful, ${Math.round(co.efficiency * 1000) / 10}% efficiency (stride 1: 4 sectors, 100%; 2: 8, 50%; 4: 16, 25%; 32: 32, 12.5%). Shared memory: a column read of a [32][${width}] float array is a ${bk.degree}-way bank conflict${bk.degree === 1 ? ', so all 32 threads are served in one cycle' : ', serialised over 32 cycles'}.`}
      controls={
        <>
          <Readout label="Stride (words)" value={stride} />
          <Readout label="Sectors per warp" value={`${co.sectors} (${co.bytesMoved} B for 128 B used)`} />
          <Readout label="Load efficiency" value={`${Math.round(co.efficiency * 1000) / 10}%`} tone={co.efficiency === 1 ? 'good' : co.efficiency <= 0.25 ? 'bad' : undefined} />
          <Readout label="Bank conflict" value={bk.degree === 1 ? 'none (1 cycle)' : `${bk.degree}-way (${bk.degree} cycles)`} tone={bk.degree === 1 ? 'good' : 'bad'} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {[1, 2, 4, 32].map((s) => (
              <Button key={s} primary={stride === s} onClick={() => setStride(s)}>
                stride {s}
              </Button>
            ))}
            <Button primary={padded} onClick={() => setPadded(!padded)} aria-pressed={padded}>
              {padded ? 'smem[32][33] (padded)' : 'smem[32][32]'}
            </Button>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Warp loads against global-memory sectors and shared-memory banks">
        <text x={L} y={18} fontSize="13" fontWeight="800" fill={ui.ink}>
          Global memory: threads 0–31 load one float each
        </text>
        {/* threads */}
        {Array.from({ length: WARP }, (_, t) => {
          const word = t * stride;
          const tx = L + t * tpx + tpx / 2;
          const inView = word < SHOWN_WORDS;
          const mx = inView ? L + word * wpx + wpx / 2 : W - L + 6;
          return (
            <g key={t}>
              <rect x={L + t * tpx + 1} y={yT - 14} width={tpx - 2} height="14" rx="2" fill={t === 1 ? ui.accent : ui.blue} />
              {(t % 4 === 0 || t === 1) && (
                <text x={tx} y={yT - 18} textAnchor="middle" fontSize="9" fill={ui.ink2}>
                  {t}
                </text>
              )}
              <line x1={tx} y1={yT} x2={mx} y2={yM - 4} stroke={t === 1 ? ui.accent : ui.blue} strokeWidth={t === 1 ? 2 : 0.9} opacity={inView ? 0.85 : 0.25} />
            </g>
          );
        })}
        {/* sectors and words */}
        {Array.from({ length: SHOWN_WORDS / 8 }, (_, s) => (
          <g key={s}>
            <rect x={L + s * 8 * wpx} y={yM} width={8 * wpx} height="22" fill={touched.has(s) ? '#dbe6fb' : '#f3e7d1'} stroke={ui.ink} strokeWidth="1" />
            {Array.from({ length: 8 }, (_, w) => {
              const word = s * 8 + w;
              const used = word % stride === 0 && word / stride < WARP;
              return <rect key={w} x={L + word * wpx + 0.8} y={yM + 3} width={wpx - 1.6} height="16" fill={used ? ui.blue : touched.has(s) ? '#c9b48c' : 'transparent'} opacity={used ? 1 : 0.55} />;
            })}
            <text x={L + s * 8 * wpx + 4 * wpx} y={yM + 36} textAnchor="middle" fontSize="9" fill={touched.has(s) ? ui.blue : ui.ink2}>
              s{s}
            </text>
          </g>
        ))}
        <text x={L} y={yM + 56} fontSize="11" fill={ui.ink2}>
          blue = word a thread wanted · tan = fetched but unused · each box is one 32-byte sector (8 floats){stride > 4 ? ` · ${co.sectors - [...touched].filter((s) => s < 16).length} more sectors off to the right` : ''}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={L + Math.min(stride, SHOWN_WORDS - 1) * wpx + wpx / 2}
          y={yM - 4}
          axis="x"
          label="Stride: the word thread 1 reads"
          valueText={`stride ${stride}, ${co.sectors} sectors`}
          onDrag={(p) => setStride(clampS((p.x - L) / wpx - 0.5))}
          onStep={(dir, big) => setStride(clampS(big ? stride * 2 ** dir : stride + dir))}
        />

        {/* shared memory */}
        <text x={L} y={yA - 22} fontSize="13" fontWeight="800" fill={ui.ink}>
          Shared memory: thread t reads smem[t][0] (a column); numbers are bank = word mod 32
        </text>
        {Array.from({ length: rowsShown }, (_, r) =>
          Array.from({ length: 33 }, (_, c) => {
            const exists = c < width;
            const bank = (r * width + c) % 32;
            const isCol = c === 0;
            return (
              <g key={`${r}-${c}`}>
                <rect
                  x={L + c * cpx + 0.5}
                  y={yA + r * 16}
                  width={cpx - 1}
                  height="15"
                  fill={!exists ? 'transparent' : isCol ? ui.accent : '#f3e7d1'}
                  stroke={exists ? '#d6c3a0' : ui.accent}
                  strokeDasharray={exists ? undefined : '3 2'}
                />
                {exists && (
                  <text x={L + c * cpx + cpx / 2} y={yA + r * 16 + 11} textAnchor="middle" fontSize="8.5" fill={isCol ? '#fff' : ui.ink2}>
                    {bank}
                  </text>
                )}
              </g>
            );
          }),
        )}
        <g
          onClick={() => setPadded(!padded)}
          style={{ cursor: 'pointer' }}
          tabIndex={0}
          role="switch"
          aria-checked={padded}
          aria-label="Padding column: one extra word per row"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setPadded(!padded);
            }
          }}
          className="fk-drag"
        >
          <rect x={L + 32 * cpx - 2} y={yA - 6} width={cpx + 4} height={rowsShown * 16 + 12} rx="4" fill={padded ? 'rgba(217,98,31,0.18)' : 'rgba(217,98,31,0.06)'} stroke={ui.accent} strokeWidth="2" strokeDasharray="4 3" />
          <text x={L + 32.5 * cpx} y={yA + rowsShown * 16 + 20} textAnchor="middle" fontSize="10" fontWeight="800" fill={ui.accent}>
            {padded ? 'pad on' : '+ pad'}
          </text>
        </g>
        <text x={L} y={yA + rowsShown * 16 + 20} fontSize="10.5" fill={ui.ink2}>
          rows 0–5 of 32 shown; the orange column is what the warp reads
        </text>
        {/* bank hits */}
        {bk.hits.map((h, b) => (
          <g key={b}>
            <rect x={L + b * tpx + 1} y={yB - (h ? 6 + (h - 1) * 1.5 : 2)} width={tpx - 2} height={h ? 6 + (h - 1) * 1.5 : 2} fill={h > 1 ? ui.bad : h === 1 ? ui.ok : '#d6c3a0'} />
            <text x={L + b * tpx + tpx / 2} y={yB + 12} textAnchor="middle" fontSize="9" fill={ui.ink2}>
              {b}
            </text>
          </g>
        ))}
        <text x={L} y={yB + 30} fontSize="11.5" fontWeight="700" fill={bk.degree > 1 ? ui.bad : ui.ok}>
          threads per bank (bank 0 … 31): {bk.degree > 1 ? `bank 0 gets all ${bk.degree} requests, served one per cycle` : 'one thread per bank, all served in one cycle'}
        </text>
      </svg>
    </FigureFrame>
  );
}
