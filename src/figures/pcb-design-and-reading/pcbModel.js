// Data and maths for the PCB chapter's figures. Lengths are in millimetres unless a name says mil.
//
// - IPC-2221 trace and via current, as TI's application note SNVA766 states it.
// - Copper resistance from its resistivity.
// - Clearance geometry (gaps between pads, traces and vias) for the design-rule check.
// - One small example board ("blink v1": a connector, an 8-pin chip, a decoupling capacitor, a resistor
//   and an LED) shared by the layer viewer and the design-flow figure, so both show the same board.
// - The detour a return current makes around a slot in a ground plane.

export const MM_PER_MIL = 0.0254;
export const OZ1_MIL = 1.4; // 1 oz copper, about 35 µm (1.4 mil)
export const OZ1_MM = 0.035;
export const K_EXTERNAL = 0.048;
export const K_INTERNAL = 0.024;
export const RHO_CU = 1.68e-8; // Ω·m at 20 °C
export const CLEARANCE = 0.1; // mm: one fabricator's minimum spacing for 2-layer, 1 oz boards (JLCPCB, read 2026-11-27)

// ---------------------------------------------------------------- IPC-2221 (as given in TI SNVA766)

/** Current in A for a cross-section of `areaMil2` square mils at a rise of `dT` °C. */
export const ipcCurrentArea = (areaMil2, dT = 10, k = K_EXTERNAL) => k * dT ** 0.44 * areaMil2 ** 0.725;

/** Current in A that a trace `widthMil` wide can carry. */
export const ipcCurrent = (widthMil, { dT = 10, k = K_EXTERNAL, thickMil = OZ1_MIL } = {}) =>
  ipcCurrentArea(widthMil * thickMil, dT, k);

/** Width in mil needed for `amps`. */
export const ipcWidth = (amps, { dT = 10, k = K_EXTERNAL, thickMil = OZ1_MIL } = {}) =>
  (amps / (k * dT ** 0.44)) ** (1 / 0.725) / thickMil;

/** Current in A for a plated via: barrel cross-section π × (drill + plating) × plating, in mil. */
export const viaCurrent = (drillMil, { platingMil = 1, dT = 10, k = K_EXTERNAL } = {}) =>
  ipcCurrentArea(Math.PI * (drillMil + platingMil) * platingMil, dT, k);

/** Resistance in Ω of a copper trace (lengths in mm). */
export const traceResistance = (lengthMm, widthMm, thickMm = OZ1_MM) => (RHO_CU * lengthMm * 1e-3) / (widthMm * 1e-3 * thickMm * 1e-3);

/** Sheet resistance of 1 oz copper, Ω per square. */
export const sheetResistance = (thickMm = OZ1_MM) => RHO_CU / (thickMm * 1e-3);

// ---------------------------------------------------------------- geometry

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);

/** Closest point to p on segment ab. */
export function closestOnSeg(p, a, b) {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return { x: a.x + ab.x * t, y: a.y + ab.y * t };
}

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function segsCross(a, b, c, d) {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Shortest distance between segments ab and cd, with the two closest points. */
export function segSeg(a, b, c, d) {
  if (segsCross(a, b, c, d)) {
    const p = closestOnSeg(a, c, d);
    return { d: 0, p, q: p };
  }
  const cands = [
    { p: a, q: closestOnSeg(a, c, d) },
    { p: b, q: closestOnSeg(b, c, d) },
    { p: closestOnSeg(c, a, b), q: c },
    { p: closestOnSeg(d, a, b), q: d },
  ].map((o) => ({ ...o, d: len(sub(o.p, o.q)) }));
  return cands.reduce((m, o) => (o.d < m.d ? o : m));
}

// Shapes: { kind: 'circle', x, y, r } | { kind: 'rect', x, y, w, h } (centre, axis-aligned)
//       | { kind: 'seg', a, b, w } (a trace segment of width w with round ends)

function rectEdges(r) {
  const x0 = r.x - r.w / 2;
  const x1 = r.x + r.w / 2;
  const y0 = r.y - r.h / 2;
  const y1 = r.y + r.h / 2;
  const c = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  return c.map((p, i) => [p, c[(i + 1) % 4]]);
}
const inRect = (p, r) => Math.abs(p.x - r.x) <= r.w / 2 && Math.abs(p.y - r.y) <= r.h / 2;

/** Edge-to-edge gap in mm between two copper shapes (negative or zero: they touch or overlap). */
export function gap(s, t) {
  if (s.kind === 'rect' && t.kind !== 'rect') return gap(t, s);
  if (s.kind === 'circle' && t.kind === 'seg') return gap(t, s);
  if (s.kind === 'circle' && t.kind === 'circle') return Math.hypot(s.x - t.x, s.y - t.y) - s.r - t.r;
  if (s.kind === 'seg' && t.kind === 'circle') return len(sub(t, closestOnSeg(t, s.a, s.b))) - t.r - s.w / 2;
  if (s.kind === 'seg' && t.kind === 'seg') return segSeg(s.a, s.b, t.a, t.b).d - s.w / 2 - t.w / 2;
  if (s.kind === 'circle' && t.kind === 'rect') {
    const dx = Math.max(0, Math.abs(s.x - t.x) - t.w / 2);
    const dy = Math.max(0, Math.abs(s.y - t.y) - t.h / 2);
    return Math.hypot(dx, dy) - s.r;
  }
  if (s.kind === 'seg' && t.kind === 'rect') {
    if (inRect(s.a, t) || inRect(s.b, t)) return -s.w / 2;
    const d = Math.min(...rectEdges(t).map(([c, e]) => segSeg(s.a, s.b, c, e).d));
    return d - s.w / 2;
  }
  // rect and rect
  const dx = Math.max(0, Math.abs(s.x - t.x) - (s.w + t.w) / 2);
  const dy = Math.max(0, Math.abs(s.y - t.y) - (s.h + t.h) / 2);
  return Math.hypot(dx, dy);
}

// ---------------------------------------------------------------- the DRC figure's little scene

export const DRC_SCENE = {
  view: { w: 8, h: 5.2 },
  trace: 0.25, // mm (about 10 mil)
  padA: { kind: 'rect', x: 1, y: 2.6, w: 1.0, h: 1.3 },
  padB: { kind: 'rect', x: 7, y: 2.6, w: 1.0, h: 1.3 },
  via: { kind: 'circle', x: 4, y: 2.6, r: 0.4, drill: 0.3 },
  gndTop: { kind: 'seg', a: { x: 0, y: 1.0 }, b: { x: 8, y: 1.0 }, w: 0.25 },
  gndBottom: { kind: 'seg', a: { x: 0, y: 4.2 }, b: { x: 8, y: 4.2 }, w: 0.25 },
};

/** The routed signal: pad A, 45° up or down to height y, across, 45° back to pad B. */
export function drcRoute(y, s = DRC_SCENE) {
  const d = Math.abs(y - s.padA.y);
  const a = { x: s.padA.x, y: s.padA.y };
  const b = { x: s.padB.x, y: s.padB.y };
  const p1 = { x: a.x + d, y };
  const p2 = { x: b.x - d, y };
  return [a, p1, p2, b];
}

/** Runs the design-rule check on the routed signal. */
export function drcCheck(y, s = DRC_SCENE, clearance = CLEARANCE) {
  const pts = drcRoute(y, s);
  const segs = pts.slice(1).map((b, i) => ({ kind: 'seg', a: pts[i], b, w: s.trace }));
  const obstacles = [
    { id: 'via', name: 'the ground via', shape: s.via },
    { id: 'gndTop', name: 'the upper ground trace', shape: s.gndTop },
    { id: 'gndBottom', name: 'the lower ground trace', shape: s.gndBottom },
  ];
  const results = obstacles.map((o) => {
    let best = { g: Infinity };
    for (const seg of segs) {
      const g = gap(seg, o.shape);
      if (g < best.g) {
        let p;
        let q;
        if (o.shape.kind === 'circle') {
          p = closestOnSeg(o.shape, seg.a, seg.b);
          q = o.shape;
        } else {
          ({ p, q } = segSeg(seg.a, seg.b, o.shape.a, o.shape.b));
        }
        best = { g, at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
      }
    }
    const status = best.g <= 0 ? 'short' : best.g < clearance - 1e-9 ? 'too-close' : 'ok';
    return { ...o, gap: best.g, at: best.at, status };
  });
  return { pts, results, pass: results.every((r) => r.status === 'ok') };
}

// ---------------------------------------------------------------- the example board

// Layer colours follow the habit of layout tools: one colour per copper layer.
export const LAYER_STYLE = {
  bottom: { name: 'Bottom copper', colour: '#3f6fb5' },
  top: { name: 'Top copper', colour: '#c8553d' },
  mask: { name: 'Solder mask', colour: '#1d5c3a' },
  silk: { name: 'Silkscreen', colour: '#f7f3e8' },
  drill: { name: 'Drill holes', colour: '#2b2118' },
  outline: { name: 'Board outline', colour: '#b38600' },
};

export const BOARD = { w: 32, h: 20, title: 'blink v1' };
export const VIA = { r: 0.4, drill: 0.3 }; // 0.8 mm pad on a 0.3 mm drill: 0.25 mm annular ring
export const MOUNT = { drill: 3.2, keepout: 0.6 };
export const MOUNTING_HOLES = [
  { x: 2.5, y: 2.5 },
  { x: 29.5, y: 2.5 },
  { x: 2.5, y: 17.5 },
  { x: 29.5, y: 17.5 },
];

const P0805 = (n1, n2) => [
  { num: 1, dx: -0.95, dy: 0, w: 1.0, h: 1.3, net: n1 },
  { num: 2, dx: 0.95, dy: 0, w: 1.0, h: 1.3, net: n2 },
];
const SOIC_NETS = { 4: 'GND', 6: 'LED', 8: '+5V' };
const soicPads = () =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((num) => ({
    num,
    dx: num <= 4 ? -2.7 : 2.7,
    dy: num <= 4 ? -1.905 + (num - 1) * 1.27 : 1.905 - (num - 5) * 1.27,
    w: 1.55,
    h: 0.6,
    net: SOIC_NETS[num] ?? null,
  }));

// Each part: where it sits on the finished board, where it lands when the netlist is first imported
// (a heap, before placement), its pads relative to its centre, and its silkscreen.
export const PARTS = [
  {
    ref: 'J1',
    name: 'power connector, 2 pins',
    at: { x: 3.5, y: 10 },
    heap: { x: 24.5, y: 15.5 },
    pads: [
      { num: 1, dx: 0, dy: -1.27, w: 1.7, h: 1.7, shape: 'square', drill: 1.0, net: '+5V' },
      { num: 2, dx: 0, dy: 1.27, w: 1.7, h: 1.7, shape: 'round', drill: 1.0, net: 'GND' },
    ],
    body: { w: 2.54, h: 5.08 },
    label: { dx: 0, dy: 3.9 },
  },
  {
    ref: 'U1',
    name: '8-pin chip (SOIC-8)',
    at: { x: 16, y: 10 },
    heap: { x: 7, y: 12.5 },
    pads: soicPads(),
    body: { w: 3.9, h: 4.9 },
    pin1: { dx: -3.25, dy: -2.85 },
    label: { dx: 0, dy: 3.6 },
  },
  {
    ref: 'C1',
    name: '100 nF decoupling capacitor',
    at: { x: 19.65, y: 5.6 },
    heap: { x: 13.5, y: 16.5 },
    pads: P0805('+5V', 'GND'),
    body: { w: 3.2, h: 1.9 },
    label: { dx: 0, dy: -1.75 },
  },
  {
    ref: 'R1',
    name: 'LED current-limiting resistor',
    at: { x: 23.4, y: 10.635 },
    heap: { x: 26.5, y: 5 },
    pads: P0805('LED', 'N2'),
    body: { w: 3.2, h: 1.9 },
    label: { dx: 0, dy: -1.75 },
  },
  {
    ref: 'D1',
    name: 'LED',
    at: { x: 27.3, y: 10.635 },
    heap: { x: 18, y: 3.5 },
    pads: P0805('N2', 'GND'),
    body: { w: 3.2, h: 1.9 },
    cathodeBar: true,
    label: { dx: 0, dy: -1.75 },
  },
];

export const NETS = ['+5V', 'GND', 'LED', 'N2'];
export const NET_NAMES = { '+5V': '+5V supply', GND: 'ground', LED: 'LED drive (U1 pin 6 to R1)', N2: 'R1 to the LED' };

/** Where a part sits: `where` is 'at', 'heap', or a map from reference to { x, y }. */
export const partPos = (p, where = 'at') => (typeof where === 'string' ? p[where] : where[p.ref] ?? p.at);

/** Absolute pads of every part (see partPos for `where`). */
export function boardPads(where = 'at') {
  return PARTS.flatMap((p) =>
    p.pads.map((pad) => ({
      ...pad,
      ref: p.ref,
      id: `${p.ref}.${pad.num}`,
      x: partPos(p, where).x + pad.dx,
      y: partPos(p, where).y + pad.dy,
      through: !!pad.drill,
    })),
  );
}

const padAt = (id) => boardPads().find((p) => p.id === id);
const at = (id) => {
  const p = padAt(id);
  return { x: p.x, y: p.y };
};

/** GND vias down to the bottom-layer ground pour. `variant` 'first' is the first try that DRC rejects. */
export function boardVias(variant = 'fixed') {
  return [
    { id: 'V1', x: 21.9, y: 5.6, net: 'GND' },
    { id: 'V2', x: 11.6, y: 11.905, net: 'GND' },
    variant === 'first' ? { id: 'V3', x: 27.2, y: 11.6, net: 'GND' } : { id: 'V3', x: 28.25, y: 12.6, net: 'GND' },
  ];
}

/** Top-layer traces. */
export function boardTraces(variant = 'fixed') {
  const v3 = boardVias(variant).find((v) => v.id === 'V3');
  return [
    { net: '+5V', w: 0.5, pts: [at('J1.1'), { x: 6.63, y: 5.6 }, at('C1.1'), at('U1.8')] },
    { net: 'GND', w: 0.4, pts: [at('C1.2'), { x: 21.9, y: 5.6 }] },
    { net: 'GND', w: 0.4, pts: [at('U1.4'), { x: 11.6, y: 11.905 }] },
    { net: 'GND', w: 0.4, pts: [at('D1.2'), { x: v3.x, y: v3.y }] },
    { net: 'LED', w: 0.25, pts: [at('U1.6'), at('R1.1')] },
    { net: 'N2', w: 0.25, pts: [at('R1.2'), at('D1.1')] },
  ];
}

/** Every piece of top-layer copper as a shape with its net. */
export function topCopper(variant = 'fixed') {
  const shapes = [];
  for (const p of boardPads()) {
    shapes.push({ net: p.net, id: p.id, shape: p.shape === 'round' ? { kind: 'circle', x: p.x, y: p.y, r: p.w / 2 } : { kind: 'rect', x: p.x, y: p.y, w: p.w, h: p.h } });
  }
  for (const v of boardVias(variant)) shapes.push({ net: v.net, id: v.id, shape: { kind: 'circle', x: v.x, y: v.y, r: VIA.r } });
  boardTraces(variant).forEach((t, ti) => {
    t.pts.slice(1).forEach((b, i) => shapes.push({ net: t.net, id: `T${ti}.${i}`, shape: { kind: 'seg', a: t.pts[i], b, w: t.w } }));
  });
  return shapes;
}

/** Clearance errors between copper of different nets (unconnected pads count as their own net). */
export function drcBoard(variant = 'fixed', clearance = CLEARANCE) {
  const cu = topCopper(variant);
  const errors = [];
  for (let i = 0; i < cu.length; i++) {
    for (let j = i + 1; j < cu.length; j++) {
      const a = cu[i];
      const b = cu[j];
      if (a.net && a.net === b.net) continue;
      const g = gap(a.shape, b.shape);
      if (g < clearance - 1e-9) errors.push({ a: a.id, b: b.id, gap: g });
    }
  }
  return errors;
}

/** Minimum spanning tree over the pads of each net: the ratsnest lines before routing. */
export function ratsnest(where = 'at') {
  const pads = boardPads(where).filter((p) => p.net);
  const lines = [];
  for (const net of NETS) {
    const ps = pads.filter((p) => p.net === net);
    const inTree = [ps[0]];
    const rest = ps.slice(1);
    while (rest.length) {
      let best = null;
      for (const a of inTree) {
        for (const [k, b] of rest.entries()) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (!best || d < best.d) best = { a, b, k, d };
        }
      }
      lines.push({ net, a: best.a, b: best.b, d: best.d });
      inTree.push(best.b);
      rest.splice(best.k, 1);
    }
  }
  return lines;
}

export const ratsnestLength = (where) => ratsnest(where).reduce((s, l) => s + l.d, 0);

// ---------------------------------------------------------------- the design flow, step by step

export const FLOW = [
  { id: 'schematic', short: 'Schematic', text: 'The schematic says what connects to what: five parts and four nets (+5V, GND, and two for the LED). It says nothing about where anything goes.' },
  { id: 'footprints', short: 'Footprints', text: 'Each symbol gets a footprint, the copper pads of the real part. Importing them gives a heap of parts tied by thin ratsnest lines: connections still to be made.' },
  { id: 'placement', short: 'Placement', text: 'Place the connector at the edge, the chip in the middle, and the decoupling capacitor right beside the chip’s supply pin. Good placement shortens every ratsnest line.' },
  { id: 'routing', short: 'Routing', text: 'Draw real copper traces. The +5V trace is wider because it carries the most current. Ground goes down through vias to a solid copper pour on the bottom layer.' },
  { id: 'drc', short: 'Design-rule check', text: 'The design-rule check measures every gap against the fabricator’s limits. It flags one: the LED’s ground via sits too close to the LED’s other pad. Back to routing.' },
  { id: 'drc-ok', short: 'Fixed', text: 'Move the via, run the check again: no errors. The check only knows the rules and the netlist. It cannot tell you the circuit is right.' },
  { id: 'gerber', short: 'Gerber files', text: 'Export one Gerber file per layer, plus a drill file. This is what the fabricator actually receives: pictures of each layer, not your schematic.' },
  { id: 'fab', short: 'Fab and assembly', text: 'The fabricator etches, drills, plates and coats the bare board. The assembler prints solder paste, places the parts and reflows them.' },
];

// ---------------------------------------------------------------- return current around a slot

export const RETURN_SCENE = {
  view: { w: 40, h: 22 },
  plane: { x0: 2, y0: 3, x1: 38, y1: 21 }, // ground plane on the layer below, in mm (illustrative)
  trace: { y: 10, x0: 5, x1: 35 },
  slot: { x: 20, w: 2.4 }, // a slot cut up from the bottom edge of the plane
  margin: 0.6, // how far the detouring current stays from the slot edge (drawing only)
};

/**
 * The return path under the trace when a slot is cut up from the bottom of the plane to `slotTop`
 * (smaller y = longer slot). Returns the path, whether it detours, the extra length and the area
 * the detour adds to the loop, as seen from above.
 */
export function returnPath(slotTop, s = RETURN_SCENE) {
  const { trace, slot, margin } = s;
  const left = slot.x - slot.w / 2 - margin;
  const right = slot.x + slot.w / 2 + margin;
  const crosses = slotTop < trace.y;
  if (!crosses) {
    return { crosses, pts: [{ x: trace.x0, y: trace.y }, { x: trace.x1, y: trace.y }], extra: 0, area: 0 };
  }
  const top = slotTop - margin;
  const h = trace.y - top;
  return {
    crosses,
    pts: [
      { x: trace.x0, y: trace.y },
      { x: left, y: trace.y },
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: trace.y },
      { x: trace.x1, y: trace.y },
    ],
    extra: 2 * h,
    area: h * (right - left),
  };
}
