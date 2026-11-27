// General DC circuit solver: modified nodal analysis (MNA) with Newton-Raphson for nonlinear parts.
// Pure functions, no DOM, no dependencies beyond ledCircuit.js (for the shared LED model).
//
// NETLIST
//   solveDC({ components: [...] })      (a bare array of components is also accepted)
//   Nodes are strings. "0" and "gnd" (any case) are ground, 0 V.
//   Every component needs a unique string `id`.
//
//   { id, type: 'resistor', a, b, ohms }          ohms = 0 is an ideal wire
//   { id, type: 'vsource',  a, b, volts }         a is the + terminal
//   { id, type: 'isource',  a, b, amps }          pushes `amps` from a, through the source, out of b
//   { id, type: 'switch',   a, b, closed }        closed = ideal wire (0 V source), open = removed
//                                                 optional `ron` > 0 gives a closed switch a resistance
//   { id, type: 'diode' | 'led', a, b, params? }  a = anode, b = cathode.
//                                                 params { Is, n, Rs } override the preset
//                                                 ('led' = Chapter 1 red LED, 'diode' = 1N4148)
//   { id, type: 'npn', collector, base, emitter, params? }   2N3904-like, DC operating point only
//
// SIGN CONVENTION (passive sign convention, the same for every two-terminal component)
//   branch.voltage = V(a) - V(b)
//   branch.current = current flowing from a, THROUGH the component, to b
//   branch.power   = voltage * current. Positive = the component absorbs power (a load),
//                    negative = it delivers power (a source supplying a circuit).
//   So a battery driving a resistor has a NEGATIVE current and NEGATIVE power, and the sum of
//   `power` over all branches is 0. result.power gives the same thing as two positive numbers.
//   NPN: branch.current = Ic (into the collector), voltage = Vce, plus ib, ie (into the emitter,
//   so ie = -(ic + ib)), vbe, vbc, power = Vce*Ic + Vbe*Ib.
//
// RESULT
//   { nodes: {name: volts}, branches: {id: {current, voltage, power, ...}},
//     converged, iterations, warnings: [...], power: {supplied, dissipated} }
//   solveDC does not throw for bad physics, only reports it in `warnings`:
//     floating-node:N       N has no DC path to ground. Each such group of nodes is solved with its
//                           first node pinned to 0 V, so voltage DIFFERENCES inside it are valid.
//     voltage-loop:ID       ID closes a loop of ideal voltage sources/wires with consistent voltages;
//                           it is left out of the solve and reports 0 A (the split is undetermined).
//     short-circuit:ID      same, but the voltages disagree (a battery shorted by a wire). There is
//                           no solution; the element reports Infinity current. converged = false.
//     current-source-no-path:ID  an ideal current source is forced into a node group with no way for
//                           the current to return. converged = false.
//     singular-matrix       numerical singularity not caught by the checks above. converged = false.
//   Malformed input (unknown type, missing node, negative resistance, duplicate id) throws TypeError,
//   because that is a programming error, not a circuit the learner built.
//
// MODEL NOTES (all modelling simplifications, to be stated to learners where they matter)
//   - Temperature is fixed at 25 C: Vt = THERMAL_VOLTAGE from ledCircuit.js. The 2N3904 SPICE
//     parameters were extracted at 27 C, which shifts Vbe by a few millivolts.
//   - A conductance GMIN = 1e-12 S sits across every junction (SPICE's default gmin). It is included
//     in reported currents so Kirchhoff's current law holds exactly. A reverse-biased diode
//     therefore shows about 1 pA per volt, not the true leakage.
//   - No reverse breakdown, no capacitance, no self-heating.
//   - Newton-Raphson uses SPICE3-style junction voltage limiting (pnjlim) and falls back to source
//     stepping if the direct attempt does not converge.

import { THERMAL_VOLTAGE, LED_MODEL, LED_SATURATION_CURRENT } from './ledCircuit.js';

export const GMIN = 1e-12;

// ---- closed-form helpers (ground truth for tests, handy for lessons) ----

const flat = (list) => (list.length === 1 && Array.isArray(list[0]) ? list[0] : list);

/** Total resistance of resistors in series. */
export function seriesResistance(...ohms) {
  return flat(ohms).reduce((sum, r) => sum + r, 0);
}

/** Total resistance of resistors in parallel. A 0 ohm member makes the total 0; Infinity members are ignored. */
export function parallelResistance(...ohms) {
  const list = flat(ohms);
  if (list.length === 0) return Infinity;
  if (list.some((r) => r === 0)) return 0;
  const g = list.reduce((sum, r) => sum + 1 / r, 0);
  return g === 0 ? Infinity : 1 / g;
}

/** Unloaded divider output: vin across r1 (top) in series with r2 (bottom); output is across r2. */
export function voltageDivider(vin, r1, r2) {
  return (vin * r2) / (r1 + r2);
}

// ---- part models ----

/**
 * Diode presets.
 * redLed: the Chapter 1 LED, taken directly from ledCircuit.js (Kingbright WP7113ID fit).
 * silicon1N4148: LTspice standard.dio line
 *   .model 1N4148 D(Is=2.52n Rs=.568 N=1.752 Cjo=4p M=.4 tt=20n ... mfg=OnSemi)
 * (also in the KiCad SPICE library DIODE2.lib). Only Is, Rs, N are used here.
 * This is a SPICE model, not a datasheet curve; it was cross-checked by web search, not against
 * the onsemi datasheet.
 */
export const DIODE_MODELS = {
  redLed: {
    Is: LED_SATURATION_CURRENT,
    n: LED_MODEL.idealityFactor,
    Rs: LED_MODEL.seriesResistance,
  },
  // Fitted to the typical forward curve in the Vishay 1N4148 datasheet (Fig. 1: about 0.62 V at 1 mA,
  // 0.72 V at 10 mA, 0.88 V at 100 mA). The LTspice standard.dio model (Is 2.52 nA, n 1.752,
  // Rs 0.568 ohm) runs 30 to 40 mV below that curve, so the datasheet fit is used instead.
  silicon1N4148: { Is: 0.63e-9, n: 1.68, Rs: 0.6 },
};

/**
 * 2N3904 (NPN) Gummel-Poon parameters, DC subset.
 * Source: the PSpice Eval-library model, reproduced in Sedra/Smith "Microelectronic Circuits" 8e
 * SPICE guide (App. B) and the McGill ECE SPICE decks:
 *   .model Q2N3904 NPN (Is=6.734f Xti=3 Eg=1.11 Vaf=74.03 Bf=416.4 Ne=1.259 Ise=6.734f Ikf=66.78m
 *     Xtb=1.5 Br=.7371 Nc=2 Isc=0 Ikr=0 Rc=1 ... Rb=10)
 * Not used (not needed for a DC operating point): capacitances, transit times, temperature
 * parameters, Nc/Isc/Ikr, and the reverse Early voltage (Var is infinite).
 * Sanity check against the onsemi 2N3904 datasheet: hFE 100 to 300 at Ic = 10 mA, Vce = 1 V and
 * Vce(sat) <= 0.2 V at Ic = 10 mA, Ib = 1 mA; the tests check the model against both.
 */
export const BJT_MODELS = {
  '2N3904': {
    Is: 6.734e-15,
    Bf: 416.4,
    Br: 0.7371,
    Vaf: 74.03,
    Ikf: 66.78e-3,
    Ne: 1.259,
    Ise: 6.734e-15,
    Rb: 10,
    Rc: 1,
  },
};

const GROUND = -1;
const VT = THERMAL_VOLTAGE;

const isGround = (name) => {
  const s = String(name).trim();
  return s === '0' || s.toLowerCase() === 'gnd';
};

function expSafe(x) {
  return Math.exp(Math.min(x, 700));
}

/** SPICE3 pnjlim: limits how far a junction voltage may move in one Newton step. */
function pnjlim(vnew, vold, vt, vcrit) {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) {
      const arg = (vnew - vold) / vt;
      return arg > 0 ? vold + vt * (2 + Math.log(arg - 2)) : vold - vt * (2 + Math.log(2 - arg));
    }
    return vt * Math.log(vnew / vt);
  }
  if (vnew < 0) {
    const floor = vold > 0 ? -vold - 1 : 2 * vold - 1;
    if (vnew < floor) return floor;
  }
  return vnew;
}

const vcritFor = (nVt, Is) => nVt * Math.log(nVt / (Math.SQRT2 * Is));

/** Diode current and conductance at junction voltage v (without gmin). */
function diodeEval(v, Is, nVt) {
  const e = expSafe(v / nVt);
  return { i: Is * (e - 1), g: (Is / nVt) * e };
}

/**
 * NPN Gummel-Poon (simplified: no reverse Early effect, no Isc/Ikr terms).
 *   If = Is(exp(vbe/Vt)-1)   Ir = Is(exp(vbc/Vt)-1)   Ile = Ise(exp(vbe/(Ne Vt))-1)
 *   q1 = 1/(1 - vbc/Vaf)     qb = q1 (1 + sqrt(1 + 4 If/Ikf)) / 2
 *   Ic = (If - Ir)/qb - Ir/Br          Ib = If/Bf + Ile + Ir/Br
 * Returns currents into the collector and base, and their partial derivatives.
 */
function bjtEval(vbe, vbc, p) {
  const eF = expSafe(vbe / VT);
  const eR = expSafe(vbc / VT);
  const eL = expSafe(vbe / (p.Ne * VT));
  const If = p.Is * (eF - 1);
  const Ir = p.Is * (eR - 1);
  const gif = (p.Is / VT) * eF;
  const gir = (p.Is / VT) * eR;
  const Ile = p.Ise * (eL - 1);
  const gile = (p.Ise / (p.Ne * VT)) * eL;

  // Early effect, guarded so the denominator never reaches zero.
  const raw = 1 - vbc * p.invVaf;
  const den = Math.max(raw, 0.05);
  const q1 = 1 / den;
  const dq1dvbc = raw > 0.05 ? q1 * q1 * p.invVaf : 0;

  // High-injection roll-off.
  const s = Math.sqrt(1 + 4 * If * p.invIkf);
  const qb = (q1 * (1 + s)) / 2;
  const dqbdvbe = (q1 * gif * p.invIkf) / s;
  const dqbdvbc = (dq1dvbc * (1 + s)) / 2;

  const Ict = (If - Ir) / qb;
  const dIctdvbe = gif / qb - (Ict * dqbdvbe) / qb;
  const dIctdvbc = -gir / qb - (Ict * dqbdvbc) / qb;

  return {
    ic: Ict - Ir / p.Br,
    gcbe: dIctdvbe,
    gcbc: dIctdvbc - gir / p.Br,
    ib: If / p.Bf + Ile + Ir / p.Br,
    gbbe: gif / p.Bf + gile,
    gbbc: gir / p.Br,
  };
}

// ---- netlist compilation ----

function need(cond, id, msg) {
  if (!cond) throw new TypeError(`component "${id}": ${msg}`);
}
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

function compile(netlist) {
  const list = Array.isArray(netlist) ? netlist : netlist && netlist.components;
  if (!Array.isArray(list)) throw new TypeError('netlist must be an array or { components: [...] }');

  const nodeIndex = new Map(); // external name -> unknown index
  const nodeNames = []; // index -> external name or null for internal
  const groundNames = new Set();
  const addNode = (name, id) => {
    need(name !== undefined && name !== null && String(name) !== '', id, 'missing node');
    if (isGround(name)) {
      groundNames.add(String(name).trim());
      return GROUND;
    }
    const key = String(name).trim();
    if (!nodeIndex.has(key)) {
      nodeIndex.set(key, nodeNames.length);
      nodeNames.push(key);
    }
    return nodeIndex.get(key);
  };
  const addInternal = () => {
    nodeNames.push(null);
    return nodeNames.length - 1;
  };

  const resistors = []; // {n1, n2, g}
  const vsources = []; // {np, nn, v, hidden}
  const isources = []; // {from, to, i}
  const diodes = [];
  const bjts = [];
  const elements = []; // for reporting, in input order
  const ids = new Set();

  for (const c of list) {
    need(c && typeof c.id === 'string' && c.id !== '', c && c.id, 'needs a string id');
    need(!ids.has(c.id), c.id, 'duplicate id');
    ids.add(c.id);
    switch (c.type) {
      case 'resistor': {
        need(finite(c.ohms) && c.ohms >= 0, c.id, 'ohms must be a finite number >= 0');
        const a = addNode(c.a, c.id);
        const b = addNode(c.b, c.id);
        if (c.ohms === 0) {
          vsources.push({ np: a, nn: b, v: 0, id: c.id });
          elements.push({ id: c.id, type: 'resistor', kind: 'vs', k: vsources.length - 1, a, b });
        } else {
          resistors.push({ n1: a, n2: b, g: 1 / c.ohms });
          elements.push({ id: c.id, type: 'resistor', kind: 'res', a, b, g: 1 / c.ohms });
        }
        break;
      }
      case 'vsource': {
        need(finite(c.volts), c.id, 'volts must be a finite number');
        const a = addNode(c.a, c.id);
        const b = addNode(c.b, c.id);
        vsources.push({ np: a, nn: b, v: c.volts, scaled: true, id: c.id });
        elements.push({ id: c.id, type: 'vsource', kind: 'vs', k: vsources.length - 1, a, b });
        break;
      }
      case 'isource': {
        need(finite(c.amps), c.id, 'amps must be a finite number');
        const a = addNode(c.a, c.id);
        const b = addNode(c.b, c.id);
        isources.push({ from: a, to: b, i: c.amps, id: c.id });
        elements.push({ id: c.id, type: 'isource', kind: 'is', a, b, amps: c.amps });
        break;
      }
      case 'switch': {
        const a = addNode(c.a, c.id);
        const b = addNode(c.b, c.id);
        if (!c.closed) {
          elements.push({ id: c.id, type: 'switch', kind: 'open', a, b });
        } else if (c.ron > 0) {
          resistors.push({ n1: a, n2: b, g: 1 / c.ron });
          elements.push({ id: c.id, type: 'switch', kind: 'res', a, b, g: 1 / c.ron });
        } else {
          vsources.push({ np: a, nn: b, v: 0, id: c.id });
          elements.push({ id: c.id, type: 'switch', kind: 'vs', k: vsources.length - 1, a, b });
        }
        break;
      }
      case 'diode':
      case 'led': {
        const preset = c.type === 'led' ? DIODE_MODELS.redLed : DIODE_MODELS.silicon1N4148;
        const m = { ...preset, ...(c.params || {}) };
        need(m.Is > 0 && m.n > 0 && m.Rs >= 0, c.id, 'params need Is > 0, n > 0, Rs >= 0');
        const a = addNode(c.a, c.id);
        const b = addNode(c.b, c.id);
        const nVt = m.n * VT;
        let p = a;
        if (m.Rs > 0) {
          p = addInternal();
          resistors.push({ n1: a, n2: p, g: 1 / m.Rs });
        }
        const d = { p, n: b, Is: m.Is, nVt, vcrit: vcritFor(nVt, m.Is), vold: 0 };
        diodes.push(d);
        resistors.push({ n1: p, n2: b, g: GMIN });
        elements.push({ id: c.id, type: c.type, kind: 'diode', a, b, d });
        break;
      }
      case 'npn': {
        const m = { ...BJT_MODELS['2N3904'], ...(c.params || {}) };
        need(m.Is > 0 && m.Bf > 0 && m.Br > 0 && m.Ne > 0 && m.Ise >= 0, c.id, 'bad BJT params');
        const vc = addNode(c.collector, c.id);
        const vb = addNode(c.base, c.id);
        const ve = addNode(c.emitter, c.id);
        let cc = vc;
        let bb = vb;
        if (m.Rc > 0) {
          cc = addInternal();
          resistors.push({ n1: vc, n2: cc, g: 1 / m.Rc });
        }
        if (m.Rb > 0) {
          bb = addInternal();
          resistors.push({ n1: vb, n2: bb, g: 1 / m.Rb });
        }
        resistors.push({ n1: bb, n2: ve, g: GMIN });
        resistors.push({ n1: bb, n2: cc, g: GMIN });
        const p = {
          Is: m.Is,
          Bf: m.Bf,
          Br: m.Br,
          Ne: m.Ne,
          Ise: m.Ise,
          invVaf: Number.isFinite(m.Vaf) && m.Vaf > 0 ? 1 / m.Vaf : 0,
          invIkf: Number.isFinite(m.Ikf) && m.Ikf > 0 ? 1 / m.Ikf : 0,
        };
        const q = { c: cc, b: bb, e: ve, p, vcrit: vcritFor(VT, m.Is), voldBe: 0, voldBc: 0 };
        bjts.push(q);
        elements.push({ id: c.id, type: 'npn', kind: 'npn', c: vc, b: vb, e: ve, q });
        break;
      }
      default:
        throw new TypeError(`component "${c.id}": unknown type "${c.type}"`);
    }
  }

  return {
    nodeIndex,
    nodeNames,
    groundNames,
    resistors,
    vsources,
    isources,
    diodes,
    bjts,
    elements,
  };
}

// ---- structural checks ----

function makeUnionFind(n) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    parent[ra] = rb;
    return true;
  };
  return { find, union };
}

// ---- linear algebra ----

/** Solves A x = b in place (A is n*n row-major). Returns false if singular. */
function luSolve(A, b, n) {
  let scale = 0;
  for (let i = 0; i < n * n; i++) scale = Math.max(scale, Math.abs(A[i]));
  const tol = 1e-15 * scale;
  for (let col = 0; col < n; col++) {
    let piv = col;
    let best = Math.abs(A[col * n + col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(A[r * n + col]);
      if (v > best) {
        best = v;
        piv = r;
      }
    }
    if (!(best > tol)) return false;
    if (piv !== col) {
      for (let k = col; k < n; k++) {
        const t = A[col * n + k];
        A[col * n + k] = A[piv * n + k];
        A[piv * n + k] = t;
      }
      const t = b[col];
      b[col] = b[piv];
      b[piv] = t;
    }
    const d = A[col * n + col];
    for (let r = col + 1; r < n; r++) {
      const f = A[r * n + col] / d;
      if (f === 0) continue;
      A[r * n + col] = 0;
      for (let k = col + 1; k < n; k++) A[r * n + k] -= f * A[col * n + k];
      b[r] -= f * b[col];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r * n + k] * b[k];
    b[r] = s / A[r * n + r];
  }
  return true;
}

// ---- the solver ----

const MAX_ITER = 150;
const V_TOL_ABS = 1e-9;
const V_TOL_REL = 1e-9;

/**
 * @param {{components: object[]} | object[]} netlist
 * @param {{maxIterations?: number}} [options]
 */
export function solveDC(netlist, options = {}) {
  const maxIter = options.maxIterations || MAX_ITER;
  const m = compile(netlist);
  const { nodeNames, resistors, vsources, isources, diodes, bjts, elements } = m;
  const warnings = [];
  let fatal = false;
  const nNodes = nodeNames.length;

  // 1. Voltage-source loops: union-find over ideal voltage branches.
  const vsUF = makeUnionFind(nNodes + 1);
  const gi = (n) => (n === GROUND ? nNodes : n);
  const skipped = new Set();
  vsources.forEach((v, k) => {
    if (!vsUF.union(gi(v.np), gi(v.nn))) skipped.add(k);
  });

  // 2. DC-conduction islands with no path to ground.
  const condUF = makeUnionFind(nNodes + 1);
  for (const r of resistors) condUF.union(gi(r.n1), gi(r.n2));
  vsources.forEach((v) => condUF.union(gi(v.np), gi(v.nn)));
  for (const q of bjts) {
    condUF.union(gi(q.c), gi(q.b));
    condUF.union(gi(q.b), gi(q.e));
  }
  const groundRoot = condUF.find(nNodes);
  const referenced = new Set();
  for (const r of resistors) {
    referenced.add(r.n1);
    referenced.add(r.n2);
  }
  vsources.forEach((v) => {
    referenced.add(v.np);
    referenced.add(v.nn);
  });
  for (const s of isources) {
    referenced.add(s.from);
    referenced.add(s.to);
  }
  for (const q of bjts) {
    referenced.add(q.c);
    referenced.add(q.b);
    referenced.add(q.e);
  }
  for (const e of elements) {
    if (e.kind === 'open') {
      referenced.add(e.a);
      referenced.add(e.b);
    }
  }
  const islandRef = new Map(); // root -> first node index
  const islandNodes = new Map(); // root -> external names
  for (let i = 0; i < nNodes; i++) {
    const root = condUF.find(i);
    if (root === groundRoot) continue;
    if (!islandRef.has(root)) {
      islandRef.set(root, i);
      islandNodes.set(root, []);
    }
    if (nodeNames[i] !== null) islandNodes.get(root).push(nodeNames[i]);
  }
  const ties = []; // hidden 0 V pins
  for (const [root, ref] of islandRef) {
    ties.push({ root, ref, k: vsources.length + ties.length });
    for (const name of islandNodes.get(root)) warnings.push(`floating-node:${name}`);
  }

  // 3. Assemble.
  const nV = vsources.length + ties.length;
  const n = nNodes + nV;
  const Abase = new Float64Array(n * n);
  const bBase = new Float64Array(n); // constant rhs (not scaled by source stepping)
  const bSrc = new Float64Array(n); // rhs of independent sources (scaled by lambda)
  const stampG = (A, a, b, g) => {
    if (a !== GROUND) A[a * n + a] += g;
    if (b !== GROUND) A[b * n + b] += g;
    if (a !== GROUND && b !== GROUND) {
      A[a * n + b] -= g;
      A[b * n + a] -= g;
    }
  };
  for (const r of resistors) stampG(Abase, r.n1, r.n2, r.g);
  const stampBranch = (np, nn, k, v) => {
    const row = nNodes + k;
    if (np !== GROUND) {
      Abase[np * n + row] += 1;
      Abase[row * n + np] += 1;
    }
    if (nn !== GROUND) {
      Abase[nn * n + row] -= 1;
      Abase[row * n + nn] -= 1;
    }
    bSrc[row] += v;
  };
  vsources.forEach((v, k) => {
    if (!skipped.has(k)) stampBranch(v.np, v.nn, k, v.v);
    else Abase[(nNodes + k) * n + nNodes + k] = 1; // keep the row well-posed; solves to 0 A
  });
  for (const t of ties) stampBranch(t.ref, GROUND, t.k, 0);
  for (const s of isources) {
    if (s.from !== GROUND) bSrc[s.from] -= s.i;
    if (s.to !== GROUND) bSrc[s.to] += s.i;
  }

  // 4. Newton-Raphson.
  const A = new Float64Array(n * n);
  const b = new Float64Array(n);
  let x = new Float64Array(n);
  let singular = false;
  let totalIter = 0;

  const addRow = (row, s, gbe, gbc, ieq, cb, ce, cc) => {
    // current leaving `row` into the device = s * (gbe*(Vb-Ve) + gbc*(Vb-Vc) + ieq)
    if (row === GROUND) return;
    if (cb !== GROUND) A[row * n + cb] += s * (gbe + gbc);
    if (ce !== GROUND) A[row * n + ce] -= s * gbe;
    if (cc !== GROUND) A[row * n + cc] -= s * gbc;
    b[row] -= s * ieq;
  };
  const volt = (xv, i) => (i === GROUND ? 0 : xv[i]);

  function newton(lambda, limit) {
    for (let iter = 1; iter <= limit; iter++) {
      totalIter++;
      A.set(Abase);
      for (let i = 0; i < n; i++) b[i] = bBase[i] + lambda * bSrc[i];
      let limited = false;

      for (const d of diodes) {
        const vnew = volt(x, d.p) - volt(x, d.n);
        const v = pnjlim(vnew, d.vold, d.nVt, d.vcrit);
        if (v !== vnew) limited = true;
        d.vold = v;
        const { i, g } = diodeEval(v, d.Is, d.nVt);
        stampG(A, d.p, d.n, g);
        const ieq = i - g * v; // current p -> n = g*(Vp - Vn) + ieq
        if (d.p !== GROUND) b[d.p] -= ieq;
        if (d.n !== GROUND) b[d.n] += ieq;
      }
      for (const q of bjts) {
        const vbeNew = volt(x, q.b) - volt(x, q.e);
        const vbcNew = volt(x, q.b) - volt(x, q.c);
        const vbe = pnjlim(vbeNew, q.voldBe, VT, q.vcrit);
        const vbc = pnjlim(vbcNew, q.voldBc, VT, q.vcrit);
        if (vbe !== vbeNew || vbc !== vbcNew) limited = true;
        q.voldBe = vbe;
        q.voldBc = vbc;
        const ev = bjtEval(vbe, vbc, q.p);
        const icEq = ev.ic - ev.gcbe * vbe - ev.gcbc * vbc;
        const ibEq = ev.ib - ev.gbbe * vbe - ev.gbbc * vbc;
        addRow(q.c, 1, ev.gcbe, ev.gcbc, icEq, q.b, q.e, q.c);
        addRow(q.b, 1, ev.gbbe, ev.gbbc, ibEq, q.b, q.e, q.c);
        addRow(q.e, -1, ev.gcbe + ev.gbbe, ev.gcbc + ev.gbbc, icEq + ibEq, q.b, q.e, q.c);
      }

      if (!luSolve(A, b, n)) {
        singular = true;
        return false;
      }
      let maxDelta = 0;
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (!Number.isFinite(b[i])) return false;
        const delta = Math.abs(b[i] - x[i]);
        if (delta > V_TOL_ABS + V_TOL_REL * Math.abs(b[i])) ok = false;
        if (delta > maxDelta) maxDelta = delta;
      }
      x.set(b);
      if (ok && !limited) return true;
    }
    return false;
  }

  const nonlinear = diodes.length + bjts.length > 0;
  let converged = newton(1, maxIter);
  if (!converged && nonlinear && !singular) {
    // Fallback: source stepping, ramping every independent source from 0 to full value.
    x = new Float64Array(n);
    for (const d of diodes) d.vold = 0;
    for (const q of bjts) {
      q.voldBe = 0;
      q.voldBc = 0;
    }
    const steps = 25;
    converged = true;
    for (let s = 1; s <= steps && converged; s++) converged = newton(s / steps, maxIter);
  }
  if (singular) {
    warnings.push('singular-matrix');
    fatal = true;
  }

  // 5. Results from the final solution.
  const V = (i) => (i === GROUND ? 0 : x[i]);
  const nodes = { 0: 0 };
  for (const g of m.groundNames) nodes[g] = 0;
  for (const [name, i] of m.nodeIndex) nodes[name] = V(i);

  const branches = {};
  let supplied = 0;
  let dissipated = 0;
  const conflicts = [];
  for (const e of elements) {
    let br;
    if (e.kind === 'npn') {
      const q = e.q;
      const vbe = V(q.b) - V(q.e);
      const vbc = V(q.b) - V(q.c);
      const ev = bjtEval(vbe, vbc, q.p);
      const ic = ev.ic - GMIN * vbc;
      const ib = ev.ib + GMIN * (vbe + vbc);
      const vc = V(e.c);
      const vbExt = V(e.b);
      const ve = V(e.e);
      const vce = vc - ve;
      const vbeExt = vbExt - ve;
      br = {
        current: ic,
        voltage: vce,
        power: ic * vce + ib * vbeExt,
        ic,
        ib,
        ie: -(ic + ib),
        vbe: vbeExt,
        vbc: vbExt - vc,
        vce,
      };
    } else {
      const v = V(e.a) - V(e.b);
      let i;
      if (e.kind === 'res') i = v * e.g;
      else if (e.kind === 'open') i = 0;
      else if (e.kind === 'is') i = e.amps;
      else if (e.kind === 'diode') {
        const vj = V(e.d.p) - V(e.d.n);
        i = diodeEval(vj, e.d.Is, e.d.nVt).i + GMIN * vj;
      } else {
        // ideal voltage branch (vsource, closed switch, 0 ohm resistor)
        const k = e.k;
        if (skipped.has(k)) {
          const want = vsources[k].v;
          if (Math.abs(v - want) > 1e-9 * (1 + Math.abs(want))) {
            conflicts.push(e.id);
            i = Infinity;
          } else {
            warnings.push(`voltage-loop:${e.id}`);
            i = 0;
          }
        } else {
          i = x[nNodes + k];
        }
      }
      br = { current: i, voltage: v, power: Number.isFinite(i) ? v * i : Infinity };
      if (e.kind === 'diode') br.junctionVoltage = V(e.d.p) - V(e.d.n);
    }
    branches[e.id] = br;
    if (Number.isFinite(br.power)) {
      if (e.type === 'vsource' || e.type === 'isource') supplied -= br.power;
      else dissipated += br.power;
    }
  }
  for (const id of conflicts) {
    warnings.push(`short-circuit:${id}`);
    fatal = true;
  }

  // 6. A floating group must not need current from a source that has nowhere to send it.
  const badSources = new Set();
  for (const t of ties) {
    const tieCurrent = Math.abs(x[nNodes + t.k]);
    let scale = 0;
    for (const s of isources) scale += Math.abs(s.i);
    if (tieCurrent > 1e-12 + 1e-9 * scale) {
      for (const s of isources) {
        const inIsland = (node) => node !== GROUND && condUF.find(node) === t.root;
        if (inIsland(s.from) || inIsland(s.to)) badSources.add(s.id);
      }
    }
  }
  for (const id of badSources) {
    warnings.push(`current-source-no-path:${id}`);
    fatal = true;
  }

  const finiteOk = Object.values(nodes).every(Number.isFinite);
  return {
    nodes,
    branches,
    converged: converged && !fatal && finiteOk,
    iterations: totalIter,
    warnings,
    power: { supplied, dissipated },
  };
}
