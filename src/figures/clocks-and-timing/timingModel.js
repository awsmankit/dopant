// Data and maths for the "Clocks and timing" lesson figures. All times in ns, frequencies in MHz.
// Every default number is the chapter's own (src/content/clocks-and-timing.md).
// Skew = capture clock arrival minus launch clock arrival, the chapter's sign convention.

const r = (x) => Math.round(x * 1e9) / 1e9;

/** The worked example: tcq 0.35, setup 0.10, a 0.05 margin for clock imperfections, three gates. */
export const WORKED = { tcq: 0.35, setup: 0.1, margin: 0.05, gates: [0.2, 0.25, 0.3] };

/** Fastest clock for one register-to-register path: T_min = tcq + logic + setup + margin − skew. */
export function minPeriod({ tcq, logic, setup, margin = 0, skew = 0 }) {
  return r(tcq + logic + setup + margin - skew);
}

/** Maximum frequency in MHz for a period in ns: f = 1 ÷ T. */
export const fmaxMHz = (periodNs) => 1000 / periodNs;

/**
 * Setup check at clock period T. Arrival = when the new data reaches the capture flip-flop.
 * Required = the latest moment it may arrive. Slack = required − arrival; negative is a violation.
 */
export function setupSlack({ period, tcq, logic, setup, margin = 0, skew = 0 }) {
  const arrival = r(tcq + logic);
  const required = r(period + skew - margin - setup);
  return { arrival, required, slack: r(required - arrival) };
}

/** The chapter's four paths, all with the worked example's flip-flops, checked at T = 1.6 ns. */
export const PATHS = [
  { name: 'A to B', gates: 3, logic: 0.75 },
  { name: 'C to D', gates: 2, logic: 0.4 },
  { name: 'E to F', gates: 5, logic: 1.0 },
  { name: 'G to H', gates: 4, logic: 0.9 },
];
export const PATHS_PERIOD = 1.6;

/** Slack of every path at one period, the critical path (smallest slack) and the clock it allows. */
export function pathReport(paths, period, ff = WORKED) {
  const rows = paths.map((p) => ({ ...p, ...setupSlack({ period, tcq: ff.tcq, logic: p.logic, setup: ff.setup, margin: ff.margin }) }));
  let critical = 0;
  rows.forEach((row, i) => {
    if (row.slack < rows[critical].slack) critical = i;
  });
  const limit = minPeriod({ tcq: ff.tcq, logic: rows[critical].logic, setup: ff.setup, margin: ff.margin });
  return { rows, critical, minPeriod: limit, fmaxMHz: fmaxMHz(limit) };
}

/** The chapter's hold example: a near-direct path between two flip-flops. */
export const HOLD = { tcqMin: 0.25, logicMin: 0.05, hold: 0.04, skew: 0.1 };

/**
 * Hold check at one clock edge: the new data must not reach the capture flip-flop before its own
 * (skewed) edge plus the hold time. tcq,min + logic,min ≥ th + skew. The clock period is not an input.
 */
export function holdSlack({ tcqMin, logicMin, hold, skew }) {
  const arrival = r(tcqMin + logicMin);
  const required = r(hold + skew);
  return { arrival, required, slack: r(arrival - required) };
}

/** The chapter's pipelining example: 4.0 ns of logic, 0.5 ns of overhead per stage. */
export const PIPE = { logic: 4.0, overhead: 0.5 };

/**
 * Cut a path of `logic` ns with registers at the positions in `cuts` (ns from the start). Each stage
 * pays the overhead again, the longest stage sets the period, and a result takes k periods to emerge.
 */
export function pipeline(cuts, { logic, overhead } = PIPE) {
  const pts = [0, ...[...cuts].sort((a, b) => a - b), logic];
  const stages = [];
  for (let i = 1; i < pts.length; i++) stages.push(r(pts[i] - pts[i - 1]));
  const longest = stages.indexOf(Math.max(...stages));
  const period = r(stages[longest] + overhead);
  const k = stages.length;
  return { stages, longest, k, period, fMHz: fmaxMHz(period), latency: r(k * period) };
}

/** Register positions that split the path into k equal stages. */
export function evenCuts(k, logic = PIPE.logic) {
  return Array.from({ length: k - 1 }, (_, i) => r(((i + 1) * logic) / k));
}

/** Add one register in the middle of the longest stage (the place that helps most). */
export function cutLongest(cuts, logic = PIPE.logic, step = 0.05) {
  const pts = [0, ...[...cuts].sort((a, b) => a - b), logic];
  let best = 1;
  for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > pts[best] - pts[best - 1] + 1e-9) best = i;
  const mid = Math.round((pts[best - 1] + pts[best]) / 2 / step) * step;
  return [...cuts, r(mid)].sort((a, b) => a - b);
}

/**
 * Two-flip-flop synchroniser, idealised. The receiving clock has rising edges at 0, T, 2T, ...
 * The input rises at tIn. If tIn falls inside the vulnerable window around an edge
 * (edge − before .. edge + after), the first flip-flop goes metastable at that edge and resolves to
 * `resolvesTo` before the next edge. Otherwise it captures 1 at the first edge after tIn.
 * The second flip-flop copies the first one edge later, so its output is always a clean step.
 */
export function synchroniser({ tIn, period, tcq, before, after, resolvesTo = 1, settle }) {
  const k0 = Math.ceil(r(tIn / period)); // the first edge at or after the input
  const firstAfter = Math.floor(r(tIn / period)) + 1; // the first edge strictly after the input
  const near = [k0 - 1, k0].find((k) => k >= 0 && tIn >= r(k * period - before) && tIn <= r(k * period + after));
  let res;
  if (near !== undefined) {
    const e = near * period;
    const clean = resolvesTo === 1 ? near : near + 1; // the edge after which FF1 holds a clean 1
    res = {
      metastable: true,
      metaEdge: near,
      metaFrom: r(e + tcq),
      metaUntil: r(e + settle),
      ff1Rise: resolvesTo === 1 ? r(e + settle) : r((near + 1) * period + tcq),
      ff2Edge: clean + 1,
    };
  } else {
    res = { metastable: false, ff1Edge: k0, ff1Rise: r(k0 * period + tcq), ff2Edge: k0 + 1 };
  }
  res.ff2Rise = r(res.ff2Edge * period + tcq);
  res.edgesAfterInput = res.ff2Edge - firstAfter + 1; // which receiving edge, counted from the input, makes the output rise
  return res;
}

export const SYNC = {
  period: 1.0, // the chapter's 1 GHz receiving clock
  tcq: 0.1, // the chapter's assumed 0.10 ns clock-to-Q
  before: 0.08, // vulnerable window, drawn far wider than the real 20 ps so it can be hit by hand
  after: 0.04,
  settle: 0.45, // when the drawn metastable flip-flop settles (illustrative, inside one period)
};

/** Binary to Gray code: neighbouring values differ in exactly one bit. */
export const toGray = (b) => b ^ (b >> 1);
