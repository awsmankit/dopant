import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, StepControls, Toggle } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { tiledPlan, tileReads } from './systolicModel.js';
import { useNarrow } from './useNarrow.js';

// Shared-memory tiled matrix multiply, N = 8, TILE = 4. The learner picks an output tile by clicking
// it in C, then steps through load -> barrier -> multiply-accumulate -> barrier for each K step.

const N = 8;
const T = 4;
const NB = N / T;
const PLAN = tiledPlan(N, T);
const READS = tileReads(N, T);
const COL_A = ui.blue;
const COL_B = ui.ok;

function caption(step, bi, bj) {
  const s = PLAN[step];
  switch (s.phase) {
    case 'start':
      return `Block (${bi}, ${bj}) of 4 × 4 = 16 threads will compute C tile (${bi}, ${bj}). Each thread keeps one running sum in a register.`;
    case 'load':
      return `Step t = ${s.t}: every thread copies one element of A tile (${bi}, ${s.t}) and one of B tile (${s.t}, ${bj}) from global memory into shared memory: 2 × 4 × 4 = 32 reads.`;
    case 'sync1':
      return `__syncthreads(): nobody may start multiplying until all 32 elements have arrived, because each thread reads values other threads loaded.`;
    case 'mac':
      return `Each thread does 4 multiply-adds from shared memory: 4 × 4 × 4 = 64 for the block. Every loaded element is used by 4 threads (reuse = TILE = 4).`;
    case 'sync2':
      return `__syncthreads() again: no thread may overwrite the shared tiles with the next step's data while a neighbour is still reading them.`;
    default:
      return `All ${NB} steps done: 64 global reads gave 128 multiply-adds. Each thread writes its finished sum to C (${bi}, ${bj}).`;
  }
}

export default function TiledMatmulSteps() {
  const stepper = useStepper(PLAN.length, { intervalMs: 1400 });
  const [tile, setTile] = useState([0, 1]);
  const [naive, setNaive] = useState(false);
  const narrow = useNarrow();
  const [bi, bj] = tile;
  const s = PLAN[stepper.step];
  const c = narrow ? 20 : 18;
  const g = N * c;
  const ax = 14;
  const cx = ax + g + 18;
  const by = 30;
  const cy = by + g + 18;
  const smX = narrow ? ax : cx + g + 36;
  const smY = narrow ? cy + g + 28 : by;
  const sc = narrow ? 18 : 16;
  const W = narrow ? cx + g + 14 : smX + 2 * (T * sc) + 70;
  const H = narrow ? smY + T * sc + 120 : cy + g + 30;

  const loading = s.phase === 'load';
  const inShared = s.t !== null && s.phase !== 'start';
  const aTile = s.t !== null ? [bi, s.t] : null;
  const bTile = s.t !== null ? [s.t, bj] : null;
  const barrier = s.phase === 'sync1' || s.phase === 'sync2';

  const grid = (x0, y0, color, hl, name) => (
    <g>
      {Array.from({ length: N }, (_, i) =>
        Array.from({ length: N }, (_, j) => {
          const blk = [Math.floor(i / T), Math.floor(j / T)];
          const on = hl?.(blk[0], blk[1]);
          return <rect key={`${i}${j}`} x={x0 + j * c + 0.5} y={y0 + i * c + 0.5} width={c - 1} height={c - 1} rx="2" fill={on ? color : '#f3e7d1'} opacity={on === 'faint' ? 0.35 : 1} stroke="#dcc8a6" strokeWidth="0.6" />;
        }),
      )}
      <rect x={x0} y={y0} width={g} height={g} fill="none" stroke={ui.ink} strokeWidth="1.5" />
      <line x1={x0 + T * c} x2={x0 + T * c} y1={y0} y2={y0 + g} stroke={ui.ink} strokeWidth="1" strokeDasharray="3 3" />
      <line x1={x0} x2={x0 + g} y1={y0 + T * c} y2={y0 + T * c} stroke={ui.ink} strokeWidth="1" strokeDasharray="3 3" />
      <text x={x0 + g / 2} y={y0 - 7} textAnchor="middle" fontSize="13" fontWeight="800" fill={color === ui.accent ? ui.ink : color}>
        {name}
      </text>
    </g>
  );

  const hlA = (r, k) => (naive ? (r === bi ? 'faint' : false) : aTile && r === aTile[0] && k === aTile[1] ? true : r === bi ? 'faint' : false);
  const hlB = (k, col) => (naive ? (col === bj ? 'faint' : false) : bTile && k === bTile[0] && col === bTile[1] ? true : col === bj ? 'faint' : false);

  const smallTile = (x0, y0, color, label, filled) => (
    <g>
      {Array.from({ length: T * T }, (_, n) => (
        <rect key={n} x={x0 + (n % T) * sc + 0.5} y={y0 + Math.floor(n / T) * sc + 0.5} width={sc - 1} height={sc - 1} rx="2" fill={filled ? color : '#fbf3e4'} stroke="#dcc8a6" />
      ))}
      <text x={x0 + (T * sc) / 2} y={y0 + T * sc + 14} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={color}>
        {label}
      </text>
    </g>
  );

  const reads = naive ? Math.round((READS.naive * s.macs) / READS.macs) : s.reads;

  return (
    <FigureFrame
      title="Tiled matrix multiply in shared memory"
      kind="animation"
      hint="Click any tile of C to choose which output tile the block computes, then press Next to step through the loads, barriers and multiply-adds."
      caption="Staging a 4 × 4 tile of A and of B in shared memory lets 16 threads share every value they load, so each element read from global memory is used 4 times. Two barriers per step keep threads from reading tiles that are not loaded yet, or overwriting ones still in use."
      description={`C = A × B with N = 8 and TILE = 4. The block computing C tile (${bi}, ${bj}) loops over t = 0 and 1, loading A tile (${bi}, t) and B tile (t, ${bj}) into shared memory (32 global reads per step), synchronising, doing 64 multiply-adds, and synchronising again. In total 64 global reads for 128 multiply-adds, against 256 reads for the naive kernel. Current step: ${caption(stepper.step, bi, bj)}`}
      controls={
        <>
          <StepControls stepper={stepper} count={PLAN.length} caption={naive ? `Naive kernel: each of the 16 threads reads its own row of A and column of B straight from global memory (16 reads for 8 multiply-adds), so every element of the shaded strips is fetched 4 times.` : caption(stepper.step, bi, bj)} />
          <Readout label="Global reads (this block)" value={`${reads} of ${naive ? READS.naive : READS.tiled}`} tone={naive ? 'bad' : undefined} />
          <Readout label="Multiply-adds" value={`${s.macs} of ${READS.macs}`} />
          <Readout label="Reads per multiply-add" value={naive ? '2' : '0.5'} />
          <Toggle label="Show the naive kernel instead" checked={naive} onChange={setNaive} />
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 720, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Matrices A, B and C split into 4 by 4 tiles, and the block's shared memory">
        {grid(cx, by, COL_B, hlB, 'B (8 × 8, global memory)')}
        {grid(ax, cy, COL_A, hlA, 'A')}
        {/* C: clickable tiles */}
        {grid(cx, cy, ui.accent, (r, col) => (r === bi && col === bj ? (s.phase === 'write' ? true : 'faint') : false), 'C')}
        {Array.from({ length: NB }, (_, r) =>
          Array.from({ length: NB }, (_, col) => (
            <rect
              key={`ct${r}${col}`}
              x={cx + col * T * c}
              y={cy + r * T * c}
              width={T * c}
              height={T * c}
              fill="transparent"
              stroke={r === bi && col === bj ? ui.accent : 'transparent'}
              strokeWidth="3"
              style={{ cursor: 'pointer' }}
              tabIndex={0}
              role="button"
              aria-label={`Compute C tile (${r}, ${col})`}
              aria-pressed={r === bi && col === bj}
              onClick={() => {
                setTile([r, col]);
                stepper.reset();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setTile([r, col]);
                  stepper.reset();
                }
              }}
            />
          )),
        )}
        <text x={cx + bj * T * c + (T * c) / 2} y={cy + bi * T * c + (T * c) / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink} style={{ pointerEvents: 'none' }}>
          {s.phase === 'write' ? 'done' : `block (${bi},${bj})`}
        </text>

        {/* shared memory of the block */}
        <g opacity={naive ? 0.3 : 1}>
          <rect x={smX - 10} y={smY - 22} width={2 * T * sc + 54} height={T * sc + (narrow ? 76 : 126)} rx="10" fill="#fff8ea" stroke={ui.ink2} strokeWidth="1.5" />
          <text x={smX} y={smY - 6} fontSize="12.5" fontWeight="800" fill={ui.ink}>
            Shared memory (on the SM)
          </text>
          {smallTile(smX, smY + 6, COL_A, inShared ? `As = A(${bi},${s.t})` : 'As', inShared)}
          {smallTile(smX + T * sc + 30, smY + 6, COL_B, inShared ? `Bs = B(${s.t},${bj})` : 'Bs', inShared)}
          {!narrow && (
            <g>
              <rect x={smX} y={smY + T * sc + 40} width={2 * T * sc + 30} height="30" rx="6" fill={barrier ? ui.bad : '#efe4cf'} />
              <text x={smX + T * sc + 15} y={smY + T * sc + 60} textAnchor="middle" fontSize="12" fontWeight="800" fill={barrier ? '#fff' : ui.ink2}>
                {barrier ? 'BARRIER: all 16 threads wait' : s.phase === 'mac' ? 'multiply-accumulate: 64 MACs' : 'barrier (idle)'}
              </text>
            </g>
          )}
          {narrow && barrier && (
            <text x={smX + T * sc + 15} y={smY + T * sc + 40} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.bad}>
              BARRIER: all 16 threads wait
            </text>
          )}
        </g>
        {loading && !naive && (
          <text x={smX} y={smY + T * sc + (narrow ? 50 : 94)} fontSize="12" fontWeight="700" fill={ui.ink2}>
            ↑ 32 values copied in
          </text>
        )}
      </svg>
    </FigureFrame>
  );
}
