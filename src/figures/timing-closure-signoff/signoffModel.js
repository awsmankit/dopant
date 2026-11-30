// Data and maths for "Timing closure, power integrity and signoff". All times in picoseconds.
// Every default number is the chapter's own constructed example (src/content/timing-closure-signoff.md):
// invented round values that show the arithmetic, not data from any real process.

const r = (x) => Math.round(x * 1e6) / 1e6;
const sum = (xs) => r(xs.reduce((a, b) => a + b, 0));

// ---------------------------------------------------------------------------------------------
// 1. Static timing analysis on a small netlist: arrival = latest input arrival + own delay.

/** A toy netlist: three launch flip-flops, six gates, two capture flip-flops. Delays in ps. */
export const GRAPH = {
  period: 1000,
  clkToQ: 200,
  setup: 70,
  starts: ['A', 'B', 'C'],
  ends: ['X', 'Y'],
  gates: [
    { id: 'g1', delay: 120, ins: ['A', 'B'] },
    { id: 'g2', delay: 180, ins: ['B'] },
    { id: 'g3', delay: 150, ins: ['C'] },
    { id: 'g4', delay: 200, ins: ['g1', 'g2'] },
    { id: 'g5', delay: 120, ins: ['g2', 'g3'] },
    { id: 'g6', delay: 160, ins: ['g4', 'g5'] },
  ],
  endIns: { X: ['g6'], Y: ['g5'] },
};

/** Delays a learner can cycle a gate through (ps). */
export const GATE_STEPS = [80, 120, 160, 200, 240, 280];

/**
 * One forward pass in netlist order. Each start flip-flop's output arrives at clkToQ; each gate's
 * output at (latest input) + its delay. Records which input was latest, so the worst path can be traced.
 */
export function propagate(graph, delays = {}) {
  const at = {};
  const from = {};
  for (const s of graph.starts) at[s] = graph.clkToQ;
  for (const g of graph.gates) {
    const d = delays[g.id] ?? g.delay;
    let best = g.ins[0];
    for (const i of g.ins) if (at[i] > at[best]) best = i;
    at[g.id] = r(at[best] + d);
    from[g.id] = best;
  }
  const required = r(graph.period - graph.setup);
  const ends = graph.ends.map((e) => {
    const ins = graph.endIns[e];
    let best = ins[0];
    for (const i of ins) if (at[i] > at[best]) best = i;
    const path = [best];
    while (from[path[0]]) path.unshift(from[path[0]]);
    return { id: e, arrival: at[best], required, slack: r(required - at[best]), path };
  });
  return { at, from, ends };
}

/** Count every start-to-end path (what a path-by-path check would have to walk). */
export function countPaths(graph) {
  const n = {};
  for (const s of graph.starts) n[s] = 1;
  for (const g of graph.gates) n[g.id] = g.ins.reduce((a, i) => a + n[i], 0);
  return graph.ends.reduce((a, e) => a + graph.endIns[e].reduce((b, i) => b + n[i], 0), 0);
}

// ---------------------------------------------------------------------------------------------
// 2. Setup and hold slack on one register-to-register path.

/**
 * Setup: the data must arrive before the next capture edge.
 * arrival = launch clock latency + clock-to-Q + logic + wire
 * required = period + capture clock latency − uncertainty − setup time + CRPR credit
 */
export function setupCheck({ period, launch, clkToQ, logic, wire = 0, capture, uncertainty, setup, crpr = 0 }) {
  const arrival = r(launch + clkToQ + logic + wire);
  const required = r(period + capture - uncertainty - setup + crpr);
  return { arrival, required, slack: r(required - arrival) };
}

/**
 * Hold: the new data must not arrive before the capture flip-flop has kept the old value for its hold
 * time after the same clock edge. The period does not appear.
 * arrival = launch clock latency + clock-to-Q + shortest logic + wire
 * required = capture clock latency + hold time + hold uncertainty − CRPR credit
 */
export function holdCheck({ launch, clkToQ, logic, wire = 0, capture, hold, uncertainty, crpr = 0 }) {
  const arrival = r(launch + clkToQ + logic + wire);
  const required = r(capture + hold + uncertainty - crpr);
  return { arrival, required, slack: r(arrival - required) };
}

/** The lesson's path with nominal (un-derated) slow-corner delays and one short path for hold. */
export const NOMINAL = {
  period: 1000,
  launch: 400, // 300 ps shared trunk + 100 ps leaf
  capture: 440, // 300 ps shared trunk + 140 ps leaf
  clkToQ: 200,
  logicMax: 680, // 100 + 140 + 160 + 80 + 200
  logicMin: 30, // one buffer
  setup: 70,
  setupUnc: 50,
  hold: 20,
  holdUnc: 20,
};

/** Both checks on the nominal path, for any period, logic delay and capture clock latency. */
export function pathChecks({ period = NOMINAL.period, logic = NOMINAL.logicMax, capture = NOMINAL.capture } = {}) {
  const n = NOMINAL;
  const s = setupCheck({ period, launch: n.launch, clkToQ: n.clkToQ, logic, capture, uncertainty: n.setupUnc, setup: n.setup });
  const h = holdCheck({ launch: n.launch, clkToQ: n.clkToQ, logic: n.logicMin, capture, hold: n.hold, uncertainty: n.holdUnc });
  return { setup: s, hold: h, skew: r(capture - n.launch), minPeriod: r(period - s.slack) };
}

/** Frequency in MHz for a period in ps. */
export const mhz = (ps) => 1e6 / ps;

// ---------------------------------------------------------------------------------------------
// 3. Corners, on-chip variation (flat derates) and the common-path credit (CRPR).

export const DERATE = { late: 1.05, early: 0.95 };

/**
 * The chapter's two corners. Slow process at low voltage is where setup is checked; fast process at
 * high voltage is where hold is checked. Each has its own clock-tree delays: a shared trunk, then a
 * leaf to each flip-flop.
 */
export const CORNERS = {
  slow: {
    label: 'Slow process, low voltage',
    check: 'setup',
    period: 1000,
    trunk: 300,
    leafLaunch: 100,
    leafCapture: 140,
    clkToQ: 200,
    stages: [100, 140, 160, 80, 200],
    setup: 70,
    uncertainty: 50,
  },
  fast: {
    label: 'Fast process, high voltage',
    check: 'hold',
    trunk: 180,
    leafLaunch: 60,
    leafCapture: 140,
    clkToQ: 100,
    stages: [30],
    hold: 20,
    uncertainty: 20,
  },
};

/**
 * Run the corner's check. `ocv` applies the flat derates (setup: launch clock and data late, capture
 * clock early; hold: the reverse). `crpr` gives back the shared trunk's double counting:
 * trunk × (late − early). `trunk` moves the branch point while keeping each flip-flop's total latency.
 * `extraStages` adds nominal delays to the data path (fixes); `captureExtra` adds nominal delay to the
 * capture leaf (useful skew).
 */
export function cornerCheck(name, { ocv = true, crpr = true, trunk, stages, extraStages = [], captureExtra = 0, period } = {}) {
  const c = CORNERS[name];
  const launchTotal = c.trunk + c.leafLaunch;
  const captureTotal = c.trunk + c.leafCapture + captureExtra;
  const t = trunk ?? c.trunk;
  const late = ocv ? DERATE.late : 1;
  const early = ocv ? DERATE.early : 1;
  const [dataF, launchF, captureF] = c.check === 'setup' ? [late, late, early] : [early, early, late];
  const st = [...(stages ?? c.stages), ...extraStages].map((d) => r(d * dataF));
  const launch = r(launchTotal * launchF);
  const capture = r(captureTotal * captureF);
  const clkToQ = r(c.clkToQ * dataF);
  const credit = ocv && crpr ? r(t * (late - early)) : 0;
  const logic = sum(st);
  const res =
    c.check === 'setup'
      ? setupCheck({ period: period ?? c.period, launch, clkToQ, logic, capture, uncertainty: c.uncertainty, setup: c.setup, crpr: credit })
      : holdCheck({ launch, clkToQ, logic, capture, hold: c.hold, uncertainty: c.uncertainty, crpr: credit });
  return { ...res, check: c.check, launch, capture, clkToQ, stages: st, logic, crpr: credit, trunk: t, launchTotal, captureTotal };
}

// ---------------------------------------------------------------------------------------------
// 4. The timing report, built line by line from the same numbers.

const SETUP_CELLS = ['u1/Y (NAND2)', 'u2/Y (XOR2)', 'u3/Y (AOI21)', 'u4/Y (INV)', 'u5/Y (OAI22)'];
const EDGE = ['v', '^', 'v', '^', 'v'];

/**
 * Report rows in the order an OpenSTA-style `report_checks` prints them. Each row: delay, time,
 * edge mark, description, the term of the equation it is, and which half it belongs to.
 */
export function timingReport(name = 'slow', opts = {}) {
  const c = CORNERS[name];
  const k = cornerCheck(name, opts);
  const rows = [];
  let t = 0;
  const add = (delay, desc, term, half, edge = '') => {
    if (delay !== null) t = r(t + delay);
    rows.push({ delay, time: t, desc, term, half, edge });
  };
  add(0, 'clock clk (rise edge)', 'launchEdge', 'launch');
  add(k.launch, 'clock network delay (propagated)', 'launchLatency', 'launch');
  add(0, 'FF1/CK (DFF)', 'launchPin', 'launch', '^');
  add(k.clkToQ, 'FF1/Q (DFF)', 'clkToQ', 'launch', '^');
  const cells = c.check === 'setup' ? SETUP_CELLS : ['u9/Y (BUF)'];
  k.stages.forEach((d, i) => add(d, cells[i] ?? `u${i + 1}/Y`, 'logic', 'launch', c.check === 'setup' ? EDGE[i] : '^'));
  add(0, 'FF2/D (DFF)', 'endPin', 'launch', c.check === 'setup' ? 'v' : '^');
  const arrival = t;
  rows.push({ delay: null, time: arrival, desc: 'data arrival time', term: 'arrival', half: 'launch' });

  t = 0;
  if (c.check === 'setup') {
    add(c.period, 'clock clk (rise edge)', 'captureEdge', 'capture');
    add(k.capture, 'clock network delay (propagated)', 'captureLatency', 'capture');
    add(-c.uncertainty, 'clock uncertainty', 'uncertainty', 'capture');
    add(k.crpr, 'clock reconvergence pessimism', 'crpr', 'capture');
    add(0, 'FF2/CK (DFF)', 'capturePin', 'capture', '^');
    add(-c.setup, 'library setup time', 'setupTime', 'capture');
  } else {
    add(0, 'clock clk (rise edge)', 'captureEdge', 'capture');
    add(k.capture, 'clock network delay (propagated)', 'captureLatency', 'capture');
    add(c.uncertainty, 'clock uncertainty', 'uncertainty', 'capture');
    add(-k.crpr, 'clock reconvergence pessimism', 'crpr', 'capture');
    add(0, 'FF2/CK (DFF)', 'capturePin', 'capture', '^');
    add(c.hold, 'library hold time', 'holdTime', 'capture');
  }
  const required = t;
  rows.push({ delay: null, time: required, desc: 'data required time', term: 'required', half: 'capture' });
  const slack = c.check === 'setup' ? r(required - arrival) : r(arrival - required);
  rows.push({ delay: null, time: slack, desc: `slack (${slack >= 0 ? 'MET' : 'VIOLATED'})`, term: 'slack', half: 'slack' });
  return { rows, arrival, required, slack, check: c.check, pathType: c.check === 'setup' ? 'max' : 'min' };
}

// ---------------------------------------------------------------------------------------------
// 5. The closure loop: fixes applied to the failing pair (slow-corner setup, fast-corner hold).

export const FIXES = [
  { id: 'upsize', label: 'Upsize the slowest cell', kind: 'setup', cost: 'a little area and power' },
  { id: 'pipeline', label: 'Add a pipeline register', kind: 'setup', cost: 'one more clock cycle of latency' },
  { id: 'skew', label: 'Delay FF2’s clock by 20 ps', kind: 'both', cost: 'takes slack from hold and from the next stage' },
  { id: 'slowclock', label: 'Slow the clock to 1,016 ps', kind: 'setup', cost: '984 MHz instead of 1 GHz' },
  { id: 'holdcell', label: 'Add a 20 ps delay cell on the short path', kind: 'hold', cost: 'a little area; re-check that path’s setup' },
];

/** Slack after applying a set of fixes (by id). Pipelining cuts the long path after its third stage. */
export function applyFixes(ids = []) {
  const on = new Set(ids);
  const slowStages = [...CORNERS.slow.stages];
  if (on.has('upsize')) slowStages[4] = 180; // the 200 ps stage upsized to 180 ps nominal
  const captureExtra = on.has('skew') ? 20 : 0;
  const period = on.has('slowclock') ? 1016 : undefined;
  let setup;
  if (on.has('pipeline')) {
    // The new register is assumed to see the same clock latencies as FF1 (launch) and FF2 (capture).
    const a = cornerCheck('slow', { stages: slowStages.slice(0, 3), captureExtra, period });
    const b = cornerCheck('slow', { stages: slowStages.slice(3), captureExtra, period });
    setup = a.slack <= b.slack ? a : b;
  } else setup = cornerCheck('slow', { stages: slowStages, captureExtra, period });
  const hold = cornerCheck('fast', { extraStages: on.has('holdcell') ? [20] : [], captureExtra });
  return { setup: setup.slack, hold: hold.slack, signoff: setup.slack >= 0 && hold.slack >= 0 };
}

// ---------------------------------------------------------------------------------------------
// 6. IR drop (alpha-power delay model) and electromigration (Black's equation).

/** Illustrative alpha-power parameters from the chapter: V = 0.75 V, Vt = 0.30 V, alpha = 1.3. */
export const ALPHA = { vdd: 0.75, vt: 0.3, alpha: 1.3 };

/** Gate delay ∝ V / (V − Vt)^α (Sakurai and Newton, 1990). Returns delay relative to the nominal supply. */
export function delayFactor(v, { vdd, vt, alpha } = ALPHA) {
  const d = (x) => x / (x - vt) ** alpha;
  return d(v) / d(vdd);
}

/** Static IR drop for a current (A) through a resistance (Ω), and what it does to a path's delay. */
export function irDrop(current, resistance, pathPs = 700, p = ALPHA) {
  const drop = current * resistance; // volts
  const v = p.vdd - drop;
  const factor = delayFactor(v, p);
  return { dropMv: r(drop * 1000), percent: (drop / p.vdd) * 100, v, slowdown: (factor - 1) * 100, extraPs: pathPs * (factor - 1) };
}

export const BOLTZMANN_EV = 8.617e-5;

/** Black's equation MTF = A j^−n exp(Ea / kT), as a ratio against a reference current density and temperature. */
export function emLifeRatio({ jRatio = 1, tempC, refTempC = 105, n = 1.2, ea = 0.9 }) {
  const T = tempC + 273.15;
  const T0 = refTempC + 273.15;
  return jRatio ** -n * Math.exp((ea / BOLTZMANN_EV) * (1 / T - 1 / T0));
}

// ---------------------------------------------------------------------------------------------
// 7. The other signoff checks: which check catches which planted mistake.

export const CHECKS = [
  { id: 'sta', label: 'STA', name: 'Static timing, every corner and mode', asks: 'Does every path meet setup and hold in every scenario?' },
  { id: 'ir', label: 'IR drop', name: 'Power integrity', asks: 'Does every cell get enough supply voltage, on average and in bursts?' },
  { id: 'em', label: 'EM', name: 'Electromigration', asks: 'Does every wire carry less current than its lifetime limit?' },
  { id: 'drc', label: 'DRC', name: 'Design rule check', asks: 'Does every shape obey the foundry’s widths, spacings, density and antenna rules?' },
  { id: 'lvs', label: 'LVS', name: 'Layout versus schematic', asks: 'Does the circuit in the layout match the netlist, device for device and wire for wire?' },
  { id: 'erc', label: 'ERC', name: 'Electrical rule check', asks: 'Are there floating inputs, shorted supplies, or two outputs driving one wire?' },
  { id: 'lec', label: 'LEC', name: 'Logic equivalence check', asks: 'Does the final netlist still compute the same logic as the signed-off RTL?' },
  { id: 'esd', label: 'ESD', name: 'Reliability and ESD', asks: 'Is every pin protected against static discharge, and is latch-up prevented?' },
];

export const DEFECTS = [
  { id: 'spacing', label: 'Two wires closer than the spacing rule', caughtBy: ['drc'] },
  { id: 'open', label: 'A missing via leaves a net open', caughtBy: ['lvs'] },
  { id: 'antenna', label: 'A long wire touches only a gate during manufacture', caughtBy: ['drc'] },
  { id: 'floating', label: 'A gate input is left floating', caughtBy: ['erc'] },
  { id: 'eco', label: 'An ECO edit changed what the logic computes', caughtBy: ['lec'] },
  { id: 'hold', label: 'A short path fails hold at the fast corner', caughtBy: ['sta'] },
  { id: 'droop', label: 'A busy block sits far from the supply bumps', caughtBy: ['ir', 'sta'] },
  { id: 'thinwire', label: 'A thin supply strap carries too much current', caughtBy: ['em'] },
  { id: 'pad', label: 'An I/O pad has no discharge protection', caughtBy: ['esd'] },
];

/** For one planted defect: which checks fail. */
export function runChecks(defectId) {
  const d = DEFECTS.find((x) => x.id === defectId);
  return CHECKS.map((c) => ({ ...c, fails: !!d && d.caughtBy.includes(c.id) }));
}
