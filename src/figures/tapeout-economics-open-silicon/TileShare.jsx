import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { TT, TT_PROCESSES, parseShape, shapeArea, nearestShape, ttOrder } from './tapeoutModel.js';
import { useNarrow } from './format.js';

// One shared Tiny Tapeout chip: a grid of tiles, most of them other people's designs. Drag the corner of
// your (orange) project to claim more tiles; it snaps to the shapes the tools support. The tile size is
// the real one for each process, and the price is 70 € per tile.

const COLS = 10;
const ROWS = 8;
const OTHER = ['#d9c19a', '#cdb48a', '#e2cda6', '#c8ae84', '#dcc49d'];

export default function TileShare() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [proc, setProc] = useState('sky');
  const [shape, setShape] = useState('1x1');
  const P = TT_PROCESSES[proc];
  const s = P.shapes[shape] ? shape : '1x1';
  const { cols, rows, tiles } = parseShape(s);
  const [wUm, hUm] = P.shapes[s];
  const [tw, th] = P.shapes['1x1'];

  const W = narrow ? 380 : 620;
  const pad = 14;
  const cw = (W - 2 * pad) / COLS;
  const ch = cw * (th / tw);
  const H = pad * 2 + ch * ROWS + (narrow ? 46 : 26);
  const ordered = Object.keys(P.shapes).sort((a, b) => parseShape(a).tiles - parseShape(b).tiles || shapeArea(proc, a) - shapeArea(proc, b));

  const pick = (p) => {
    setProc(p);
    if (!TT_PROCESSES[p].shapes[shape]) setShape('1x1');
  };

  return (
    <FigureFrame
      title="Your tiles on a shared chip"
      kind="interactive"
      hint="Drag the orange corner to claim more tiles. Switch the process to see how big a tile is on each."
      caption="Hundreds of designs share one chip, one mask set and one harness, so each pays only for its tiles. You buy area, not chips: one chip on a dev kit comes with the order."
      illustrative="the tile grid is simplified; the real chip also has a shared harness, pads and a multiplexer that selects one design at a time, and its tile count differs."
      description={`${P.name}: one tile is ${tw} × ${th} µm. Your project is ${s} (${tiles} tiles), ${wUm} × ${hUm} µm, ${shapeArea(proc, s).toFixed(4)} mm², tile cost ${tiles * TT.tilePrice} €.`}
      controls={
        <>
          <Segmented label="Process" value={proc} onChange={pick} options={Object.entries(TT_PROCESSES).map(([id, p]) => ({ value: id, label: p.name }))} />
          <Readout label="Your shape" value={`${s} = ${tiles} tile${tiles > 1 ? 's' : ''}`} />
          <Readout label="Size" value={`${Math.round(wUm)} × ${Math.round(hUm)} µm`} />
          <Readout label="Area" value={`${shapeArea(proc, s).toFixed(3)} mm²`} />
          <Readout label="Tiles" value={`${tiles} × 70 € = ${(tiles * TT.tilePrice).toLocaleString('en-US')} €`} />
          <Readout label="Order with dev kit" value={`${ttOrder(tiles).toLocaleString('en-US')} € (${ttOrder(tiles, true).toLocaleString('en-US')} € individual)`} tone="good" />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A shared chip divided into tiles, with your project's corner draggable">
        <rect x={pad - 6} y={pad - 6} width={W - 2 * pad + 12} height={ch * ROWS + 12} rx="6" fill="#3b2c22" />
        {Array.from({ length: ROWS }, (_, r) =>
          Array.from({ length: COLS }, (_, c) => {
            if (c < cols && r < rows) return null;
            const k = (c * 7 + r * 13 + ((c * r) % 5)) % OTHER.length;
            return <rect key={`${r}-${c}`} x={pad + c * cw + 1} y={pad + r * ch + 1} width={cw - 2} height={ch - 2} rx="2" fill={OTHER[k]} />;
          }),
        )}
        <rect x={pad + 1} y={pad + 1} width={cols * cw - 2} height={rows * ch - 2} rx="3" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        <text x={pad + Math.min(cols * cw, W / 2) / 2} y={pad + (rows * ch) / 2 + 5} textAnchor="middle" fontSize={narrow ? 13 : 13.5} fontWeight="800" fill="#fff">{cols * cw > 70 ? 'yours' : ''}</text>
        <text x={W / 2} y={H - (narrow ? 28 : 8)} textAnchor="middle" fontSize={narrow ? 14 : 13} fill={ui.ink2}>
          beige: other people’s designs{narrow ? '' : ` · one tile = ${tw} × ${th} µm on ${P.name}`}
        </text>
        {narrow && <text x={W / 2} y={H - 8} textAnchor="middle" fontSize={14} fill={ui.ink2}>one tile = {tw} × {th} µm on {P.name}</text>}
        <DragHandle
          svgRef={svgRef}
          x={pad + cols * cw}
          y={pad + rows * ch}
          axis="xy"
          label="Your project's size in tiles"
          valueText={`${s}, ${tiles} tiles`}
          onDrag={({ x, y }) => {
            const c = Math.max(1, Math.min(COLS, Math.round((x - pad) / cw)));
            const r = Math.max(1, Math.min(ROWS, Math.round((y - pad) / ch)));
            setShape(nearestShape(proc, c, r));
          }}
          onStep={(dir) => setShape((cur) => ordered[Math.min(ordered.length - 1, Math.max(0, ordered.indexOf(cur) + dir))])}
        >
          <circle r="12" fill={ui.accent} opacity="0.25" />
          <circle r="8" fill={ui.accent} stroke="#fff" strokeWidth="2.5" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
