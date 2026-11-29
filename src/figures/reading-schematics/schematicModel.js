// Models for the reading-schematics figures. Components draw; these functions decide what is connected.
//
// 1. schematic-connectivity: a small circuit whose parts can be dragged anywhere. Wires are routed from
//    pin to pin, and the nets are worked out from the geometry (which wire ends land on which pins), so
//    the test can show that moving parts never changes the netlist.
// 2. net-labels-connect: two chips on two sheets joined only by names. Nets come from the label rules
//    in the KiCad Schematic Editor manual: the same name on global labels (and power symbols) is one net
//    everywhere; a local label connects only within its own sheet.

// ---------------------------------------------------------------------------------------------------
// 1. Position is not connection

/** Parts with their pins relative to the part's origin. `box` covers the symbol and its name and value. `dir` is the way the pin points (+1 down, -1 up). */
export const PARTS = {
  P5V: { kind: 'rail', name: '+5V', pins: { 1: { dx: 0, dy: 0, dir: 1 } }, box: [-14, -34, 14, 0] },
  GND: { kind: 'ground', name: 'GND', pins: { 1: { dx: 0, dy: 0, dir: -1 } }, box: [-14, 0, 14, 24] },
  R1: { kind: 'resistor', name: 'R1', value: '330 Ω', pins: { 1: { dx: 0, dy: -30, dir: -1 }, 2: { dx: 0, dy: 30, dir: 1 } }, box: [-10, -30, 72, 30] },
  D1: { kind: 'led', name: 'D1', value: 'LED', pins: { A: { dx: 0, dy: -30, dir: -1 }, K: { dx: 0, dy: 30, dir: 1 } }, box: [-14, -30, 72, 30] },
  C1: { kind: 'cap', name: 'C1', value: '100 nF', pins: { 1: { dx: 0, dy: -30, dir: -1 }, 2: { dx: 0, dy: 30, dir: 1 } }, box: [-14, -30, 72, 30] },
};

/** The wires, as drawn: each joins two pins. */
export const WIRES = [
  ['R1.1', 'P5V.1'],
  ['C1.1', 'P5V.1'],
  ['R1.2', 'D1.A'],
  ['D1.K', 'GND.1'],
  ['C1.2', 'GND.1'],
];

export const SHEET = { w: 440, h: 320, margin: 30 };

/** Conventional layout: supply at the top, ground at the bottom, current flowing downwards. */
export const TIDY = { P5V: { x: 210, y: 50 }, GND: { x: 210, y: 280 }, R1: { x: 300, y: 120 }, D1: { x: 300, y: 210 }, C1: { x: 120, y: 165 } };
/** The same circuit drawn badly: ground at the top, supply at the bottom, parts scattered. */
export const MESSY = { P5V: { x: 150, y: 220 }, GND: { x: 90, y: 40 }, R1: { x: 320, y: 70 }, D1: { x: 310, y: 250 }, C1: { x: 260, y: 160 } };

const STUB = 12;

export function pinPoint(layout, ref) {
  const [part, pin] = ref.split('.');
  const p = PARTS[part].pins[pin];
  const at = layout[part];
  return { x: at.x + p.dx, y: at.y + p.dy, dir: p.dir };
}

function boxesOf(layout) {
  return Object.entries(PARTS).map(([id, part]) => {
    const at = layout[id];
    const [x0, y0, x1, y1] = part.box;
    return [at.x + x0, at.y + y0, at.x + x1, at.y + y1];
  });
}

/** Does an axis-aligned segment pass through the inside of a box? */
function hitsBox(a, b, [x0, y0, x1, y1]) {
  if (a.x === b.x) {
    const lo = Math.max(Math.min(a.y, b.y), y0);
    const hi = Math.min(Math.max(a.y, b.y), y1);
    return a.x > x0 && a.x < x1 && hi - lo > 0;
  }
  const lo = Math.max(Math.min(a.x, b.x), x0);
  const hi = Math.min(Math.max(a.x, b.x), x1);
  return a.y > y0 && a.y < y1 && hi - lo > 0;
}

function overlaps(a, b, c, d) {
  // collinear horizontal or vertical segments that share a stretch of positive length
  if (a.x === b.x && c.x === d.x && a.x === c.x) {
    return Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) - Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) > 0;
  }
  if (a.y === b.y && c.y === d.y && a.y === c.y) {
    return Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) - Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) > 0;
  }
  return false;
}

function onSeg(pt, a, b) {
  if (a.x === b.x) return pt.x === a.x && pt.y >= Math.min(a.y, b.y) && pt.y <= Math.max(a.y, b.y);
  return pt.y === a.y && pt.x >= Math.min(a.x, b.x) && pt.x <= Math.max(a.x, b.x);
}

/** Is a point within a few units of a segment (close enough to look connected)? */
function near(pt, a, b, tol = 12) {
  const dx = Math.max(Math.min(a.x, b.x) - pt.x, 0, pt.x - Math.max(a.x, b.x));
  const dy = Math.max(Math.min(a.y, b.y) - pt.y, 0, pt.y - Math.max(a.y, b.y));
  return Math.hypot(dx, dy) < tol;
}

/** Drop repeated points and middle points on a straight line (including a wire doubling back on itself). */
function simplify(raw) {
  const pts = [];
  for (const pt of raw) {
    const last = pts[pts.length - 1];
    if (last && last.x === pt.x && last.y === pt.y) continue;
    const prev = pts[pts.length - 2];
    if (prev && ((prev.x === last.x && last.x === pt.x) || (prev.y === last.y && last.y === pt.y))) pts.pop();
    pts.push(pt);
  }
  return pts;
}

/** Which wires belong together, from the pins they name (used only to keep different nets apart). */
function logicalNetOfWire() {
  const parent = {};
  const find = (r) => (parent[r] === undefined || parent[r] === r ? (parent[r] = r) : (parent[r] = find(parent[r])));
  for (const [a, b] of WIRES) parent[find(a)] = find(b);
  return WIRES.map(([a]) => find(a));
}

/**
 * Route every wire as a polyline of horizontal and vertical segments: out of the first pin along its
 * direction, across to the second pin's stub, then into the second pin. Of a few L and Z shapes, each
 * wire takes the one that runs through the fewest part bodies, never lies along a wire of another net
 * (which would look like a connection), and has the fewest bends.
 */
export function routeAll(layout) {
  const boxes = boxesOf(layout);
  const net = logicalNetOfWire();
  const done = [];
  return WIRES.map(([a, b], w) => {
    const p = pinPoint(layout, a);
    const q = pinPoint(layout, b);
    const s = { x: p.x, y: p.y + p.dir * STUB };
    const t = { x: q.x, y: q.y + q.dir * STUB };
    const options = [[{ x: s.x, y: t.y }], [{ x: t.x, y: s.y }]];
    const midX = Math.round((s.x + t.x) / 20) * 10;
    const midY = Math.round((s.y + t.y) / 20) * 10;
    for (const dx of [0, 20, -20, 40, -40]) options.push([{ x: midX + dx, y: s.y }, { x: midX + dx, y: t.y }]);
    for (const dy of [0, 20, -20, 40, -40]) options.push([{ x: s.x, y: midY + dy }, { x: t.x, y: midY + dy }]);
    let best = null;
    for (const corners of options) {
      const raw = [p, s, ...corners, t, q].map(({ x, y }) => ({ x, y }));
      const pts = simplify(raw);
      let score = pts.length;
      // a wire must leave and enter each pin along the pin's own direction, never sideways or backwards
      const leaves = (pin, next) => next.x === pin.x && Math.sign(next.y - pin.y) === pin.dir;
      if (!leaves(p, pts[1]) || !leaves(q, pts[pts.length - 2])) score += 1000;
      for (let k = 1; k < pts.length; k++) {
        for (const box of boxes) if (hitsBox(pts[k - 1], pts[k], box)) score += 100;
        for (const other of done) {
          if (other.net === net[w]) continue;
          for (let j = 1; j < other.pts.length; j++) {
            const [c, d] = [other.pts[j - 1], other.pts[j]];
            // lying along, or touching, a wire of another net would read as a connection
            if (overlaps(pts[k - 1], pts[k], c, d)) score += 1000;
            if (onSeg(pts[k], c, d) || onSeg(c, pts[k - 1], pts[k])) score += 1000;
            else if (near(pts[k], c, d) || near(c, pts[k - 1], pts[k])) score += 300;
          }
        }
      }
      if (!best || score < best.score) best = { score, pts };
    }
    done.push({ net: net[w], pts: best.pts });
    return best.pts;
  });
}

/**
 * Nets from geometry: a wire joins whatever pins sit exactly at its two ends. Crossing another wire
 * mid-span joins nothing (no junction dots are drawn on crossings). Returns sorted nets of pin refs.
 */
export function netsFromLayout(layout) {
  const refs = Object.entries(PARTS).flatMap(([id, part]) => Object.keys(part.pins).map((pin) => `${id}.${pin}`));
  const at = Object.fromEntries(refs.map((r) => [r, pinPoint(layout, r)]));
  const parent = Object.fromEntries(refs.map((r) => [r, r]));
  const find = (r) => (parent[r] === r ? r : (parent[r] = find(parent[r])));
  for (const pts of routeAll(layout)) {
    const ends = [pts[0], pts[pts.length - 1]].map((e) => refs.filter((r) => at[r].x === e.x && at[r].y === e.y));
    for (const x of ends[0]) for (const y of ends[1]) parent[find(x)] = find(y);
  }
  const groups = new Map();
  for (const r of refs) {
    const k = find(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups.values()].map((g) => g.sort()).sort((a, b) => a[0].localeCompare(b[0]));
}

/** The netlist as text lines, named after a rail or ground symbol on the net. Symbol pins are hidden. */
export function netlistLines(nets) {
  return nets.map((net) => {
    const sym = net.find((r) => r.startsWith('P5V') || r.startsWith('GND'));
    const name = sym ? PARTS[sym.split('.')[0]].name : 'unnamed';
    return { name, pins: net.filter((r) => r !== sym) };
  }).sort((a, b) => order(a.name) - order(b.name));
}
const order = (n) => ({ '+5V': 0, unnamed: 1, GND: 2 })[n] ?? 3;

function segments(layout) {
  const out = [];
  routeAll(layout).forEach((pts, i) => {
    for (let k = 1; k < pts.length; k++) out.push({ wire: i, a: pts[k - 1], b: pts[k] });
  });
  return out;
}

/** Points where wires of different nets cross mid-span: drawn without a dot, so not connected. */
export function crossings(layout) {
  const nets = netsFromLayout(layout);
  const netOfWire = WIRES.map(([a]) => nets.findIndex((n) => n.includes(a)));
  const segs = segments(layout);
  const found = [];
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i];
      const t = segs[j];
      if (netOfWire[s.wire] === netOfWire[t.wire]) continue;
      const sv = s.a.x === s.b.x;
      const tv = t.a.x === t.b.x;
      if (sv === tv) continue;
      const v = sv ? s : t;
      const h = sv ? t : s;
      const x = v.a.x;
      const y = h.a.y;
      const strictly = (lo, hi, val) => val > Math.min(lo, hi) && val < Math.max(lo, hi);
      if (strictly(h.a.x, h.b.x, x) && strictly(v.a.y, v.b.y, y)) found.push({ x, y });
    }
  }
  return found;
}

/** Junction dots: points where wires of one net branch three or more ways (a T or a cross). */
export function junctions(layout) {
  const routes = routeAll(layout);
  const net = logicalNetOfWire();
  const found = [];
  const seen = new Set();
  routes.forEach((pts, w) => {
    for (const pt of pts) {
      const key = `${pt.x},${pt.y}`;
      if (seen.has(key)) continue;
      const dirs = new Set();
      routes.forEach((other, v) => {
        if (net[v] !== net[w]) return;
        for (let k = 1; k < other.length; k++) {
          const [a, b] = [other[k - 1], other[k]];
          if (!onSeg(pt, a, b)) continue;
          for (const end of [a, b]) {
            if (end.x > pt.x) dirs.add('r');
            if (end.x < pt.x) dirs.add('l');
            if (end.y > pt.y) dirs.add('d');
            if (end.y < pt.y) dirs.add('u');
          }
        }
      });
      if (dirs.size >= 3) {
        seen.add(key);
        found.push({ x: pt.x, y: pt.y, wire: w });
      }
    }
  });
  return found;
}

/** Keep a part on the sheet and on a 10-unit grid. */
export function clampToSheet(id, x, y) {
  const [x0, y0, x1, y1] = PARTS[id].box;
  const snap = (v) => Math.round(v / 10) * 10;
  const m = SHEET.margin;
  return {
    x: Math.min(SHEET.w - m / 2 - x1, Math.max(m / 2 - x0, snap(x))),
    y: Math.min(SHEET.h - m / 2 - y1 - STUB, Math.max(m / 2 - y0 + STUB, snap(y))),
  };
}

// ---------------------------------------------------------------------------------------------------
// 2. Names connect, too

/** Each signal label can be cycled through these three versions by clicking it. */
export const LABEL_STATES = [
  { id: 'global', suffix: '', scope: 'global', note: 'global label: the same name connects on every sheet' },
  { id: 'local', suffix: '', scope: 'local', note: 'local label: connects only on its own sheet' },
  { id: 'typo', suffix: '1', scope: 'global', note: 'global label with a typo: a different name is a different net' },
];

/** The pins of the two chips. `kind: 'power'` pins end on a power symbol, which acts as a global label. */
export const NAMED_PINS = [
  { ref: 'U1.VCC', sheet: 1, kind: 'power', name: '+3V3' },
  { ref: 'U1.SDA', sheet: 1, kind: 'signal', name: 'SDA' },
  { ref: 'U1.SCL', sheet: 1, kind: 'signal', name: 'SCL' },
  { ref: 'U1.GND', sheet: 1, kind: 'power', name: 'GND' },
  { ref: 'U2.VCC', sheet: 2, kind: 'power', name: '+3V3' },
  { ref: 'U2.SDA', sheet: 2, kind: 'signal', name: 'SDA' },
  { ref: 'U2.SCL', sheet: 2, kind: 'signal', name: 'SCL' },
  { ref: 'U2.GND', sheet: 2, kind: 'power', name: 'GND' },
];

/** The label a pin ends on, given the chosen state of each signal label (index into LABEL_STATES). */
export function labelOf(pin, states = {}) {
  if (pin.kind === 'power') return { text: pin.name, scope: 'global', power: true };
  const st = LABEL_STATES[states[pin.ref] ?? 0];
  return { text: pin.name + st.suffix, scope: st.scope, power: false };
}

/** The key that decides which labels join: global by name; local by name and sheet. */
function netKey(pin, states) {
  const l = labelOf(pin, states);
  return l.scope === 'global' ? `g:${l.text}` : `l${pin.sheet}:${l.text}`;
}

/** Nets formed by names alone. Each net: { name, scope, sheet, pins: [refs], ok }. A net is ok when it reaches both chips. */
export function namedNets(states = {}) {
  const map = new Map();
  for (const pin of NAMED_PINS) {
    const key = netKey(pin, states);
    if (!map.has(key)) {
      const l = labelOf(pin, states);
      map.set(key, { key, name: l.text, scope: l.scope, sheet: pin.sheet, pins: [] });
    }
    map.get(key).pins.push(pin.ref);
  }
  return [...map.values()].map((n) => ({ ...n, ok: n.pins.length >= 2 }));
}

export function netKeyOf(ref, states = {}) {
  return netKey(
    NAMED_PINS.find((p) => p.ref === ref),
    states,
  );
}

/**
 * Can a part move here? Parts may not overlap each other (with room for the pin stubs): two pins drawn
 * on top of each other would connect, which is a real edit, not just a move.
 */
export function canPlace(layout, id, pos) {
  const grow = STUB / 2 + 2; // on each part, so neighbours keep at least 16 units apart
  const box = (pid, at) => {
    const [x0, y0, x1, y1] = PARTS[pid].box;
    return [at.x + x0 - grow, at.y + y0 - grow, at.x + x1 + grow, at.y + y1 + grow];
  };
  const [a0, b0, a1, b1] = box(id, pos);
  return Object.keys(PARTS).every((other) => {
    if (other === id) return true;
    const [c0, d0, c1, d1] = box(other, layout[other]);
    return a1 <= c0 || c1 <= a0 || b1 <= d0 || d1 <= b0;
  });
}
