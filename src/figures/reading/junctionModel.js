// Connectivity rules for wires on a schematic, as the KiCad manual states them:
//  - only wire ENDS create connections: a wire whose end lies on another wire (end to end, or ending on
//    the middle of it) connects to it, and the tool draws a junction dot there;
//  - a wire crossing the middle of another does not connect, unless a junction dot is placed on the
//    crossing.
// Wires are { id, x1, y1, x2, y2 } (horizontal or vertical); dots are [x, y].

const EPS = 1e-6;

function onSegment(px, py, w) {
  const minX = Math.min(w.x1, w.x2) - EPS;
  const maxX = Math.max(w.x1, w.x2) + EPS;
  const minY = Math.min(w.y1, w.y2) - EPS;
  const maxY = Math.max(w.y1, w.y2) + EPS;
  if (px < minX || px > maxX || py < minY || py > maxY) return false;
  const cross = (w.x2 - w.x1) * (py - w.y1) - (w.y2 - w.y1) * (px - w.x1);
  return Math.abs(cross) < EPS;
}

const ends = (w) => [
  [w.x1, w.y1],
  [w.x2, w.y2],
];

/** Why two wires are (or are not) connected: 'end' | 'dot' | null. */
export function joinReason(a, b, dots = []) {
  for (const [x, y] of ends(a)) if (onSegment(x, y, b)) return 'end';
  for (const [x, y] of ends(b)) if (onSegment(x, y, a)) return 'end';
  for (const [x, y] of dots) if (onSegment(x, y, a) && onSegment(x, y, b)) return 'dot';
  return null;
}

/** Group wires into nets. Returns [{ name: 'NET1', wires: [ids] }, ...] in order of first wire. */
export function netsOf(wires, dots = []) {
  const parent = wires.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < wires.length; i++) {
    for (let j = i + 1; j < wires.length; j++) {
      if (joinReason(wires[i], wires[j], dots)) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  wires.forEach((w, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(w.id);
  });
  return [...groups.values()].map((ids, k) => ({ name: `NET${k + 1}`, wires: ids }));
}

/** Does the junction dot at a crossing change anything? True when the wires only cross mid-span. */
export function dotMatters(a, b) {
  return joinReason(a, b, []) === null;
}

// The three drawings from the chapter's figure spec, in a 200 x 200 box each.
export const CASES = [
  {
    id: 'cross-dot',
    wires: [
      { id: 'h', x1: 20, y1: 100, x2: 180, y2: 100, ends: ['A', 'B'] },
      { id: 'v', x1: 100, y1: 20, x2: 100, y2: 180, ends: ['C', 'D'] },
    ],
    dot: true,
    at: [100, 100],
  },
  {
    id: 'cross',
    wires: [
      { id: 'h', x1: 20, y1: 100, x2: 180, y2: 100, ends: ['A', 'B'] },
      { id: 'v', x1: 100, y1: 20, x2: 100, y2: 180, ends: ['C', 'D'] },
    ],
    dot: false,
    at: [100, 100],
  },
  {
    id: 'tee',
    wires: [
      { id: 'h', x1: 20, y1: 100, x2: 180, y2: 100, ends: ['A', 'B'] },
      { id: 'v', x1: 100, y1: 20, x2: 100, y2: 100, ends: ['C', null] },
    ],
    dot: true,
    at: [100, 100],
  },
];
