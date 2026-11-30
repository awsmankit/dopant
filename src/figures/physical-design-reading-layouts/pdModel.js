// Pure data and maths for the physical-design figures (tested in pdModel.test.js).
//
// 1. STAGES and stageCells(): the five physical-design stages, and the cells placed in the overview die.
// 2. routeFloorplan(): a tiny global router on a grid of gcells, for the drag-the-macros congestion figure.
// 3. checkLayout(): a two-wire met1 layout checked for SKY130 width and spacing rules (DRC) and against
//    its schematic (LVS).

// ---------------------------------------------------------------------------------------------------
// 1. The stages, in the order the flow runs them (from the chapter's stage table).
export const STAGES = [
  {
    id: 'floorplan',
    name: 'Floorplan',
    decides: 'Die and core size, rows, I/O pin positions, macro positions, the power grid',
    needs: 'Netlist, cell sizes (LEF), a utilisation target',
    key: 'Grey: SRAM macros. Purple: power ring and straps. Blue lines: power rails along the rows. Orange: I/O pins.',
  },
  {
    id: 'place',
    name: 'Placement',
    decides: 'The position of every standard cell, in a row, with no overlaps',
    needs: 'The floorplan',
    key: 'Blue-grey: standard cells, each a whole number of sites wide, never on a macro.',
  },
  {
    id: 'cts',
    name: 'Clock tree',
    decides: 'The buffered network that carries the clock to every flip-flop',
    needs: 'Placed cells, the clock definition',
    key: 'Yellow: clock wires and buffers. Every leaf buffer is the same wire length from the root at the centre.',
  },
  {
    id: 'route',
    name: 'Routing',
    decides: 'The path of every wire, on which metal layer, and every via',
    needs: 'The placed and clocked design',
    key: 'Blue: met1 wires, running left to right. Pink: met2 wires, running up and down. Black squares: vias joining them.',
  },
  {
    id: 'finish',
    name: 'Finish and check',
    decides: 'Filler cells, antenna repair, DRC and LVS, the final GDSII file',
    needs: 'The routed design',
    key: 'Beige: filler cells fill the empty gaps in the rows.',
  },
];

// The overview die, in drawing units: 12 rows of 60 sites; two macros cut the rows.
export const OVERVIEW = {
  rows: 12,
  sites: 60,
  macros: [
    { id: 'm1', label: 'SRAM', x: 0, y: 0, w: 16, h: 5 }, // x, w in sites; y, h in rows
    { id: 'm2', label: 'SRAM', x: 44, y: 7, w: 16, h: 5 },
  ],
};

// Deterministic pseudo-random numbers (a linear congruential generator), so every render is the same.
export function lcg(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function insideMacro(site, row, macros) {
  return macros.some((m) => site >= m.x && site < m.x + m.w && row >= m.y && row < m.y + m.h);
}

/**
 * Standard cells placed left to right in each row, skipping macro sites. Widths are whole sites (1 to 4),
 * and a gap of 0 to 2 sites is left after each cell for the router (later filled by filler cells).
 * Returns { cells: [{row, x, w}], fillers: [{row, x, w}] }.
 */
export function stageCells(fp = OVERVIEW, seed = 7) {
  const rnd = lcg(seed);
  const cells = [];
  const fillers = [];
  for (let row = 0; row < fp.rows; row++) {
    let x = 0;
    while (x < fp.sites) {
      if (insideMacro(x, row, fp.macros)) {
        x++;
        continue;
      }
      let free = 0;
      while (x + free < fp.sites && !insideMacro(x + free, row, fp.macros)) free++;
      const w = Math.min(free, 1 + Math.floor(rnd() * 4));
      cells.push({ row, x, w });
      x += w;
      const gap = Math.floor(rnd() * 3);
      let g = 0;
      while (g < gap && x < fp.sites && !insideMacro(x, row, fp.macros)) {
        g++;
        x++;
      }
      if (g) fillers.push({ row, x: x - g, w: g });
    }
  }
  return { cells, fillers };
}

/**
 * Signal wires for the overview die: each joins a cell to another cell up to `reach` rows away, as an
 * L-shape: a horizontal run on met1 along the first cell's row, a via, then a vertical run on met2.
 * Returns [{ h: {row, x0, x1}, v: {x, row0, row1} | null, via: {x, row} | null }] in sites and rows
 * (x at the cell's centre, rows at the row's centre).
 */
export function stageWires(cells, count = 36, seed = 3, reach = 3) {
  const rnd = lcg(seed);
  const wires = [];
  for (let i = 0; i < count; i++) {
    const a = cells[Math.floor(rnd() * cells.length)];
    const near = cells.filter((c) => c !== a && Math.abs(c.row - a.row) <= reach && Math.abs(c.x - a.x) <= 14);
    if (!near.length) continue;
    const b = near[Math.floor(rnd() * near.length)];
    const ax = a.x + a.w / 2;
    const bx = b.x + b.w / 2;
    const h = { row: a.row, x0: Math.min(ax, bx), x1: Math.max(ax, bx) };
    const bent = b.row !== a.row;
    wires.push({ h, v: bent ? { x: bx, row0: Math.min(a.row, b.row), row1: Math.max(a.row, b.row) } : null, via: bent ? { x: bx, row: a.row } : null });
  }
  return wires;
}

// ---------------------------------------------------------------------------------------------------
// 2. Drag-the-macros floorplan: a core of gcells, three hard blocks, I/O pins on the left and right edges.
export const GRID = { cols: 16, rows: 12, cap: 48, base: 12, bundle: 16, gcellUm: 50 };

export const BLOCKS = [
  { id: 'act', label: 'Activation SRAM', short: 'Act. SRAM', w: 4, h: 3 },
  { id: 'wgt', label: 'Weight SRAM', short: 'Wt. SRAM', w: 4, h: 3 },
  { id: 'mac', label: 'MAC array', short: 'MAC array', w: 4, h: 4 },
];

// Edge pins: the gcells on the core edge that hold the block's input and output pins.
export const PINS = {
  in: { label: 'data in', cells: [[0, 4], [0, 5], [0, 6], [0, 7]] },
  out: { label: 'results out', cells: [[15, 4], [15, 5], [15, 6], [15, 7]] },
};

// Wide buses between the blocks (number of wires). Data comes in, is buffered, is multiplied with the
// weights, and the results leave.
export const NETS = [
  { from: 'in', to: 'act', width: 32 },
  { from: 'act', to: 'mac', width: 96 },
  { from: 'wgt', to: 'mac', width: 96 },
  { from: 'mac', to: 'out', width: 32 },
];

// A deliberately poor start (each block far from what it talks to), and a good plan (found by trying
// placements: each SRAM beside the MAC array, the activation SRAM beside the input pins).
export const START = { act: { x: 11, y: 4 }, wgt: { x: 6, y: 5 }, mac: { x: 1, y: 0 } };
export const GOOD = { act: { x: 1, y: 3 }, wgt: { x: 6, y: 7 }, mac: { x: 6, y: 2 } };

const key = (c, r) => r * GRID.cols + c;

/** Block rectangles {id, x, y, w, h} from a placement map {id: {x, y}}. */
export function blockRects(place) {
  return BLOCKS.map((b) => ({ ...b, x: place[b.id].x, y: place[b.id].y }));
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Is a placement legal? Blocks stay inside the core, off the edge columns (which hold the pins and an
 * escape lane), and do not overlap each other.
 */
export function legal(place) {
  const rects = blockRects(place);
  for (const r of rects) {
    if (r.x < 1 || r.y < 0 || r.x + r.w > GRID.cols - 1 || r.y + r.h > GRID.rows) return false;
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlaps(rects[i], rects[j])) return false;
  return true;
}

/** Move one block to gcell (x, y) if the result is legal; otherwise return the old placement. */
export function moveBlock(place, id, x, y) {
  const next = { ...place, [id]: { x, y } };
  return legal(next) ? next : place;
}

function blockedGrid(rects) {
  const blocked = new Uint8Array(GRID.cols * GRID.rows);
  for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) blocked[key(x, y)] = 1;
  return blocked;
}

/** The free gcells that touch a block's edge (where its pins can be reached), or an edge pin's cells. */
export function terminals(id, rects, blocked) {
  if (PINS[id]) return PINS[id].cells.filter(([c, r]) => !blocked[key(c, r)]).map(([c, r]) => key(c, r));
  const b = rects.find((r) => r.id === id);
  const out = new Set();
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = x + dx;
        const r = y + dy;
        if (c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows || blocked[key(c, r)]) continue;
        out.add(key(c, r));
      }
    }
  }
  return [...out].sort((a, b2) => a - b2);
}

// Cost of pushing one more bundle through a gcell: one step, plus a penalty for every wire over capacity.
function stepCost(use, b) {
  const over = Math.max(0, use + b - GRID.cap);
  return 1 + (8 * over) / b;
}

// Dijkstra from a set of source gcells to the nearest target gcell. Ties break on gcell index, so the
// result is deterministic. Returns the list of gcells on the path (source to target), or null.
function shortestPath(sources, targets, blocked, use, b) {
  const n = GRID.cols * GRID.rows;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const isTarget = new Uint8Array(n);
  for (const t of targets) isTarget[t] = 1;
  for (const s of sources) dist[s] = stepCost(use[s], b);
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u === -1 || dist[i] < dist[u] - 1e-9)) u = i;
    if (u === -1) return null;
    done[u] = 1;
    if (isTarget[u]) {
      const path = [];
      for (let v = u; v !== -1; v = prev[v]) path.push(v);
      return path.reverse();
    }
    const c = u % GRID.cols;
    const r = Math.floor(u / GRID.cols);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= GRID.cols || rr >= GRID.rows) continue;
      const v = key(cc, rr);
      if (blocked[v] || done[v]) continue;
      const d = dist[u] + stepCost(use[v], b);
      if (d < dist[v] - 1e-9) {
        dist[v] = d;
        prev[v] = u;
      }
    }
  }
}

/**
 * Route every bus in bundles of GRID.bundle wires, one bundle at a time, each avoiding gcells that are
 * already full (a much-simplified global router). Returns
 *   { use: Float64Array (wires per gcell), routes: [{net, width, cells}], unrouted, wireLengthMm, worst, overflow }
 * where `worst` is the highest use ÷ capacity and `overflow` counts gcells over capacity.
 */
export function routeFloorplan(place) {
  const rects = blockRects(place);
  const blocked = blockedGrid(rects);
  // Every free gcell starts with GRID.base wires of local standard-cell wiring.
  const use = new Float64Array(GRID.cols * GRID.rows).map((_, i) => (blocked[i] ? 0 : GRID.base));
  const routes = [];
  let unrouted = 0;
  let wires = 0; // sum over wires of gcells crossed
  for (let ni = 0; ni < NETS.length; ni++) {
    const net = NETS[ni];
    const src = terminals(net.from, rects, blocked);
    const dst = terminals(net.to, rects, blocked);
    for (let left = net.width; left > 0; left -= GRID.bundle) {
      const b = Math.min(GRID.bundle, left);
      const path = src.length && dst.length ? shortestPath(src, dst, blocked, use, b) : null;
      if (!path) {
        unrouted += b;
        continue;
      }
      for (const v of path) use[v] += b;
      wires += b * path.length;
      routes.push({ net: ni, width: b, cells: path });
    }
  }
  let worst = 0;
  let overflow = 0;
  for (let i = 0; i < use.length; i++) {
    worst = Math.max(worst, use[i] / GRID.cap);
    if (use[i] > GRID.cap) overflow++;
  }
  return { use, routes, unrouted, wireLengthMm: (wires * GRID.gcellUm) / 1000, worst, overflow };
}

// ---------------------------------------------------------------------------------------------------
// 3. Two met1 wires checked like a DRC and an LVS tool would. Lengths in µm, y upwards.
// SKY130 periphery rules m1.1 (width of metal1, 0.140 µm) and m1.2 (spacing of metal1 to metal1, 0.140 µm).
export const RULES = { m1Width: 0.14, m1Space: 0.14 };

// Wire A runs along the bottom with two contacts (pins A1 and A2); wire Y runs above it with Y1 and Y2.
export const LAYOUT = {
  xStart: 0.2,
  xEndMax: 2.8,
  aTop: 0.8, // top edge of wire A is fixed; dragging its bottom edge changes its width
  yWidth: 0.2,
  contact: 0.17, // the contact squares drawn under the pins
  pins: { A1: 0.45, A2: 2.45, Y1: 0.75, Y2: 2.15 }, // pin centres along x
};

export const START_LAYOUT = { aWidth: 0.2, gap: 0.3, aEnd: 2.8 };
export const SCHEMATIC = [['A1', 'A2'], ['Y1', 'Y2']];

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Extract the nets from the layout and run the two checks.
 * state: { aWidth, gap, aEnd } — wire A's width, the gap from A's top to Y's bottom, and where A ends.
 * Returns { drc: [{rule, text}], nets: [[pins]], lvs: [{kind, text}] }.
 */
export function checkLayout({ aWidth, gap, aEnd }, rules = RULES, L = LAYOUT) {
  const drc = [];
  const w = r3(aWidth);
  const g = r3(gap);
  if (w < rules.m1Width) drc.push({ rule: 'm1.1', text: `met1 width ${w.toFixed(2)} µm is under the ${rules.m1Width.toFixed(2)} µm minimum` });
  if (g > 0 && g < rules.m1Space) drc.push({ rule: 'm1.2', text: `met1 spacing ${g.toFixed(2)} µm is under the ${rules.m1Space.toFixed(2)} µm minimum` });

  // Connectivity: wire A reaches A2 only if it covers the whole contact; touching wires merge.
  const reachesA2 = aEnd >= L.pins.A2 + L.contact / 2;
  const shorted = g <= 0;
  const groups = [];
  const aPart = reachesA2 ? ['A1', 'A2'] : ['A1'];
  if (shorted) groups.push([...aPart, 'Y1', 'Y2']);
  else groups.push(aPart, ['Y1', 'Y2']);
  if (!reachesA2) groups.push(['A2']);

  const lvs = [];
  if (shorted) lvs.push({ kind: 'short', text: 'Short: nets A and Y touch, so the layout has one net where the schematic has two.' });
  if (!reachesA2) lvs.push({ kind: 'open', text: 'Open: wire A stops before pin A2, so net A is in two pieces in the layout.' });
  return { drc, nets: groups, lvs, matches: sameNets(groups, SCHEMATIC) };
}

/** True when two lists of nets group the same pins together (order does not matter). */
export function sameNets(a, b) {
  const norm = (nets) => nets.map((n) => [...n].sort().join(',')).sort().join(' | ');
  return norm(a) === norm(b);
}
