// Model for the timing-path-explorer figure: the setup and hold inequalities of "Clocks and timing".
// All times in ns. Skew = capture clock arrival minus launch clock arrival (the chapter's convention).

export const DEFAULTS = {
  period: 1.6,
  tcq: 0.35,
  gates: [0.18, 0.22, 0.25, 0.16, 0.19], // the E to F path of the static timing report
  setup: 0.1,
  uncertainty: 0.05,
  skew: 0,
  // the short path used for the hold check
  tcqMin: 0.25,
  logicMin: 0.05,
  hold: 0.04,
};

const r = (x) => Math.round(x * 1e9) / 1e9;
const sum = (a) => a.reduce((s, x) => s + x, 0);

/** Setup check of the launch -> gates -> capture path. */
export function setupCheck(p) {
  const logic = sum(p.gates);
  const arrival = r(p.tcq + logic);
  const required = r(p.period + p.skew - p.uncertainty - p.setup);
  const minPeriod = r(p.tcq + logic + p.setup + p.uncertainty - p.skew);
  return { logic: r(logic), arrival, required, slack: r(required - arrival), minPeriod, fmaxMHz: 1000 / minPeriod };
}

/** Hold check of the short path at the same edge: tcq,min + logic,min >= th + skew. */
export function holdCheck(p) {
  const arrival = r(p.tcqMin + p.logicMin);
  const required = r(p.hold + p.skew);
  return { arrival, required, slack: r(arrival - required) };
}

/**
 * Put one pipeline register after gate k (1..n-1). Stage 1 runs launch -> register (no skew between
 * them assumed), stage 2 runs register -> capture (keeps the capture skew). Each stage pays tcq, setup
 * and uncertainty again.
 */
export function pipelineStages(p, k) {
  const s1 = { ...p, gates: p.gates.slice(0, k), skew: 0 };
  const s2 = { ...p, gates: p.gates.slice(k) };
  const a = setupCheck(s1);
  const b = setupCheck(s2);
  const minPeriod = Math.max(a.minPeriod, b.minPeriod);
  return { k, stages: [a, b], minPeriod, fmaxMHz: 1000 / minPeriod };
}

/** The register position that gives the shortest period (ties go to the earlier position). */
export function bestSplit(p) {
  let best = null;
  for (let k = 1; k < p.gates.length; k++) {
    const s = pipelineStages(p, k);
    if (!best || s.minPeriod < best.minPeriod - 1e-12) best = s;
  }
  return best;
}
