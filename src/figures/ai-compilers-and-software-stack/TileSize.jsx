import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { bigTile, RIDGE, SM_REGISTER_BYTES, TILES } from './compilerModel.js';
import { fmtBytes, fmtKiB } from './format.js';

// A 4,096³ fp16 matrix multiply. Drag the corner of the shaded output tile: a bigger tile loads each
// input fewer times (less traffic, more FLOP per byte) but needs more on-chip memory for its
// accumulators.

const W = 560;
const H = 376;
const AX = 12;
const AW = 84;
const CX = 108;
const CY = 128;
const CS = 200;
const BY = 30;
const BH = 86;
const tilePx = (t) => 10 + ((Math.log2(t) - 4) / 6) * (CS - 40);
const tileFromPx = (p) => 2 ** (4 + ((Math.max(10, Math.min(CS - 30, p)) - 10) / (CS - 40)) * 6);
const snap = (t) => TILES.reduce((best, c) => (Math.abs(Math.log2(c) - Math.log2(t)) < Math.abs(Math.log2(best) - Math.log2(t)) ? c : best), TILES[0]);

// Log-scale bars on the right.
const BX = 336;
const BW = 208;
const logX = (v, lo, hi) => BX + ((Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * BW;

export default function TileSize() {
  const svgRef = useRef(null);
  const [t, setT] = useState(64);
  const r = bigTile(t);
  const px = tilePx(t);
  const reachesRidge = r.intensity >= RIDGE;
  const fits = r.accBytes < SM_REGISTER_BYTES;
  const step = (dir) => setT((v) => TILES[Math.min(TILES.length - 1, Math.max(0, TILES.indexOf(v) + dir))]);

  const I_LO = 1;
  const I_HI = 1000;
  const M_LO = 1024;
  const M_HI = 8 * 1024 * 1024;

  return (
    <FigureFrame
      title="Pick a tile: less traffic, more on-chip memory"
      kind="interactive"
      hint="Drag the orange corner of the output tile to make it bigger or smaller."
      caption="Each doubling of the tile side halves the traffic and doubles the FLOP per byte, but quadruples the accumulators the tile must keep on chip. The ridge point needs a tile of about 640, far more than one SM holds, so real kernels also rely on the L2 cache."
      illustrative="the tile is drawn on a log scale so small tiles stay visible, and A and B are drawn narrower than they are. Traffic counts every reload from memory, assuming no reuse in a cache."
      description={`Tile ${t} × ${t} of a 4,096 × 4,096 × 4,096 fp16 multiply: ${fmtBytes(r.bytes)} of traffic, ${r.intensity.toFixed(1)} FLOP per byte against a ridge point of ${RIDGE.toFixed(0)}; ${fmtKiB(r.accBytes)} of fp32 accumulators against a 256 KB register file per SM.`}
      controls={
        <>
          <Readout label="Tile" value={`${t} × ${t}`} />
          <Readout label="Traffic" value={fmtBytes(r.bytes)} />
          <Readout label="FLOP per byte" value={r.intensity.toFixed(1)} tone={reachesRidge ? 'good' : 'bad'} />
          <Readout label="Accumulators" value={fmtKiB(r.accBytes)} tone={fits ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Matrices A, B and C with one output tile">
        {/* B on top */}
        <rect x={CX} y={BY} width={CS} height={BH} fill="#eef2fa" stroke={ui.ink} strokeWidth="1.3" />
        <rect x={CX} y={BY} width={px} height={BH} fill={ui.blue} opacity="0.3" />
        <text x={CX + CS / 2} y={BY - 8} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>B (K × N)</text>
        {/* A on the left */}
        <rect x={AX} y={CY} width={AW} height={CS} fill="#eef2fa" stroke={ui.ink} strokeWidth="1.3" />
        <rect x={AX} y={CY} width={AW} height={px} fill={ui.blue} opacity="0.3" />
        <text x={AX + AW / 2} y={CY + CS + 20} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>A (M × K)</text>
        {/* C */}
        <rect x={CX} y={CY} width={CS} height={CS} fill={ui.paper} stroke={ui.ink} strokeWidth="1.3" />
        <rect x={CX} y={CY} width={px} height={px} fill={ui.accent} opacity="0.45" stroke={ui.accent} strokeWidth="2" />
        <text x={CX + CS / 2} y={CY + CS + 20} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>C (M × N)</text>
        <text x={CX + CS - 8} y={CY + CS - 10} textAnchor="end" fontSize="12.5" fill={ui.ink2}>{(4096 / t) ** 2} tiles</text>
        <text x={CX + px + 14} y={CY + px + 6} fontSize="13" fontWeight="800" fill={ui.accent}>{t} × {t}</text>
        <text x={AX} y={CY + CS + 42} fontSize="12.5" fill={ui.ink2}>each A row loaded {4096 / t}×, each B column {4096 / t}×</text>
        <DragHandle
          svgRef={svgRef}
          x={CX + px}
          y={CY + px}
          axis="xy"
          label="Tile side"
          valueText={`${t} by ${t}`}
          onDrag={({ x, y }) => setT(snap(tileFromPx(Math.max(x - CX, y - CY))))}
          onStep={step}
        />

        {/* Bar 1: FLOP per byte */}
        <text x={BX} y={48} fontSize="14" fontWeight="800" fill={ui.ink}>FLOP per byte</text>
        <rect x={BX} y={58} width={BW} height={26} fill="#f3e3c6" />
        <rect x={BX} y={58} width={logX(r.intensity, I_LO, I_HI) - BX} height={26} fill={reachesRidge ? ui.ok : ui.blue} style={{ transition: 'width 200ms' }} />
        <line x1={logX(RIDGE, I_LO, I_HI)} x2={logX(RIDGE, I_LO, I_HI)} y1={52} y2={92} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
        <text x={BX} y={142} fontSize="12.5" fill={ui.ink}>dashed: H100 ridge point ≈ {RIDGE.toFixed(0)}</text>
        {[1, 10, 100, 1000].map((v) => (
          <text key={v} x={logX(v, I_LO, I_HI)} y={104} textAnchor="middle" fontSize="11" fill={ui.ink2}>{v}</text>
        ))}

        {/* Bar 2: accumulators */}
        <text x={BX} y={176} fontSize="14" fontWeight="800" fill={ui.ink}>Accumulators on chip</text>
        <rect x={BX} y={186} width={BW} height={26} fill="#f3e3c6" />
        <rect x={BX} y={186} width={logX(r.accBytes, M_LO, M_HI) - BX} height={26} fill={fits ? ui.ok : ui.bad} style={{ transition: 'width 200ms' }} />
        <line x1={logX(SM_REGISTER_BYTES, M_LO, M_HI)} x2={logX(SM_REGISTER_BYTES, M_LO, M_HI)} y1={180} y2={220} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
        <text x={BX} y={252} fontSize="12.5" fill={ui.ink}>dashed: one SM’s registers, 256 KB</text>
        {[[1024, '1 KB'], [32 * 1024, '32 KB'], [1024 * 1024, '1 MB']].map(([v, l]) => (
          <text key={l} x={logX(v, M_LO, M_HI)} y={232} textAnchor="middle" fontSize="11" fill={ui.ink2}>{l}</text>
        ))}

        <text x={BX} y={300} fontSize="13" fill={reachesRidge ? ui.ok : ui.ink}>
          {reachesRidge ? 'Reaches the ridge: compute-bound' : 'Below the ridge: memory-bound'}
        </text>
        <text x={BX} y={322} fontSize="13" fill={fits ? ui.ok : ui.bad}>
          {fits ? 'Fits in one SM' : r.accBytes === SM_REGISTER_BYTES ? 'Fills every register of one SM' : 'Does not fit in one SM'}
        </text>
      </svg>
    </FigureFrame>
  );
}
