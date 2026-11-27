// Switch-level model of static CMOS gates for the switch-level-gate-explorer figure.
// A network is a series/parallel tree of transistors. An NMOS conducts when its gate input is 1, a PMOS
// when it is 0. The pull-down network (PDN, NMOS) sits between the output and ground; the pull-up
// network (PUN, PMOS) between VDD and the output, and in a correct gate it is the dual of the PDN.

const leaf = (input) => ({ t: 'leaf', input });
const ser = (...ch) => ({ t: 'ser', ch });
const par = (...ch) => ({ t: 'par', ch });

export const GATES = {
  NOT: { label: 'NOT', inputs: ['A'], pdn: leaf('A'), formula: 'Y = ¬A' },
  NAND2: { label: 'NAND2', inputs: ['A', 'B'], pdn: ser(leaf('A'), leaf('B')), formula: 'Y = ¬(A·B)' },
  NOR2: { label: 'NOR2', inputs: ['A', 'B'], pdn: par(leaf('A'), leaf('B')), formula: 'Y = ¬(A + B)' },
  AOI21: { label: 'AOI21', inputs: ['A', 'B', 'C'], pdn: par(ser(leaf('A'), leaf('B')), leaf('C')), formula: 'Y = ¬(A·B + C)' },
  OAI21: { label: 'OAI21', inputs: ['A', 'B', 'C'], pdn: ser(par(leaf('A'), leaf('B')), leaf('C')), formula: 'Y = ¬((A + B)·C)' },
  AOI22: {
    label: 'AOI22',
    inputs: ['A', 'B', 'C', 'D'],
    pdn: par(ser(leaf('A'), leaf('B')), ser(leaf('C'), leaf('D'))),
    formula: 'Y = ¬(A·B + C·D)',
  },
};

/** Swap series and parallel: the pull-up network of a correct static CMOS gate. */
export function dual(net) {
  if (net.t === 'leaf') return net;
  return { t: net.t === 'ser' ? 'par' : 'ser', ch: net.ch.map(dual) };
}

/** Number each leaf (depth-first) so the figure can key transistors. Returns a new tree. */
function numbered(net, counter = { n: 0 }) {
  if (net.t === 'leaf') return { ...net, id: counter.n++ };
  return { ...net, ch: net.ch.map((c) => numbered(c, counter)) };
}

export const transistorOn = (kind, v) => (kind === 'n' ? v === 1 : v === 0);

/** Does the network conduct end to end for these input values? kind: 'n' (NMOS) or 'p' (PMOS). */
export function conducts(net, inputs, kind) {
  if (net.t === 'leaf') return transistorOn(kind, inputs[net.input]);
  return net.t === 'ser' ? net.ch.every((c) => conducts(c, inputs, kind)) : net.ch.some((c) => conducts(c, inputs, kind));
}

export function countTransistors(net) {
  return net.t === 'leaf' ? 1 : net.ch.reduce((s, c) => s + countTransistors(c), 0);
}

/** The two networks of a gate. pun: 'dual' (correct) or 'copy' (a deliberately broken copy of the PDN). */
export function networks(gateKey, pun = 'dual') {
  const g = GATES[gateKey];
  const pdn = numbered(g.pdn);
  const pu = numbered(pun === 'dual' ? dual(g.pdn) : g.pdn);
  return { pdn, pun: pu };
}

/**
 * Evaluate a gate at switch level. Returns { y, pdnOn, punOn, state } where state is 'high' (only the
 * pull-up conducts), 'low' (only the pull-down), 'short' (both: current flows from VDD to ground, y = 'X')
 * or 'float' (neither: the output is disconnected, y = 'Z').
 */
export function evaluate(gateKey, inputs, pun = 'dual') {
  const n = networks(gateKey, pun);
  const pdnOn = conducts(n.pdn, inputs, 'n');
  const punOn = conducts(n.pun, inputs, 'p');
  if (pdnOn && punOn) return { y: 'X', pdnOn, punOn, state: 'short' };
  if (!pdnOn && !punOn) return { y: 'Z', pdnOn, punOn, state: 'float' };
  return { y: punOn ? 1 : 0, pdnOn, punOn, state: punOn ? 'high' : 'low' };
}

/** All input patterns of a gate as objects, in truth-table order (first input is the most significant). */
export function patterns(gateKey) {
  const ins = GATES[gateKey].inputs;
  const rows = [];
  for (let k = 0; k < 2 ** ins.length; k++) {
    const row = {};
    ins.forEach((name, i) => {
      row[name] = (k >> (ins.length - 1 - i)) & 1;
    });
    rows.push(row);
  }
  return rows;
}

/** How many input patterns short or float the output (0 for every correct gate). */
export function badPatterns(gateKey, pun = 'dual') {
  return patterns(gateKey).filter((p) => {
    const s = evaluate(gateKey, p, pun).state;
    return s === 'short' || s === 'float';
  }).length;
}

/**
 * Leaf ids that lie on a conducting path from the rail to the output. A transistor that is on but in a
 * branch that does not conduct end to end carries no current and is not included.
 */
export function conductingLeaves(net, inputs, kind, active = true, out = new Set()) {
  const on = active && conducts(net, inputs, kind);
  if (net.t === 'leaf') {
    if (on) out.add(net.id);
    return out;
  }
  for (const c of net.ch) conductingLeaves(c, inputs, kind, net.t === 'ser' ? on : on && conducts(c, inputs, kind), out);
  return out;
}

// ---- layout ---------------------------------------------------------------------------------------

/**
 * Lay a network out for drawing: series stacks vertically, parallel side by side. Every node connects
 * at the middle of its top and bottom edges. Returns { w, h, leaves: [{ id, input, x, y }] (x, y is the
 * cell's top-left), wires: [{ x1, y1, x2, y2, ids }] } where a wire carries current when any of the
 * leaf ids in `ids` is on a conducting path (see conductingLeaves).
 */
export function layout(net, cw, ch) {
  const leaves = [];
  const wires = [];
  function size(n) {
    if (n.t === 'leaf') return { w: cw, h: ch };
    const s = n.ch.map(size);
    return n.t === 'ser'
      ? { w: Math.max(...s.map((q) => q.w)), h: s.reduce((a, q) => a + q.h, 0) }
      : { w: s.reduce((a, q) => a + q.w, 0), h: Math.max(...s.map((q) => q.h)) };
  }
  function place(n, x, y) {
    const { w, h } = size(n);
    if (n.t === 'leaf') {
      leaves.push({ id: n.id, input: n.input, x, y });
      return;
    }
    if (n.t === 'ser') {
      let yy = y;
      for (const c of n.ch) {
        const s = size(c);
        place(c, x + (w - s.w) / 2, yy);
        yy += s.h;
      }
      return;
    }
    // parallel: a rail segment from the group's centre to each child's centre, at the top and bottom
    let xx = x;
    const gx = x + w / 2;
    for (const c of n.ch) {
      const s = size(c);
      const cx = xx + s.w / 2;
      place(c, xx, y);
      wires.push({ x1: gx, y1: y, x2: cx, y2: y, ids: leafIds(c) });
      wires.push({ x1: gx, y1: y + h, x2: cx, y2: y + h, ids: leafIds(c) });
      if (s.h < h) wires.push({ x1: cx, y1: y + s.h, x2: cx, y2: y + h, ids: leafIds(c) });
      xx += s.w;
    }
  }
  const s = size(net);
  place(net, 0, 0);
  return { w: s.w, h: s.h, leaves, wires };
}

/** Leaf ids under a node. */
export function leafIds(n) {
  return n.t === 'leaf' ? [n.id] : n.ch.flatMap(leafIds);
}
