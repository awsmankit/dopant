/**
 * ChipCraft digital-logic simulator: an event-driven, gate-level model with a time wheel.
 *
 * Signal values are 0, 1, 'X' (unknown / uninitialised) and 'Z' (high impedance).
 *
 * MODELLING SIMPLIFICATIONS (chapter text should tell learners about these)
 *  - Time is an integer number of abstract units. Every gate has ONE fixed delay (default 1)
 *    for both rising and falling outputs. There is no wire delay, slew, fan-out limit or power.
 *  - Delay model is INERTIAL by default, like real gates: a pulse shorter than a gate's delay
 *    is swallowed. Pass { delayModel: 'transport' } to createSim to let every pulse through.
 *  - X is pessimistic. AND(0,X)=0 and OR(1,X)=1, but the simulator does not see that
 *    XOR(a,a) is 0 when a is X (reconvergent paths are not resolved).
 *  - A 'Z' on a gate input is read as 'X' (a floating input is unknown). There is no bus keeper.
 *  - Several drivers on one net are resolved like a wired bus: Z yields to any driver, two
 *    drivers that agree give that value, two that disagree give 'X' (a real bus would short
 *    out and draw large current).
 *  - No metastability. A setup/hold violation makes Q 'X' deterministically; real flip-flops
 *    may settle to 0, 1, or hover in between for an unbounded time.
 *  - Flip-flop clock edge: only a clean 0 -> 1 is an edge. 0->X or X->1 is a "maybe edge":
 *    Q keeps its value only if D equals it, otherwise Q becomes X. The reset is asynchronous
 *    and dominates the clock (default active-high, resets Q to 0).
 *  - D is sampled as of the END of the clock-edge instant: all changes at the same time
 *    count as having arrived. With setup = hold = 0 (default) that is the ideal textbook
 *    flip-flop. Set setup/hold > 0 to detect data that changes too close to the edge.
 *  - A D latch that closes at the same instant D changes does not capture the new D.
 *  - Combinational feedback is simulated as it would run if every net started at its initial
 *    value. Nets start at 'X' (or the gate's `init`), so a NOT gate feeding itself stays at X
 *    forever in simulation, whereas hardware would oscillate; the simulator reports it as an
 *    unresolved loop instead of pretending it is stable.
 *
 * TESTBENCH TIMING RULE: set() takes effect at the current time `sim.now`. Changes made with
 * several set() calls at the same `now` are treated as simultaneous no matter their order.
 * Gate reactions only start when you call step/run/settle. If you want a change to happen at a
 * LATER instant than a previous one, advance time first (sim.run(t)). Note settle() leaves
 * `now` at the last event, so a set() right after settle() is "at the same instant" as that event.
 */

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

const V0 = 0;
const V1 = 1;
const VX = 2;
const VZ = 3;
const SYM = [0, 1, 'X', 'Z'];

function toInternal(v) {
  switch (v) {
    case 0: case '0': case false: return V0;
    case 1: case '1': case true: return V1;
    case 'X': case 'x': return VX;
    case 'Z': case 'z': return VZ;
    default: throw new TypeError(`Invalid logic value ${JSON.stringify(v)}; use 0, 1, 'X' or 'Z'`);
  }
}

const norm = (v) => (v === VZ ? VX : v);

function table(f) {
  const t = new Uint8Array(16);
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) t[(a << 2) | b] = f(norm(a), norm(b));
  return t;
}
const AND_T = table((a, b) => (a === 0 || b === 0 ? 0 : a === 1 && b === 1 ? 1 : VX));
const OR_T = table((a, b) => (a === 1 || b === 1 ? 1 : a === 0 && b === 0 ? 0 : VX));
const XOR_T = table((a, b) => (a > 1 || b > 1 ? VX : a ^ b));
const NOT_T = [1, 0, VX, VX];
const BUF_T = [0, 1, VX, VX];

// Gate type codes
const T = {
  CONST: 0, BUF: 1, NOT: 2, AND: 3, OR: 4, NAND: 5, NOR: 6, XOR: 7, XNOR: 8,
  TRI: 9, MUX: 10, DFF: 11, LATCH: 12, EXT: 13,
};
const MULTI = new Set(['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']);
const COMBINATIONAL = new Set(['BUF', 'NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR', 'TRI', 'MUX']);

/** Combinational gate function on internal values. `v` holds `n` input values. */
function combine(type, v, n) {
  switch (type) {
    case T.BUF: return BUF_T[v[0]];
    case T.NOT: return NOT_T[v[0]];
    case T.AND: case T.NAND: {
      let r = v[0];
      for (let i = 1; i < n; i++) r = AND_T[(r << 2) | v[i]];
      return type === T.NAND ? NOT_T[r] : r;
    }
    case T.OR: case T.NOR: {
      let r = v[0];
      for (let i = 1; i < n; i++) r = OR_T[(r << 2) | v[i]];
      return type === T.NOR ? NOT_T[r] : r;
    }
    case T.XOR: case T.XNOR: {
      let r = v[0];
      for (let i = 1; i < n; i++) r = XOR_T[(r << 2) | v[i]];
      return type === T.XNOR ? NOT_T[r] : r;
    }
    case T.TRI: // [data, enable]
      return v[1] === 1 ? norm(v[0]) : v[1] === 0 ? VZ : VX;
    case T.MUX: { // [sel, d0, d1]
      const a = norm(v[1]);
      const b = norm(v[2]);
      if (v[0] === 0) return a;
      if (v[0] === 1) return b;
      return a === b && a < 2 ? a : VX; // unknown select: fine if both inputs agree
    }
    default: throw new Error('not a combinational gate');
  }
}

/**
 * Pure gate function on public values (0, 1, 'X', 'Z'). Handy for truth tables.
 * Types: BUF NOT AND OR NAND NOR XOR XNOR TRI([data,en]) MUX([sel,d0,d1]).
 */
export function evaluateGate(type, inputs) {
  if (!COMBINATIONAL.has(type)) throw new Error(`evaluateGate: unsupported type ${type}`);
  const v = inputs.map(toInternal);
  return SYM[combine(T[type], v, v.length)];
}

// ---------------------------------------------------------------------------------------------
// Netlist
// ---------------------------------------------------------------------------------------------

const isNonNegInt = (x) => Number.isInteger(x) && x >= 0;

/**
 * A netlist is plain data: `nets` (names) and `gates`. Nets are created on first mention.
 * Methods put the OUTPUT first, then inputs, then options (like Verilog primitives).
 * Options for any gate: { delay = 1, name, init }. `init` (0|1|'X') is the power-up output.
 */
export function createNetlist() {
  const nets = [];
  const known = new Set();
  const gates = [];

  const net = (name) => {
    if (typeof name !== 'string' || name === '') throw new TypeError(`Net names must be non-empty strings, got ${JSON.stringify(name)}`);
    if (!known.has(name)) { known.add(name); nets.push(name); }
    return name;
  };

  function add(type, out, ins, opts = {}) {
    if (!(type in T) || type === 'EXT') throw new Error(`Unknown gate type ${type}`);
    const inList = Array.isArray(ins) ? ins : ins === undefined ? [] : [ins];
    const arity = { CONST: 0, BUF: 1, NOT: 1, TRI: 2, MUX: 3, DFF: 2, LATCH: 2 }[type];
    if (arity !== undefined && inList.length !== arity) throw new Error(`${type} needs ${arity} input(s), got ${inList.length}`);
    if (MULTI.has(type) && inList.length < 2) throw new Error(`${type} needs at least 2 inputs, got ${inList.length}`);
    const delay = opts.delay ?? 1;
    if (!Number.isInteger(delay) || delay < 1) throw new RangeError(`delay must be an integer >= 1, got ${delay}`);
    const gate = { id: gates.length, type, out: net(out), ins: inList.map(net), delay };
    gate.name = opts.name ?? `${type.toLowerCase()}${gate.id}`;
    if (opts.init !== undefined) {
      const iv = toInternal(opts.init);
      if (iv > 1 && iv !== VX) throw new TypeError('init must be 0, 1 or X');
      gate.init = iv;
    }
    if (type === 'CONST') {
      const v = toInternal(opts.value);
      if (v === VZ) throw new TypeError('CONST value must be 0, 1 or X');
      gate.value = v;
    }
    if (type === 'DFF') {
      gate.reset = opts.reset === undefined ? undefined : net(opts.reset);
      gate.resetActive = opts.resetActive ?? 1;
      gate.resetValue = opts.resetValue ?? 0;
      gate.setup = opts.setup ?? 0;
      gate.hold = opts.hold ?? 0;
      if (gate.resetActive !== 0 && gate.resetActive !== 1) throw new TypeError('resetActive must be 0 or 1');
      if (gate.resetValue !== 0 && gate.resetValue !== 1) throw new TypeError('resetValue must be 0 or 1');
      if (!isNonNegInt(gate.setup) || !isNonNegInt(gate.hold)) throw new RangeError('setup and hold must be integers >= 0');
    }
    gates.push(gate);
    return gate;
  }

  const multi = (type) => (out, ins, opts) => add(type, out, ins, opts);
  return {
    nets,
    gates,
    net,
    add,
    not: (out, a, opts) => add('NOT', out, [a], opts),
    buf: (out, a, opts) => add('BUF', out, [a], opts),
    and: multi('AND'),
    or: multi('OR'),
    nand: multi('NAND'),
    nor: multi('NOR'),
    xor: multi('XOR'),
    xnor: multi('XNOR'),
    /** Tri-state buffer: out = data when en=1, else 'Z'. */
    tribuf: (out, data, en, opts) => add('TRI', out, [data, en], opts),
    /** 2:1 mux: out = sel ? d1 : d0. */
    mux2: (out, sel, d0, d1, opts) => add('MUX', out, [sel, d0, d1], opts),
    /**
     * Positive-edge D flip-flop. Options: delay (clock-to-Q), reset (net name), resetActive (1),
     * resetValue (0), setup (0), hold (0).
     */
    dff: (q, d, clk, opts) => add('DFF', q, [d, clk], opts),
    /** Level-sensitive D latch, transparent while en = 1. */
    latch: (q, d, en, opts) => add('LATCH', q, [d, en], opts),
    /** Constant driver. */
    const: (out, value, opts) => add('CONST', out, [], { ...opts, value }),
  };
}

/** Net names for an N-bit bus, least-significant bit first: bus('a', 4) -> a[0] ... a[3]. */
export function bus(name, n) {
  return Array.from({ length: n }, (_, i) => `${name}[${i}]`);
}

/** Iterative Tarjan SCC over adjacency lists; returns SCCs that contain a cycle. */
function cyclicComponents(adj) {
  const n = adj.length;
  const index = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  const onStack = new Uint8Array(n);
  const stack = [];
  const result = [];
  let counter = 0;
  for (let s = 0; s < n; s++) {
    if (index[s] !== -1) continue;
    const cs = [s];
    const ci = [0];
    index[s] = low[s] = counter++;
    stack.push(s);
    onStack[s] = 1;
    while (cs.length) {
      const top = cs.length - 1;
      const v = cs[top];
      if (ci[top] < adj[v].length) {
        const w = adj[v][ci[top]++];
        if (index[w] === -1) {
          index[w] = low[w] = counter++;
          stack.push(w);
          onStack[w] = 1;
          cs.push(w);
          ci.push(0);
        } else if (onStack[w]) {
          low[v] = Math.min(low[v], index[w]);
        }
      } else {
        if (low[v] === index[v]) {
          const comp = [];
          let w;
          do { w = stack.pop(); onStack[w] = 0; comp.push(w); } while (w !== v);
          if (comp.length > 1 || adj[v].includes(v)) result.push(comp);
        }
        cs.pop();
        ci.pop();
        if (cs.length) {
          const p = cs[cs.length - 1];
          low[p] = Math.min(low[p], low[v]);
        }
      }
    }
  }
  return result;
}

/**
 * Structural combinational feedback loops (lists of net names). Flip-flops and latches break
 * a loop; an SR latch made of NOR gates IS reported (it is a loop, even though intended).
 */
export function findCombinationalLoops(netlist) {
  const index = new Map(netlist.nets.map((n, i) => [n, i]));
  const adj = netlist.nets.map(() => []);
  for (const g of netlist.gates) {
    if (!COMBINATIONAL.has(g.type)) continue;
    const o = index.get(g.out);
    for (const i of g.ins) adj[index.get(i)].push(o);
  }
  return cyclicComponents(adj).map((comp) => comp.map((i) => netlist.nets[i]));
}

// ---------------------------------------------------------------------------------------------
// Simulator
// ---------------------------------------------------------------------------------------------

/**
 * createSim(netlist, { record = true | false | [netNames], delayModel = 'inertial' | 'transport' })
 *
 * Returns { now, set, setBus, get, getBus, schedule, clock, stopClock, step, run, settle,
 *           waveform, waveforms, violations, loops }.
 */
export function createSim(netlist, options = {}) {
  const delayModel = options.delayModel ?? 'inertial';
  if (delayModel !== 'inertial' && delayModel !== 'transport') throw new Error(`Unknown delayModel ${delayModel}`);
  const inertial = delayModel === 'inertial';

  const netNames = netlist.nets.slice();
  const nNets = netNames.length;
  const netIndex = new Map(netNames.map((n, i) => [n, i]));
  const netId = (name) => {
    const i = netIndex.get(name);
    if (i === undefined) throw new Error(`Unknown net "${name}"`);
    return i;
  };

  // ---- gate tables (typed by index) ----
  const gType = [];
  const gOut = [];
  const gIns = [];
  const gDelay = [];
  const gx = []; // per-gate extra state (flip-flops)
  const out = []; // current driver output
  const proj = []; // driver output once all pending events have applied
  const pend = []; // pending event (inertial model)
  const st = []; // latch state
  const drivers = Array.from({ length: nNets }, () => []);
  const fanout = Array.from({ length: nNets }, () => []);
  let maxArity = 3;

  for (const g of netlist.gates) {
    const id = gType.length;
    const o = netId(g.out);
    const ins = g.ins.map(netId);
    gType.push(T[g.type]);
    gOut.push(o);
    gIns.push(ins);
    gDelay.push(g.delay);
    maxArity = Math.max(maxArity, ins.length);
    drivers[o].push(id);
    let init = g.init ?? VX;
    if (g.type === 'TRI') init = g.init ?? VZ;
    if (g.type === 'CONST') init = g.value;
    out.push(init);
    st.push(g.type === 'LATCH' ? (g.init ?? VX) : VX);
    pend.push(null);
    let sens = ins;
    if (g.type === 'DFF') {
      const [d, clk] = ins;
      const rst = g.reset === undefined ? -1 : netId(g.reset);
      gx.push({
        d, clk, rst, rstActive: g.resetActive, rstTo: g.resetValue, setup: g.setup, hold: g.hold,
        name: g.name, prevClk: VX, lastEdge: -1, vEdge: -2, vD: -2,
      });
      sens = [clk];
      if (rst >= 0) sens.push(rst);
      if (g.setup > 0 || g.hold > 0) sens.push(d);
    } else {
      gx.push(null);
    }
    if (g.type !== 'CONST') for (const s of new Set(sens)) fanout[s].push(id);
  }
  const nUserGates = gType.length;

  // Undriven nets are inputs: give each an external driver, initially X.
  const extOf = new Int32Array(nNets).fill(-1);
  for (let n = 0; n < nNets; n++) {
    if (drivers[n].length) continue;
    const id = gType.length;
    extOf[n] = id;
    gType.push(T.EXT);
    gOut.push(n);
    gIns.push([]);
    gDelay.push(0);
    gx.push(null);
    out.push(VX);
    st.push(VX);
    pend.push(null);
    drivers[n].push(id);
  }
  const nGates = gType.length;
  for (let g = 0; g < nGates; g++) proj.push(out[g]);

  // ---- net state ----
  const val = new Uint8Array(nNets);
  const chAt = new Int32Array(nNets).fill(-1); // time of the most recent value change
  function resolve(n) {
    const ds = drivers[n];
    let r = VZ;
    for (let i = 0; i < ds.length; i++) {
      const v = out[ds[i]];
      if (v === VZ) continue;
      if (r === VZ) r = v;
      else if (r !== v) r = VX;
    }
    return r;
  }
  for (let n = 0; n < nNets; n++) val[n] = resolve(n);
  for (let g = 0; g < nUserGates; g++) if (gType[g] === T.DFF) gx[g].prevClk = val[gx[g].clk];

  // ---- recording ----
  const wave = new Array(nNets).fill(null);
  const rec = options.record ?? true;
  if (rec === true) for (let n = 0; n < nNets; n++) wave[n] = [{ time: 0, value: SYM[val[n]] }];
  else if (Array.isArray(rec)) for (const name of rec) { const n = netId(name); wave[n] = [{ time: 0, value: SYM[val[n]] }]; }

  // ---- time wheel: buckets keyed by time, plus a min-heap of distinct times ----
  const buckets = new Map();
  const heap = [];
  function heapPush(t) {
    let i = heap.length;
    heap.push(t);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p] <= t) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = t;
  }
  function heapPop() {
    const top = heap[0];
    const last = heap.pop();
    const n = heap.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && heap[c + 1] < heap[c]) c++;
        if (heap[c] >= last) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  }

  let now = 0;
  let active = 0; // live non-clock events (what settle() waits for)
  let lastChange = 0;
  const violations = [];
  const dirty = [];
  const isDirty = new Uint8Array(nGates);
  const scratch = new Uint8Array(maxArity);
  const ring = new Int32Array(32);
  let ringPos = 0;

  function pushEvent(t, ev) {
    let b = buckets.get(t);
    if (!b) { b = { evs: [], live: 0 }; buckets.set(t, b); heapPush(t); }
    ev.b = b;
    ev.dead = false;
    b.evs.push(ev);
    b.live++;
    if (ev.kind !== 2) active++;
  }
  function cancel(ev) {
    ev.dead = true;
    ev.b.live--;
    if (ev.kind !== 2) active--;
  }
  function nextTime() {
    while (heap.length) {
      const t = heap[0];
      if (buckets.get(t).live > 0) return t;
      heapPop();
      buckets.delete(t);
    }
    return Infinity;
  }

  /** Schedule driver `g` to take value `v` at time `t` (t = now + gate delay). */
  function schedule(g, v, t) {
    if (inertial) {
      const p = pend[g];
      if (p) {
        if (p.val === v) return;
        cancel(p);
        pend[g] = null;
        if (v === out[g]) { proj[g] = v; return; } // pulse shorter than the delay: swallowed
      } else if (v === out[g]) return;
      const ev = { kind: 0, g, val: v };
      pend[g] = ev;
      proj[g] = v;
      pushEvent(t, ev);
    } else {
      if (v === proj[g]) return;
      proj[g] = v;
      pushEvent(t, { kind: 0, g, val: v });
    }
  }

  // ---- flip-flop and latch behaviour ----
  function classify(f, tD, tEdge) {
    if (tD < 0) return null;
    const dt = tD - tEdge;
    if (dt < 0) return f.setup > 0 && -dt < f.setup ? 'setup' : null;
    if (dt === 0) return f.setup > 0 ? 'setup' : f.hold > 0 ? 'hold' : null;
    return dt < f.hold ? 'hold' : null;
  }
  function violate(f, kind, edgeTime, dTime) {
    f.vEdge = edgeTime;
    f.vD = dTime;
    violations.push({
      time: now, kind, element: f.name, clk: netNames[f.clk], d: netNames[f.d], edgeTime, dTime,
    });
  }

  function evalDff(g) {
    const f = gx[g];
    const clk = val[f.clk];
    const prev = f.prevClk;
    f.prevClk = clk;
    const t = now + gDelay[g];
    const edge = prev === 0 && clk === 1 ? 1 : (prev === 0 && clk > 1) || (prev > 1 && clk === 1) ? 2 : 0;
    let rs = 0; // reset: 0 inactive, 1 active, 2 unknown
    if (f.rst >= 0) {
      const r = val[f.rst];
      rs = r === f.rstActive ? 1 : r > 1 ? 2 : 0;
    }
    if (rs === 1) { schedule(g, f.rstTo, t); return; }
    const dv = norm(val[f.d]);
    if (edge === 1) f.lastEdge = now;
    let target;
    if (rs === 0) {
      if (edge === 1) {
        target = dv;
        const kind = classify(f, chAt[f.d], now);
        if (kind) { violate(f, kind, now, chAt[f.d]); target = VX; }
      } else if (edge === 2) {
        target = proj[g] === dv && dv < 2 ? dv : VX;
      } else {
        // No clock activity: a late change of D may violate hold for the previous edge.
        if (f.lastEdge >= 0 && chAt[f.d] === now) {
          const kind = classify(f, now, f.lastEdge);
          if (kind && !(f.vEdge === f.lastEdge && f.vD === now)) {
            violate(f, kind, f.lastEdge, now);
            schedule(g, VX, t);
          }
        }
        return;
      }
    } else {
      // Reset is unknown: Q is either the reset value or what the clock would give.
      const c = f.rstTo;
      const keeps = edge === 0 ? proj[g] === c : edge === 1 ? dv === c : proj[g] === c && dv === c;
      target = keeps ? c : VX;
    }
    schedule(g, target, t);
  }

  function evalLatch(g) {
    const ins = gIns[g];
    const en = val[ins[1]];
    const d = norm(val[ins[0]]);
    let s = st[g];
    if (en === 1) s = d;
    else if (en !== 0) s = s === d && d < 2 ? s : VX;
    st[g] = s;
    schedule(g, s, now + gDelay[g]);
  }

  function evalGate(g) {
    const type = gType[g];
    if (type === T.DFF) { evalDff(g); return; }
    if (type === T.LATCH) { evalLatch(g); return; }
    const ins = gIns[g];
    const n = ins.length;
    for (let i = 0; i < n; i++) scratch[i] = val[ins[i]];
    schedule(g, combine(type, scratch, n), now + gDelay[g]);
  }

  function flush() {
    const n = dirty.length;
    for (let i = 0; i < n; i++) isDirty[dirty[i]] = 0;
    // evaluating only schedules events, so `dirty` cannot grow while we iterate
    const list = dirty.slice(0, n);
    dirty.length = 0;
    for (let i = 0; i < n; i++) evalGate(list[i]);
  }

  /** Re-resolve net n after a driver changed; record it and wake its fan-out. */
  function commit(n) {
    const v = resolve(n);
    if (v === val[n]) return;
    val[n] = v;
    chAt[n] = now;
    lastChange = now;
    ring[ringPos++ & 31] = n;
    const w = wave[n];
    if (w) {
      const last = w[w.length - 1];
      if (last.time === now) {
        last.value = SYM[v];
        if (w.length > 1 && w[w.length - 2].value === last.value) w.pop();
      } else {
        w.push({ time: now, value: SYM[v] });
      }
    }
    const fo = fanout[n];
    for (let i = 0; i < fo.length; i++) {
      const g = fo[i];
      if (!isDirty[g]) { isDirty[g] = 1; dirty.push(g); }
    }
  }

  const clocks = new Map(); // net index -> clock record

  function processSlot(t) {
    heapPop();
    const b = buckets.get(t);
    buckets.delete(t);
    now = t;
    let count = 0;
    const touched = [];
    for (const ev of b.evs) {
      if (ev.dead) continue;
      count++;
      if (ev.kind === 2) {
        const c = ev.c;
        c.level ^= 1;
        out[c.g] = c.level;
        touched.push(gOut[c.g]);
        scheduleClock(c, t + c.half);
      } else {
        active--;
        if (ev.kind === 0 && pend[ev.g] === ev) pend[ev.g] = null;
        out[ev.g] = ev.val;
        touched.push(gOut[ev.g]);
      }
    }
    for (const n of touched) commit(n);
    flush();
    return count;
  }

  function scheduleClock(c, t) {
    const ev = { kind: 2, c };
    c.ev = ev;
    pushEvent(t, ev);
  }

  // ---- public API ----
  const checkTime = (t) => {
    if (!Number.isInteger(t) || t < 0) throw new RangeError(`time must be a non-negative integer, got ${t}`);
  };

  function set(name, value) {
    const n = netId(name);
    const g = extOf[n];
    if (g < 0) throw new Error(`Net "${name}" is driven by a gate; only undriven input nets can be set`);
    if (clocks.has(n) && !clocks.get(n).stopped) throw new Error(`Net "${name}" is driven by a clock; call stopClock first`);
    out[g] = toInternal(value);
    commit(n);
  }

  function setBus(names, value) {
    const bits = BigInt.asUintN(names.length, BigInt(value));
    for (let i = 0; i < names.length; i++) set(names[i], Number((bits >> BigInt(i)) & 1n));
  }

  function get(name) {
    return SYM[val[netId(name)]];
  }

  /** Integer value of a bus (LSB first), or null if any bit is X/Z. BigInt when wider than 52 bits. */
  function getBus(names) {
    let r = 0n;
    for (let i = 0; i < names.length; i++) {
      const v = val[netId(names[i])];
      if (v > 1) return null;
      if (v === 1) r |= 1n << BigInt(i);
    }
    return names.length > 52 ? r : Number(r);
  }

  /** Apply an input change at a future time (or now). */
  function scheduleSet(name, value, time) {
    checkTime(time);
    if (time < now) throw new RangeError(`Cannot schedule in the past (now = ${now})`);
    if (time === now) { set(name, value); return; }
    const n = netId(name);
    const g = extOf[n];
    if (g < 0) throw new Error(`Net "${name}" is driven by a gate; only undriven input nets can be set`);
    pushEvent(time, { kind: 1, g, val: toInternal(value) });
  }

  /**
   * Drive an input net with a clock. `period` must be an even integer. The net is set to
   * `initial` (0) now; the first toggle comes `firstEdge` units later (default period/2).
   */
  function clock(name, { period, firstEdge, initial = 0 } = {}) {
    if (!Number.isInteger(period) || period < 2 || period % 2) throw new RangeError('clock period must be an even integer >= 2');
    const n = netId(name);
    const first = firstEdge ?? period / 2;
    if (!Number.isInteger(first) || first < 1) throw new RangeError('firstEdge must be an integer >= 1');
    if (clocks.has(n) && !clocks.get(n).stopped) throw new Error(`Net "${name}" already has a clock`);
    clocks.delete(n);
    set(name, initial);
    const c = { g: extOf[n], half: period / 2, level: initial ? 1 : 0, stopped: false, ev: null };
    clocks.set(n, c);
    scheduleClock(c, now + first);
  }

  function stopClock(name) {
    const c = clocks.get(netId(name));
    if (!c || c.stopped) return;
    c.stopped = true;
    if (c.ev && !c.ev.dead) cancel(c.ev);
  }

  /** Advance to the next event time and process it. Returns that time, or null if no events. */
  function step() {
    flush();
    const t = nextTime();
    if (t === Infinity) return null;
    processSlot(t);
    return t;
  }

  /** Process every event up to and including `until`, then set now = until. */
  function run(until) {
    checkTime(until);
    if (until < now) throw new RangeError(`Cannot run backwards (now = ${now}, until = ${until})`);
    flush();
    for (let t = nextTime(); t <= until; t = nextTime()) processSlot(t);
    now = until;
  }

  const loops = findCombinationalLoops(netlist);
  const loopIdx = loops.map((l) => l.map(netId));

  /**
   * Run until no events are pending (running clocks are ignored for this purpose, but their
   * edges are processed while real activity remains). Never hangs: after `maxEvents` events
   * (default max(10000, 200 x gates)) or `maxTime` simulated units it stops and reports an
   * oscillation.
   *
   * Returns { ok, settled, oscillation, oscillating, unresolvedLoops, time, events }.
   *  - settled: the event queue drained.
   *  - oscillation / oscillating: the guard tripped; names of nets that were still toggling.
   *  - unresolvedLoops: feedback loops whose nets are X/Z (or oscillating); a NOT gate fed from
   *    itself starting at X ends up here.
   *  - ok: settled && no oscillation && no unresolved loops.
   */
  function settle({ maxEvents, maxTime } = {}) {
    const limit = maxEvents ?? Math.max(10000, nUserGates * 200);
    const t0 = now;
    let events = 0;
    let oscillation = false;
    flush();
    while (active > 0) {
      const t = nextTime();
      if (t === Infinity) break;
      if (events >= limit || (maxTime !== undefined && t - t0 > maxTime)) { oscillation = true; break; }
      events += processSlot(t);
    }
    const oscillating = [];
    if (oscillation) {
      const seen = new Set();
      for (let i = 0; i < Math.min(32, ringPos); i++) seen.add(ring[i]);
      for (const n of seen) oscillating.push(netNames[n]);
    }
    const osc = new Set(oscillating);
    const unresolvedLoops = loops.filter((l, i) => (oscillation ? l.some((n) => osc.has(n)) : loopIdx[i].some((n) => val[n] > 1)));
    const settled = active === 0 && !oscillation;
    return {
      ok: settled && unresolvedLoops.length === 0,
      settled,
      oscillation,
      oscillating,
      unresolvedLoops,
      time: now,
      events,
    };
  }

  function waveform(name) {
    const w = wave[netId(name)];
    if (!w) throw new Error(`Net "${name}" is not being recorded`);
    return w.map((e) => ({ time: e.time, value: e.value }));
  }

  function waveforms() {
    const res = {};
    for (let n = 0; n < nNets; n++) if (wave[n]) res[netNames[n]] = waveform(netNames[n]);
    return res;
  }

  // Power-up: evaluate every gate once at time 0.
  for (let g = 0; g < nUserGates; g++) {
    if (gType[g] !== T.CONST) { isDirty[g] = 1; dirty.push(g); }
  }
  flush();

  return {
    get now() { return now; },
    get lastChange() { return lastChange; },
    /** Setup/hold violations: { time, kind, element, clk, d, edgeTime, dTime }. */
    get violations() { return violations; },
    /** Structural combinational feedback loops (lists of net names). */
    get loops() { return loops; },
    set,
    setBus,
    get,
    getBus,
    schedule: scheduleSet,
    clock,
    stopClock,
    step,
    run,
    settle,
    waveform,
    waveforms,
  };
}

// ---------------------------------------------------------------------------------------------
// Builders: each adds gates to a netlist. Options: { delay, prefix } (prefix names internal nets).
// ---------------------------------------------------------------------------------------------

const gateOpts = (o) => (o.delay === undefined ? {} : { delay: o.delay });

/** sum = a XOR b, carry = a AND b. */
export function halfAdder(nl, a, b, sum, carry, o = {}) {
  nl.xor(sum, [a, b], gateOpts(o));
  nl.and(carry, [a, b], gateOpts(o));
}

/** Two half adders and an OR: 5 gates. cin -> cout passes through an AND and an OR (2 gate delays). */
export function fullAdder(nl, a, b, cin, sum, cout, o = {}) {
  const p = o.prefix ?? `${sum}.fa`;
  const g = gateOpts(o);
  nl.xor(`${p}.x`, [a, b], g);
  nl.xor(sum, [`${p}.x`, cin], g);
  nl.and(`${p}.g`, [a, b], g);
  nl.and(`${p}.p`, [`${p}.x`, cin], g);
  nl.or(cout, [`${p}.g`, `${p}.p`], g);
}

/** N-bit ripple-carry adder; a, b, sum are arrays of net names (LSB first). */
export function rippleAdder(nl, a, b, cin, sum, cout, o = {}) {
  const n = a.length;
  if (b.length !== n || sum.length !== n) throw new Error('rippleAdder: a, b and sum must have equal width');
  const p = o.prefix ?? `${cout}.rca`;
  let carry = cin;
  for (let i = 0; i < n; i++) {
    const next = i === n - 1 ? cout : `${p}.c${i + 1}`;
    fullAdder(nl, a[i], b[i], carry, sum[i], next, { ...o, prefix: `${p}.b${i}` });
    carry = next;
  }
}

/** 2^N:1 multiplexer as a tree of 2:1 muxes. sel is LSB first; inputs.length must be 2^sel.length. */
export function muxN(nl, inputs, sel, out, o = {}) {
  const n = sel.length;
  if (n < 1 || inputs.length !== 2 ** n) throw new Error(`muxN: need ${2 ** n} inputs for ${n} select bits`);
  const p = o.prefix ?? `${out}.mux`;
  let level = inputs;
  for (let k = 0; k < n; k++) {
    const next = [];
    for (let j = 0; j < level.length / 2; j++) {
      const y = k === n - 1 ? out : `${p}.l${k}_${j}`;
      nl.mux2(y, sel[k], level[2 * j], level[2 * j + 1], gateOpts(o));
      next.push(y);
    }
    level = next;
  }
}

/**
 * N-bit register of D flip-flops. Options: delay, reset, resetActive, setup, hold (passed to each
 * flip-flop) and enable (net: when 0 the register holds, built with a mux in front of D).
 */
export function register(nl, d, q, clk, o = {}) {
  if (d.length !== q.length) throw new Error('register: d and q must have equal width');
  const p = o.prefix ?? `${q[0]}.reg`;
  const ff = {};
  for (const k of ['delay', 'reset', 'resetActive', 'resetValue', 'setup', 'hold']) if (o[k] !== undefined) ff[k] = o[k];
  for (let i = 0; i < d.length; i++) {
    let din = d[i];
    if (o.enable) {
      din = `${p}.d${i}`;
      nl.mux2(din, o.enable, q[i], d[i], gateOpts(o));
    }
    nl.dff(q[i], din, clk, ff);
  }
}

/**
 * N-bit synchronous up counter (wraps to 0). Needs `reset` (async) in options to leave X.
 * Other options as register(), including enable.
 */
export function counter(nl, q, clk, o = {}) {
  const n = q.length;
  const p = o.prefix ?? `${q[0]}.ctr`;
  const d = Array.from({ length: n }, (_, i) => `${p}.d${i}`);
  let carry = q[0]; // carry into bit 1
  nl.not(d[0], q[0], gateOpts(o));
  for (let i = 1; i < n; i++) {
    nl.xor(d[i], [q[i], carry], gateOpts(o));
    if (i < n - 1) {
      const next = `${p}.c${i + 1}`;
      nl.and(next, [carry, q[i]], gateOpts(o));
      carry = next;
    }
  }
  register(nl, d, q, clk, { ...o, prefix: `${p}.r` });
}

/**
 * SR latch from two cross-coupled NOR gates (active-high S and R).
 * Options: delay, or delayQ / delayQn for the two gates separately.
 */
export function srLatchNor(nl, s, r, q, qn, o = {}) {
  nl.nor(q, [r, qn], { delay: o.delayQ ?? o.delay });
  nl.nor(qn, [s, q], { delay: o.delayQn ?? o.delay });
}
