import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { blocksPerSM, scheduleBlocks, A100_SM } from './gpuModel.js';
import { useNarrow } from './useNarrow.js';

// A grid of 4 x 3 thread blocks, one block opened up into warps, and four SMs. The learner drags blocks
// onto SMs (or presses "Schedule"); an SM accepts a block only if the whole block fits, so a block never
// spans SMs and extra blocks wait.

const GX = 4;
const GY = 3;
const NB = GX * GY;
const NSM = 4;
const SM_COL = [series[2], series[3], series[4], series[5]];

export default function GpuThreadHierarchy() {
  const [size, setSize] = useState(256);
  const [assign, setAssign] = useState(() => Array(NB).fill(null));
  const [drag, setDrag] = useState(null); // { b, x, y }
  const [picked, setPicked] = useState(null);
  const [msg, setMsg] = useState('');
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const cap = blocksPerSM(size);
  const used = Array.from({ length: NSM }, (_, s) => assign.filter((a) => a === s).length);
  const W = narrow ? 460 : 760;
  const bw = 58;
  const bh = 40;
  const gx0 = 16;
  const gy0 = 44;
  const smX = narrow ? 16 : 360;
  const smY = narrow ? 410 : 44;
  const smW = narrow ? 205 : 185;
  const smH = 150;
  const smPos = (s) => [smX + (s % 2) * (smW + 14), smY + Math.floor(s / 2) * (smH + 16)];
  const H = narrow ? smY + 2 * (smH + 16) + 10 : 400;
  const warps = size / 32;

  const tryAssign = (b, s) => {
    if (s === null || assign[b] === s) return false;
    if (used[s] >= cap) {
      setMsg(`SM ${s} is full: block ${b} needs room for all ${size} threads at once, and a block is never split across SMs.`);
      return false;
    }
    setMsg(`Block ${b} placed on SM ${s}.`);
    const next = assign.slice();
    next[b] = s;
    setAssign(next);
    return true;
  };
  const smAt = (p) => {
    for (let s = 0; s < NSM; s++) {
      const [x, y] = smPos(s);
      if (p.x >= x && p.x <= x + smW && p.y >= y && p.y <= y + smH) return s;
    }
    return null;
  };
  const setSizeReset = (v) => {
    setSize(v);
    setAssign(Array(NB).fill(null));
  };

  const blockHandlers = (b) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = svgPoint(svgRef.current, e.clientX, e.clientY);
      setDrag({ b, ...p });
    },
    onPointerMove: (e) => {
      if (!drag || drag.b !== b) return;
      setDrag({ b, ...svgPoint(svgRef.current, e.clientX, e.clientY) });
    },
    onPointerUp: (e) => {
      if (!drag) return;
      const p = svgPoint(svgRef.current, e.clientX, e.clientY);
      const s = smAt(p);
      if (s !== null) tryAssign(b, s);
      else setPicked(b);
      setDrag(null);
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setPicked(b);
      }
    },
  });

  const waiting = assign.filter((a) => a === null).length;
  return (
    <FigureFrame
      title="Grid, blocks, warps and SMs"
      kind="interactive"
      hint="Drag thread blocks from the grid onto the SMs. Then make the blocks bigger and see how many each SM can hold."
      caption={`The programmer writes a grid of blocks of threads; the hardware runs threads in warps of 32 and places each whole block on one SM. An A100 SM holds at most 2048 threads and 32 blocks, so with ${size}-thread blocks at most ${cap} fit on each SM; any more wait until a block finishes.`}
      description={`A grid of 4 by 3 thread blocks of ${size} threads (${warps} warps of 32 each, sharing one block of shared memory). Four SMs, each limited to 2048 threads and 32 blocks (A100), so ${cap} blocks fit per SM. Blocks placed per SM: ${used.join(', ')}; ${waiting} blocks waiting. A block never spans two SMs.`}
      controls={
        <>
          <Segmented
            label="Threads per block"
            value={size}
            onChange={setSizeReset}
            options={[
              { value: 128, label: '128' },
              { value: 256, label: '256' },
              { value: 512, label: '512' },
              { value: 1024, label: '1024 (max)' },
            ]}
          />
          <Readout label="Blocks that fit per SM" value={`${cap} (${cap * size} of ${A100_SM.threads} threads)`} />
          <Readout label="Blocks waiting" value={waiting} />
          <Button onClick={() => setAssign(scheduleBlocks(NB, NSM, size))}>Schedule all</Button>
          <Button onClick={() => setAssign(Array(NB).fill(null))}>Clear</Button>
          {msg && (
            <p style={{ margin: 0, flexBasis: '100%', fontSize: '0.92rem' }} aria-live="polite">
              {msg}
            </p>
          )}
          {picked !== null && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Put block {picked} on</span>
              {Array.from({ length: NSM }, (_, s) => (
                <Button key={s} onClick={() => tryAssign(picked, s) && setPicked(null)}>
                  SM {s}
                </Button>
              ))}
            </div>
          )}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 820, margin: '0 auto', touchAction: 'none' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Thread blocks and streaming multiprocessors">
        <text x={gx0} y={24} fontSize="13.5" fontWeight="800" fill={ui.ink}>
          Grid of 4 × 3 blocks (software)
        </text>
        <rect x={gx0 - 6} y={gy0 - 6} width={GX * (bw + 8) + 4} height={GY * (bh + 8) + 4} rx="8" fill="#fff8ea" stroke={ui.ink2} />
        {Array.from({ length: NB }, (_, b) => {
          const bx = gx0 + (b % GX) * (bw + 8);
          const by = gy0 + Math.floor(b / GX) * (bh + 8);
          const a = assign[b];
          return (
            <g key={b} {...blockHandlers(b)} tabIndex={0} role="button" aria-label={`Block ${b}${a !== null ? `, on SM ${a}` : ', not placed'}`} style={{ cursor: 'grab' }} className="fk-drag">
              <rect x={bx} y={by} width={bw} height={bh} rx="5" fill={a === null ? '#f3e7d1' : SM_COL[a]} opacity={a === null ? 1 : 0.85} stroke={picked === b ? ui.accent : ui.ink2} strokeWidth={picked === b ? 3 : 1} />
              <text x={bx + bw / 2} y={by + 17} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={a === null ? ui.ink : '#fff'} style={{ pointerEvents: 'none' }}>
                block {b}
              </text>
              <text x={bx + bw / 2} y={by + 31} textAnchor="middle" fontSize="9.5" fill={a === null ? ui.ink2 : '#fff'} style={{ pointerEvents: 'none' }}>
                {a === null ? 'drag me' : `on SM ${a}`}
              </text>
            </g>
          );
        })}
        {/* one block opened up */}
        <g transform={`translate(${gx0 - 6} ${gy0 + GY * (bh + 8) + 22})`}>
          <text x="0" y="0" fontSize="12.5" fontWeight="800" fill={ui.ink}>
            Inside one block: {size} threads = {warps} warps of 32
          </text>
          {Array.from({ length: warps }, (_, w) => (
            <g key={w} transform={`translate(${(w % 8) * 40} ${10 + Math.floor(w / 8) * 18})`}>
              <rect width="36" height="14" rx="2" fill={ui.blue} opacity="0.85" />
              <text x="18" y="10.5" textAnchor="middle" fontSize="8.5" fill="#fff">
                warp {w}
              </text>
            </g>
          ))}
          <rect x="0" y={14 + Math.ceil(warps / 8) * 18} width="316" height="22" rx="4" fill="#e3f2e8" stroke={ui.ok} />
          <text x="158" y={29 + Math.ceil(warps / 8) * 18} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ok}>
            shared memory: visible to this block only
          </text>
        </g>
        {/* SMs */}
        <text x={smX} y={24} fontSize="13.5" fontWeight="800" fill={ui.ink} transform={narrow ? `translate(0 ${smY - 44})` : undefined}>
          Streaming multiprocessors (hardware)
        </text>
        {Array.from({ length: NSM }, (_, s) => {
          const [x0, y0] = smPos(s);
          const slots = Math.min(cap, 8);
          return (
            <g key={s}>
              <rect x={x0} y={y0} width={smW} height={smH} rx="10" fill={drag && smAt(drag) === s ? '#fff3df' : '#fffaf0'} stroke={SM_COL[s]} strokeWidth="2.5" />
              <text x={x0 + 10} y={y0 + 18} fontSize="12.5" fontWeight="800" fill={SM_COL[s]}>
                SM {s}
              </text>
              <text x={x0 + smW - 8} y={y0 + 18} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
                {used[s] * size} / 2048 threads
              </text>
              {Array.from({ length: slots }, (_, k) => {
                const sx = x0 + 10 + (k % 4) * ((smW - 20) / 4);
                const sy = y0 + 30 + Math.floor(k / 4) * 52;
                const blk = assign.map((a, b) => (a === s ? b : null)).filter((b) => b !== null)[k];
                return (
                  <g key={k}>
                    <rect x={sx} y={sy} width={(smW - 20) / 4 - 6} height="44" rx="5" fill={blk !== undefined ? SM_COL[s] : 'transparent'} stroke={SM_COL[s]} strokeDasharray={blk !== undefined ? undefined : '3 3'} />
                    {blk !== undefined && (
                      <text x={sx + ((smW - 20) / 4 - 6) / 2} y={sy + 26} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#fff">
                        b{blk}
                      </text>
                    )}
                  </g>
                );
              })}
              {cap > 8 && (
                <text x={x0 + 10} y={y0 + smH - 8} fontSize="10" fill={ui.ink2}>
                  room for {cap} blocks (8 slots drawn)
                </text>
              )}
            </g>
          );
        })}
        {drag && (
          <rect x={drag.x - bw / 2} y={drag.y - bh / 2} width={bw} height={bh} rx="5" fill={ui.accent} opacity="0.6" style={{ pointerEvents: 'none' }} />
        )}
      </svg>
    </FigureFrame>
  );
}
