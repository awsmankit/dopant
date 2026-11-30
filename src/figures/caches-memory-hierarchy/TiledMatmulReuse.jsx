import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from './cacheUi.js';
import {
  N_DEFAULT as N,
  loadsNoReuse,
  loadsTiled,
  loadsPerStep,
  stepsPerTile,
  cTiles,
  footprintBytes,
  largestFittingTile,
  CAPACITIES,
  formatBytes,
  formatCount,
} from './tiledModel.js';

// Tiled matrix multiply: the learner drags the tile size along the traffic curve (loads fall by a factor
// of T) and sees the on-chip footprint grow as T^2 against real capacities; dragging the A tile along
// its row band shows the C tile staying put while A and B tiles stream past it.

const COL = { A: ui.blue, B: ui.ok, C: ui.accent };
const MAXLOG = Math.log2(N); // 12

function layout(narrow) {
  if (!narrow) return { W: 740, H: 384, S: 140, mx: 14, my: 26, px: 430, pw: 290, p1y: 34, p2y: 214, ph: 120 };
  return { W: 340, H: 730, S: 136, mx: 18, my: 40, px: 62, pw: 262, p1y: 416, p2y: 588, ph: 112 };
}

export default function TiledMatmulReuse() {
  const [logT, setLogT] = useState(6); // T = 64
  const [k, setK] = useState(0); // step along the shared dimension
  const [wrapRef, width] = useWidth(900);
  const svgRef = useRef(null);
  const narrow = width < 600;
  const L = layout(narrow);

  const T = 2 ** logT;
  const steps = stepsPerTile(N, T);
  const kk = Math.min(k, steps - 1);
  const loads = loadsTiled(N, T);
  const foot = footprintBytes(T);
  const fitting = CAPACITIES.filter((c) => foot <= c.bytes);

  // Matrices: B above C, A left of C (rows of A and columns of B line up with C).
  const { S } = L;
  const gap = 16;
  const A = { x: L.mx, y: L.my + S + gap };
  const B = { x: L.mx + S + gap, y: L.my };
  const C = { x: L.mx + S + gap, y: L.my + S + gap };
  const trueSide = (S * T) / N;
  const MIN_SIDE = 16;
  const side = Math.max(trueSide, MIN_SIDE); // keep tiny tiles visible and grabbable
  const enlarged = trueSide < MIN_SIDE;
  const stepPx = steps > 1 ? (S - side) / (steps - 1) : 0;
  const ci = 1; // which C tile is resident: the second tile row/column, so it is clearly a tile, not the corner
  const tileRow = Math.min(ci * side, S - side);
  const tileCol = Math.min(ci * side, S - side);
  const aTileX = A.x + kk * stepPx;
  const bTileY = B.y + kk * stepPx;

  // Plots: x = log2 T.
  const x = linear([0, MAXLOG], [L.px, L.px + L.pw]);
  const yLoads = log10([1e7, 1e12], [L.p1y + L.ph, L.p1y]);
  const yFoot = log10([4, 4e9], [L.p2y + L.ph, L.p2y]);
  const ts = Array.from({ length: MAXLOG + 1 }, (_, i) => i);
  const loadsPath = ts.map((i) => `${i ? 'L' : 'M'}${x(i)},${yLoads(loadsTiled(N, 2 ** i))}`).join('');
  const footPath = ts.map((i) => `${i ? 'L' : 'M'}${x(i)},${yFoot(footprintBytes(2 ** i))}`).join('');
  const clampLog = (v) => Math.max(0, Math.min(MAXLOG, Math.round(v)));
  const setT = (l) => {
    setLogT(clampLog(l));
    setK(0);
  };

  const desc = `Matrix multiply of ${N} by ${N} matrices with a ${T} by ${T} tile of C kept on chip. Each of the ${steps} steps along the shared dimension loads a ${T} by ${T} tile of A and of B, ${formatCount(loadsPerStep(T))} elements. With ${formatCount(cTiles(N, T))} C tiles the total is 2N³/T = ${formatCount(loads)} loads, ${T} times fewer than the ${formatCount(loadsNoReuse(N))} loads with no reuse. The three tiles need ${formatBytes(foot)} in FP32, which ${fitting.length ? `fits in the ${fitting.map((c) => c.label).join(', ')}` : 'fits in none of the 32 KiB L1, 1 MiB scratchpad or 24 MiB TPU buffer'}. The largest tiles that fit are T = 32 in 32 KiB, 256 in 1 MiB and 1024 in 24 MiB.`;

  const tileRect = (x0, y0, w, h, color, label, strong = true) => (
    <g>
      <rect x={x0} y={y0} width={w} height={h} fill={color} fillOpacity={strong ? 0.85 : 0.25} stroke={color} strokeWidth="1.5" />
      {label && w > 30 && (
        <text x={x0 + w / 2} y={y0 + h / 2 + 4} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff">
          {label}
        </text>
      )}
    </g>
  );

  return (
    <FigureFrame
      title="Tiling a matrix multiply: reuse against on-chip capacity"
      kind="interactive"
      hint="Drag the orange dot along the traffic curve to change the tile size T, then drag the blue A tile along its row: the orange C tile never moves."
      caption={`Keeping a T × T tile of C on chip while tiles of A and B stream past it cuts main-memory loads from 2N³ to 2N³/T. The price is capacity: three tiles take 3T² elements, so the best tile is the largest that fits (T = 64 needs 48 KiB in FP32).`}
      illustrative={enlarged ? 'tiles below about 470 × 470 are drawn larger than scale so they stay visible.' : undefined}
      description={desc}
      controls={
        <>
          <Readout label="Tile size T" value={`${T} × ${T}`} />
          <Readout label="Loads, 2N³/T" value={formatCount(loads)} />
          <Readout label="Fewer than no reuse" value={`${T}×`} tone={T >= 64 ? 'good' : undefined} />
          <Readout label="On-chip tiles, 3T² FP32" value={formatBytes(foot)} tone={foot > CAPACITIES[2].bytes ? 'bad' : undefined} />
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 940, margin: '0 auto', padding: '4px 0' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="Tiled matrix multiply and its memory traffic" style={{ userSelect: 'none', WebkitUserSelect: 'none' }}>
          {/* ---- Matrices ---- */}
          <text x={L.mx} y={L.my - 10} fontSize="13" fontWeight="800" fill={ui.ink}>
            C = A × B, N = {N}
          </text>
          {[
            ['B', B, `B (K × N)`],
            ['A', A, `A (N × K)`],
            ['C', C, `C (N × N)`],
          ].map(([key, p, lab]) => (
            <g key={key}>
              <rect x={p.x} y={p.y} width={S} height={S} fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
              <text x={key === 'B' ? (narrow ? p.x + S : p.x + S + 6) : p.x + S / 2} y={key === 'B' ? (narrow ? p.y - 6 : p.y + 14) : p.y + S + 15} textAnchor={key === 'B' ? (narrow ? 'end' : 'start') : 'middle'} fontSize="12.5" fontWeight="700" fill={COL[key]}>
                {lab}
              </text>
            </g>
          ))}
          {/* bands that this C tile needs */}
          <rect x={A.x} y={A.y + tileRow} width={S} height={side} fill={COL.A} fillOpacity="0.18" />
          <rect x={B.x + tileCol} y={B.y} width={side} height={S} fill={COL.B} fillOpacity="0.18" />
          {/* already-streamed part of the bands */}
          <rect x={A.x} y={A.y + tileRow} width={kk * stepPx} height={side} fill={COL.A} fillOpacity="0.35" />
          <rect x={B.x + tileCol} y={B.y} width={side} height={kk * stepPx} fill={COL.B} fillOpacity="0.35" />
          {/* tile grid of C when it is drawn to scale */}
          {!enlarged &&
            Array.from({ length: N / T - 1 }, (_, i) => (
              <g key={i} stroke={ui.grid} strokeWidth="1">
                <line x1={C.x + (i + 1) * side} x2={C.x + (i + 1) * side} y1={C.y} y2={C.y + S} />
                <line x1={C.x} x2={C.x + S} y1={C.y + (i + 1) * side} y2={C.y + (i + 1) * side} />
              </g>
            ))}
          {/* C tile, resident */}
          {tileRect(C.x + tileCol, C.y + tileRow, side, side, COL.C, 'on chip')}
          {/* B tile follows the A tile */}
          {tileRect(B.x + tileCol, bTileY, side, side, COL.B, `step ${kk + 1}`)}
          <path d={`M${B.x + tileCol + side + 6},${B.y + 4} v${S - 8}`} stroke={COL.B} strokeWidth="1.2" markerEnd="url(#tm-arr)" fill="none" />
          {/* A tile, draggable along K */}
          <path d={`M${A.x + 4},${A.y + tileRow - 6} h${S - 8}`} stroke={COL.A} strokeWidth="1.2" markerEnd="url(#tm-arr)" fill="none" />
          <text x={A.x + 2} y={A.y + tileRow - 10} fontSize="11" fill={COL.A}>K →</text>
          <DragHandle
            svgRef={svgRef}
            x={aTileX + side / 2}
            y={A.y + tileRow + side / 2}
            axis="x"
            label="Step along the shared dimension"
            valueText={`step ${kk + 1} of ${steps}`}
            onDrag={(p) => setK(stepPx > 0 ? Math.max(0, Math.min(steps - 1, Math.round((p.x - side / 2 - A.x) / stepPx))) : 0)}
            onStep={(d, big) => setK(Math.max(0, Math.min(steps - 1, kk + d * (big ? Math.max(1, steps / 8) : 1))))}
          >
            <rect x={-side / 2} y={-side / 2} width={side} height={side} fill={COL.A} fillOpacity="0.9" stroke="#fff" strokeWidth="1.5" />
            {side < 22 && <circle r="9" fill={COL.A} opacity="0.25" className="fk-drag__halo" />}
            <path d="M-5,0 h10 M-3,-3 l-3,3 l3,3 M3,-3 l3,3 l-3,3" stroke="#fff" strokeWidth="1.3" fill="none" transform={side < 14 ? 'scale(0.6)' : undefined} />
          </DragHandle>
          <text x={A.x} y={A.y + S + 30} fontSize="11.5" fill={ui.ink2}>
            step {kk + 1} of {formatCount(steps)} along K: {formatCount((kk + 1) * loadsPerStep(T))} of {formatCount(steps * loadsPerStep(T))} loaded
          </text>
          <text x={A.x} y={A.y + S + 45} fontSize="11.5" fill={ui.ink2}>
            for this C tile (2T² per step); {formatCount(cTiles(N, T))} C tiles
          </text>
          <defs>
            <marker id="tm-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill={ui.ink2} />
            </marker>
          </defs>

          {/* ---- Plot 1: main-memory loads ---- */}
          <text x={L.px - (narrow ? 50 : 40)} y={L.p1y - 12} fontSize="13" fontWeight="800" fill={ui.ink}>
            Main-memory loads (log scale)
          </text>
          {[1e8, 1e9, 1e10, 1e11, 1e12].map((v) => (
            <g key={v}>
              <line x1={L.px} x2={L.px + L.pw} y1={yLoads(v)} y2={yLoads(v)} stroke={ui.grid} />
              <text x={L.px - 5} y={yLoads(v) + 3.5} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
                10{['⁸', '⁹', '¹⁰', '¹¹', '¹²'][Math.round(Math.log10(v)) - 8]}
              </text>
            </g>
          ))}
          <line x1={L.px} x2={L.px + L.pw} y1={yLoads(loadsNoReuse(N))} y2={yLoads(loadsNoReuse(N))} stroke={ui.ink2} strokeDasharray="5 4" />
          <text x={L.px + L.pw} y={yLoads(loadsNoReuse(N)) - 5} textAnchor="end" fontSize="11" fill={ui.ink2}>
            no reuse: 2N³ = {formatCount(loadsNoReuse(N))}
          </text>
          <path d={loadsPath} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          {ts.map((i) => (
            <circle key={i} cx={x(i)} cy={yLoads(loadsTiled(N, 2 ** i))} r="2.6" fill={ui.ink} style={{ cursor: 'pointer' }} onClick={() => setT(i)} />
          ))}
          <line x1={x(logT)} x2={x(logT)} y1={L.p1y} y2={L.p2y + L.ph} stroke={ui.accent} strokeWidth="1.2" strokeDasharray="3 3" />
          <text x={x(logT) + (logT > 8 ? -6 : 6)} y={yLoads(loads) + (logT > 8 ? -10 : 16)} textAnchor={logT > 8 ? 'end' : 'start'} fontSize="12" fontWeight="800" fill={ui.accent} stroke={ui.paper} strokeWidth="3" paintOrder="stroke">
            {formatCount(loads)}
          </text>
          <DragHandle
            svgRef={svgRef}
            x={x(logT)}
            y={yLoads(loads)}
            axis="x"
            label="Tile size T"
            valueText={`T = ${T}, ${formatCount(loads)} loads, ${formatBytes(foot)} on chip`}
            onDrag={(p) => setT(x.invert(p.x))}
            onStep={(d, big) => setT(logT + d * (big ? 3 : 1))}
          />

          {/* ---- Plot 2: on-chip footprint ---- */}
          <text x={L.px - (narrow ? 50 : 40)} y={L.p2y - 12} fontSize="13" fontWeight="800" fill={ui.ink}>
            On-chip footprint 3T² × 4 B (log scale)
          </text>
          {CAPACITIES.map((c) => (
            <g key={c.bytes}>
              <line x1={L.px} x2={L.px + L.pw} y1={yFoot(c.bytes)} y2={yFoot(c.bytes)} stroke={foot <= c.bytes ? ui.ok : ui.ink2} strokeDasharray="5 3" strokeWidth="1.2" />
              <text x={L.px + 3} y={yFoot(c.bytes) - 3} fontSize="10.5" fill={foot <= c.bytes ? ui.ok : ui.ink2} stroke={ui.paper} strokeWidth="2.5" paintOrder="stroke">
                {c.label} (T ≤ {largestFittingTile(c.bytes)})
              </text>
            </g>
          ))}
          {[16, 1024, 2 ** 20, 2 ** 30].map((v) => (
            <text key={v} x={L.px - 5} y={yFoot(v) + 3.5} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
              {formatBytes(v).replace(' ', ' ')}
            </text>
          ))}
          <path d={footPath} fill="none" stroke={COL.C} strokeWidth="2.2" />
          <circle cx={x(logT)} cy={yFoot(foot)} r="6" fill={COL.C} stroke="#fff" strokeWidth="2" />
          <text x={x(logT) + (logT > 8 ? -9 : 9)} y={yFoot(foot) + 4} textAnchor={logT > 8 ? 'end' : 'start'} fontSize="12" fontWeight="800" fill={COL.C} stroke={ui.paper} strokeWidth="3" paintOrder="stroke">
            {formatBytes(foot)}
          </text>
          {/* shared x axis */}
          <line x1={L.px} x2={L.px + L.pw} y1={L.p2y + L.ph} y2={L.p2y + L.ph} stroke={ui.ink2} />
          {ts.filter((i) => i % 2 === 0).map((i) => (
            <text key={i} x={x(i)} y={L.p2y + L.ph + 13} textAnchor="middle" fontSize="10.5" fill={i === logT ? ui.accent : ui.ink2} fontWeight={i === logT ? 800 : 500}>
              {2 ** i}
            </text>
          ))}
          <text x={L.px + L.pw / 2} y={L.p2y + L.ph + 27} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>
            tile size T (N = {N}, FP32)
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
