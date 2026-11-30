import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { GRID, PINS, NETS, START, GOOD, blockRects, moveBlock, routeFloorplan } from './pdModel.js';
import { useWidth } from './useWidth.js';

// Drag the three hard blocks (two SRAM macros and a MAC array) around a core. Every move re-runs a small
// global router (pdModel.js): the wide buses between the blocks are routed in bundles through a grid of
// gcells, and each gcell is coloured by how many of its routing tracks are used.

const CELL = 34;
const X0 = 46;
const Y0 = 8;
const W = X0 * 2 + GRID.cols * CELL;
const H = Y0 + GRID.rows * CELL + 12;
const NET_COLOUR = [series[2], series[1], series[4], series[3]];
const NET_NAME = ['data in → activation SRAM', 'activation SRAM → MAC array', 'weight SRAM → MAC array', 'MAC array → results out'];

// Cream when idle, orange as a gcell fills up, red once more wires want to pass than it has tracks.
function heat(f) {
  if (f > 1) return '#c8331f';
  const stops = [
    [0, [246, 232, 204]],
    [0.6, [243, 210, 160]],
    [1, [232, 135, 58]],
  ];
  const i = f <= 0.6 ? 0 : 1;
  const [a, ca] = stops[i];
  const [b, cb] = stops[i + 1];
  const t = Math.max(0, Math.min(1, (f - a) / (b - a)));
  return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * t)).join(',')})`;
}

const pct = (f) => `${Math.round(f * 100)} %`;

export default function MacroFloorplan() {
  const svgRef = useRef(null);
  const grab = useRef(null);
  const [place, setPlace] = useState(START);
  const [active, setActive] = useState(null);
  const [boxRef, width] = useWidth();
  const k = Math.min(1.7, Math.max(1, 560 / width)); // larger labels on phones
  const r = useMemo(() => routeFloorplan(place), [place]);
  const rects = blockRects(place);

  const onDown = (id) => (e) => {
    e.preventDefault();
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    grab.current = { id, dx: p.x - (X0 + place[id].x * CELL), dy: p.y - (Y0 + place[id].y * CELL) };
    setActive(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    const g = grab.current;
    if (!g || !svgRef.current) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    const x = Math.round((p.x - g.dx - X0) / CELL);
    const y = Math.round((p.y - g.dy - Y0) / CELL);
    setPlace((prev) => (prev[g.id].x === x && prev[g.id].y === y ? prev : moveBlock(prev, g.id, x, y)));
  };
  const onUp = (e) => {
    grab.current = null;
    setActive(null);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onKey = (id) => (e) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    setPlace((prev) => moveBlock(prev, id, prev[id].x + d[0], prev[id].y + d[1]));
  };

  const centre = (k) => {
    const c = k % GRID.cols;
    const row = Math.floor(k / GRID.cols);
    return [X0 + (c + 0.5) * CELL, Y0 + (row + 0.5) * CELL];
  };
  // Spread the bundles of one bus a little so each is visible.
  const bundleIndex = {};
  // Where a path meets the block or the edge pins it joins: the edge between its end gcell and the block.
  const edgePoint = (k, id) => {
    const [x, y] = centre(k);
    if (id === 'in') return [X0, y];
    if (id === 'out') return [X0 + GRID.cols * CELL, y];
    const b = rects.find((q) => q.id === id);
    const c = k % GRID.cols;
    const row = Math.floor(k / GRID.cols);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc;
      const rr = row + dr;
      if (cc >= b.x && cc < b.x + b.w && rr >= b.y && rr < b.y + b.h) return [x + (dc * CELL) / 2, y + (dr * CELL) / 2];
    }
    return [x, y];
  };
  const paths = r.routes.map((rt) => {
    const i = (bundleIndex[rt.net] = (bundleIndex[rt.net] ?? -1) + 1);
    const off = ((i % 4) - 1.5) * 3.2;
    const net = NETS[rt.net];
    const pts = [edgePoint(rt.cells[0], net.from), ...rt.cells.map(centre), edgePoint(rt.cells[rt.cells.length - 1], net.to)];
    return { ...rt, points: pts.map((p) => p.map((v) => v + off).join(',')).join(' ') };
  });

  const over = r.overflow > 0;
  const desc = `Core of ${GRID.cols} by ${GRID.rows} routing tiles. ${rects
    .map((b) => `${b.label} at column ${b.x + 1}, row ${b.y + 1}`)
    .join('; ')}. Routed wire length ${r.wireLengthMm.toFixed(1)} mm; busiest tile ${pct(r.worst)} of its tracks; ${r.overflow} tiles over capacity${r.unrouted ? `; ${r.unrouted} wires could not be routed` : ''}.`;

  return (
    <FigureFrame
      title="Where the big blocks go decides the wires"
      kind="interactive"
      hint="Drag the grey blocks around the core (or focus one and use the arrow keys). Put each SRAM beside the block it feeds and watch the wire length and the red hot spots."
      caption="Every bus between the blocks must be routed through the tiles of the core. Blocks far from what they talk to make long wires; buses squeezed past a block's corner or through a narrow gap fill the tracks there and turn red (congestion). A good floorplan puts each memory beside its user and leaves room around the pins."
      illustrative={`a much-simplified global router: ${GRID.cols} × ${GRID.rows} tiles of ${GRID.gcellUm} µm, ${GRID.cap} tracks each, ${GRID.base} of them already used by local wiring between standard cells, buses routed in bundles of ${GRID.bundle} wires. Wires may not cross the blocks here; in a real chip some upper metal layers can pass over a macro. Block sizes and bus widths are invented.`}
      description={desc}
      controls={
        <>
          <Readout label="Wire length (buses)" value={`${r.wireLengthMm.toFixed(1)} mm`} />
          <Readout label="Busiest tile" value={pct(r.worst)} tone={r.worst > 1 ? 'bad' : undefined} />
          <Readout label="Tiles over capacity" value={r.unrouted ? `${r.overflow}, ${r.unrouted} wires unrouted` : String(r.overflow)} tone={over || r.unrouted ? 'bad' : 'good'} />
          <Button onClick={() => setPlace(GOOD)}>Show a good plan</Button>
          <Button onClick={() => setPlace(START)}>Start again</Button>
        </>
      }
    >
      <div ref={boxRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Floorplan with a congestion heat map">
          {/* heat map of routing use per tile */}
          {Array.from(r.use, (u, k) => {
            const c = k % GRID.cols;
            const row = Math.floor(k / GRID.cols);
            const f = u / GRID.cap;
            return (
              <rect key={k} x={X0 + c * CELL} y={Y0 + row * CELL} width={CELL} height={CELL} fill={heat(f)} stroke="#e3c99c" strokeWidth="0.6" />
            );
          })}
          {Array.from(r.use, (u, k) =>
            u > GRID.cap ? (
              <text key={`o${k}`} x={centre(k)[0]} y={centre(k)[1] + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff">!</text>
            ) : null,
          )}
          <rect x={X0} y={Y0} width={GRID.cols * CELL} height={GRID.rows * CELL} fill="none" stroke={ui.ink} strokeWidth="2" />

          {/* routed bundles */}
          {paths.map((p, i) => (
            <polyline key={i} points={p.points} fill="none" stroke={NET_COLOUR[p.net]} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" opacity="0.85" />
          ))}

          {/* I/O pins on the core edges */}
          {Object.entries(PINS).map(([id, pin]) => {
            const xs = pin.cells.map(([c]) => c);
            const ys = pin.cells.map(([, row]) => row);
            const left = xs[0] === 0;
            const yTop = Y0 + Math.min(...ys) * CELL;
            const h = (Math.max(...ys) - Math.min(...ys) + 1) * CELL;
            const x = left ? X0 - 10 : X0 + GRID.cols * CELL;
            return (
              <g key={id}>
                {pin.cells.map(([, row]) => (
                  <rect key={row} x={x} y={Y0 + row * CELL + 9} width="10" height={CELL - 18} fill={ui.accent} />
                ))}
                <text
                  transform={`translate(${left ? X0 - 18 : X0 + GRID.cols * CELL + 24} ${yTop + h / 2}) rotate(-90)`}
                  textAnchor="middle"
                  fontSize={15 * k}
                  fontWeight="700"
                  fill={ui.ink}
                >
                  {pin.label}
                </text>
              </g>
            );
          })}

          {/* the draggable hard blocks */}
          {rects.map((b) => {
            const x = X0 + b.x * CELL;
            const y = Y0 + b.y * CELL;
            const on = active === b.id;
            return (
              <g
                key={b.id}
                role="button"
                tabIndex={0}
                aria-label={`${b.label}, column ${b.x + 1}, row ${b.y + 1}. Arrow keys move it.`}
                onPointerDown={onDown(b.id)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={onKey(b.id)}
                style={{ cursor: on ? 'grabbing' : 'grab', touchAction: 'none' }}
              >
                <rect x={x + 2} y={y + 2} width={b.w * CELL - 4} height={b.h * CELL - 4} rx="4" fill={b.id === 'mac' ? '#7d6a8f' : '#6f7684'} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 3.5 : 1.5} />
                {b.id === 'mac'
                  ? Array.from({ length: 9 }, (_, i) => (
                      <rect key={i} x={x + 12 + (i % 3) * 38} y={y + 46 + Math.floor(i / 3) * 26} width="30" height="18" rx="2" fill="#9585a8" />
                    ))
                  : Array.from({ length: 5 }, (_, i) => <line key={i} x1={x + 10} x2={x + b.w * CELL - 10} y1={y + 44 + i * 10} y2={y + 44 + i * 10} stroke="#8d95a3" strokeWidth="3" />)}
                {(k > 1.3 ? b.short.split(' ') : [b.short]).map((line, i) => (
                  <text key={i} x={x + (b.w * CELL) / 2} y={y + 8 + 17 * k * (i + 1)} textAnchor="middle" fontSize={17 * k} fontWeight="800" fill="#fff" paintOrder="stroke" stroke={b.id === 'mac' ? '#7d6a8f' : '#6f7684'} strokeWidth="4">
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', padding: '6px 14px 0', fontSize: '0.85rem' }}>
        {NETS.map((n, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 18, height: 4, background: NET_COLOUR[i], borderRadius: 2 }} />
            {NET_NAME[i]} ({n.width} wires)
          </span>
        ))}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 54, height: 10, background: `linear-gradient(90deg, ${heat(0)}, ${heat(0.5)}, ${heat(1)}, ${heat(1.1)})`, borderRadius: 2 }} />
          tracks used: none → full → over
        </span>
      </div>
    </FigureFrame>
  );
}
