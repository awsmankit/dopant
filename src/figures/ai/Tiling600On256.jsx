import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { tiling } from './systolicModel.js';
import { useNarrow } from './useNarrow.js';

// A weight matrix tiled onto a 256 x 256 and a 512 x 512 array, drawn to scale. The learner drags the
// matrix's corner to change its shape; wasted array positions in the partial tiles are hatched.

const ARRAYS = [256, 512];
const MAX = 1100;

function TileDrawing({ K, N, R, x0, y0, scale, svgRef, onResize, label }) {
  const t = tiling(K, N, R);
  const gw = t.cols * R * scale;
  const gh = t.rows * R * scale;
  return (
    <g>
      <text x={x0} y={y0 - 12} fontSize="13.5" fontWeight="800" fill={ui.ink}>
        {label}: {t.passes} passes, {Math.round(t.utilisation * 100)}% used
      </text>
      <rect x={x0} y={y0} width={gw} height={gh} fill="url(#tl-hatch)" stroke={ui.ink2} />
      <rect x={x0} y={y0} width={N * scale} height={K * scale} fill="#9db4e3" />
      {Array.from({ length: t.rows + 1 }, (_, i) => (
        <line key={`r${i}`} x1={x0} x2={x0 + gw} y1={y0 + i * R * scale} y2={y0 + i * R * scale} stroke={ui.ink} strokeWidth="1.5" />
      ))}
      {Array.from({ length: t.cols + 1 }, (_, j) => (
        <line key={`c${j}`} x1={x0 + j * R * scale} x2={x0 + j * R * scale} y1={y0} y2={y0 + gh} stroke={ui.ink} strokeWidth="1.5" />
      ))}
      {t.lastCol < R && (
        <text x={x0 + (t.cols - 1) * R * scale + (t.lastCol * scale) / 2} y={y0 + gh + 14} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.blue}>
          {t.lastCol}
        </text>
      )}
      {t.lastRow < R && (
        <text x={x0 + gw + 4} y={y0 + (t.rows - 1) * R * scale + (t.lastRow * scale) / 2 + 4} fontSize="11" fontWeight="700" fill={ui.blue}>
          {t.lastRow}
        </text>
      )}
      <DragHandle
        svgRef={svgRef}
        x={x0 + N * scale}
        y={y0 + K * scale}
        axis="xy"
        label={`Matrix size, ${K} by ${N}`}
        valueText={`${K} by ${N}: ${t.passes} passes, ${Math.round(t.utilisation * 100)} percent on the ${R} array`}
        onDrag={(p) => onResize((p.y - y0) / scale, (p.x - x0) / scale)}
        onStep={(dir, big) => onResize(K + dir * (big ? 64 : 8), N + dir * (big ? 64 : 8))}
      />
    </g>
  );
}

export default function Tiling600On256() {
  const [K, setK] = useState(600);
  const [N, setN] = useState(600);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const scale = narrow ? 0.36 : 0.27;
  const box = MAX * scale + 30;
  const W = narrow ? box + 40 : 2 * box + 60;
  const H = narrow ? 2 * box + 80 : box + 60;
  const clamp = (v) => Math.max(16, Math.min(1024, Math.round(v / 8) * 8));
  const onResize = (k, n) => {
    setK(clamp(k));
    setN(clamp(n));
  };
  const a = tiling(K, N, 256);
  const b = tiling(K, N, 512);

  return (
    <FigureFrame
      title="Tile quantisation: when a bigger array loses"
      kind="interactive"
      hint="Drag the orange corner of the matrix to change its shape, and compare how much of each array the partial tiles waste."
      caption="A 600 × 600 weight matrix needs 9 passes on a 256 × 256 array (61% of positions used) but 4 on a 512 × 512 array (34%), and each of those passes takes about four times as long. Bigger arrays win on big layers and lose on odd-sized ones, which is why the first TPU stayed at 256 × 256."
      description={`A ${K} by ${N} weight matrix drawn to scale over tile grids. On a 256 by 256 array it needs ${a.passes} passes covering ${a.positions.toLocaleString('en-US')} positions for ${a.weights.toLocaleString('en-US')} weights, ${Math.round(a.utilisation * 100)}% utilisation. On a 512 by 512 array it needs ${b.passes} passes and ${b.positions.toLocaleString('en-US')} positions, ${Math.round(b.utilisation * 100)}%. The chapter's case, 600 by 600, gives 9 passes at 61% and 4 passes at 34%.`}
      controls={
        <>
          <Readout label="Weight matrix" value={`${K} × ${N}`} />
          <Readout label="256 × 256 array" value={`${a.passes} passes, ${Math.round(a.utilisation * 100)}%`} />
          <Readout label="512 × 512 array" value={`${b.passes} passes, ${Math.round(b.utilisation * 100)}%`} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {[
              [600, 600, '600 × 600 (TPU LSTM)'],
              [512, 512, '512 × 512'],
              [1000, 300, '1000 × 300'],
            ].map(([k, n, l]) => (
              <Button key={l} onClick={() => onResize(k, n)}>
                {l}
              </Button>
            ))}
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 760, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Weight matrix over 256 and 512 tile grids">
        <defs>
          <pattern id="tl-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="#fbe7e2" />
            <line x1="0" y1="0" x2="0" y2="7" stroke={ui.bad} strokeWidth="1.6" opacity="0.5" />
          </pattern>
        </defs>
        {ARRAYS.map((R, i) => (
          <TileDrawing key={R} K={K} N={N} R={R} label={`${R} × ${R} array`} x0={narrow ? 16 : 16 + i * (box + 30)} y0={narrow ? 36 + i * (box + 40) : 36} scale={scale} svgRef={svgRef} onResize={onResize} />
        ))}
        <g transform={`translate(${narrow ? 16 : W - 260} ${H - 14})`}>
          <rect width="12" height="12" y="-10" fill="#9db4e3" />
          <text x="17" y="0" fontSize="11.5" fill={ui.ink2}>real weights</text>
          <rect x="105" width="12" height="12" y="-10" fill="url(#tl-hatch)" stroke={ui.ink2} />
          <text x="122" y="0" fontSize="11.5" fill={ui.ink2}>array positions wasted</text>
        </g>
      </svg>
    </FigureFrame>
  );
}
