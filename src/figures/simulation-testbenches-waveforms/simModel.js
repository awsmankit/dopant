// Model for the "Simulation, testbenches and reading waveforms" figures.
//
// It replays the chapter's testbench for detect1011 (the 1011 Mealy detector from the Verilog chapter)
// in plain JavaScript, with Verilog's four values 0, 1, X (unknown) and Z (not driven):
//   - clock: initial clk = 0; always #5 clk = ~clk;  (rising edges at 5, 15, 25 ... ns)
//   - reset: rst = 1 and x = 0 at time 0; rst falls at the second falling edge (20 ns)
//   - stimulus: one bit per falling edge from 20 ns (bit i at 20 + 10 i ns)
//   - DUT: state register (always_ff) plus next-state and output logic (always_comb)
//   - reference model: three-bit history; z_exp = !rst && ({hist, x} == 4'b1011)
//   - checker: at each rising edge with rst low, compare z with z_exp
// Every value the figures print comes from here, and simModel.test.js checks it against hand-worked
// values (the chapter's waveform table).

export const X = 'X';
export const Z = 'Z';

/** The directed pattern 12'b010110111011, first bit first. */
export const PATTERN = [0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1];
export const ZEROS = PATTERN.map(() => 0);

/** State codes from the Verilog chapter: S0 = 00, S1 = 01, S10 = 11, S101 = 10. */
export const STATE_CODE = { S0: 0, S1: 1, S10: 3, S101: 2 };

export const HALF = 5; // ns, half a clock period
export const PERIOD = 2 * HALF;
export const RESET_RELEASE = 20; // ns: second falling edge
export const bitTime = (i) => RESET_RELEASE + PERIOD * i;

export const BUGS = {
  none: 'No bug',
  overlap: 'Restarts after a match',
  undriven: 'Output z never set',
};

/**
 * The always_comb block of detect1011. `state` is a name (or X before reset), `x` is 0 or 1.
 * An unknown state matches no case item, so the default branch runs: next = S0, and z keeps the
 * value 0 it was given on the block's first line.
 */
export function detectorComb(state, x, bug = 'none') {
  let next = state;
  let z = 0;
  if (state === X) next = 'S0';
  else if (state === 'S0') next = x ? 'S1' : 'S0';
  else if (state === 'S1') next = x ? 'S1' : 'S10';
  else if (state === 'S10') next = x ? 'S101' : 'S0';
  else if (state === 'S101') {
    if (x) {
      next = bug === 'overlap' ? 'S0' : 'S1';
      z = 1;
    } else next = 'S10';
  }
  if (bug === 'undriven') z = X;
  return { next, z };
}

/** Verilog's != : X if either side is unknown, else 1 or 0. */
export const logicNe = (a, b) => (a === X || b === X || a === Z || b === Z ? X : a !== b ? 1 : 0);
/** Verilog's !== : compares X and Z as values, so the answer is always 0 or 1. */
export const caseNe = (a, b) => (a !== b ? 1 : 0);
/** An if statement runs its branch only when the condition is 1; X and Z count as false. */
export const ifTrue = (cond) => cond === 1;

/** Reference model output: z_exp = !rst && ({hist, x} == 4'b1011). */
export function modelZ(rst, hist, x) {
  if (rst === 1) return 0;
  if (hist === X) return X;
  return hist[0] === 1 && hist[1] === 0 && hist[2] === 1 && x === 1 ? 1 : 0;
}

/**
 * Run the testbench. Options: bits (the stimulus), bug (a key of BUGS), op ('!==' or '!=').
 * Returns waves (value changes per signal), the per-cycle checks and the verdict.
 * The run lasts until the edge that samples the last bit, plus half a period.
 */
export function runTestbench({ bits = PATTERN, bug = 'none', op = '!==' } = {}) {
  const end = bitTime(bits.length);
  const sig = { clk: 0, rst: 1, x: 0, state: X, hist: X };
  const waves = { clk: [], rst: [], x: [], state: [], next: [], z: [], zExp: [] };
  const checks = [];
  let matches = 0;
  let errors = 0;
  const ne = op === '!=' ? logicNe : caseNe;

  const record = (t) => {
    const { next, z } = detectorComb(sig.state, sig.x, bug);
    const vals = { clk: sig.clk, rst: sig.rst, x: sig.x, state: sig.state, next, z, zExp: modelZ(sig.rst, sig.hist, sig.x) };
    for (const [k, v] of Object.entries(vals)) {
      const w = waves[k];
      if (!w.length || w[w.length - 1].v !== v) w.push({ t, v });
    }
    return vals;
  };

  let pre = record(0);
  for (let t = HALF; t <= end; t += HALF) {
    const rising = (t / HALF) % 2 === 1;
    if (rising) {
      // Everything sampled at the edge uses the values from just before it.
      if (pre.rst === 0) {
        const cmp = ne(pre.z, pre.zExp);
        const mismatch = ifTrue(cmp);
        if (pre.zExp === 1) matches++;
        if (mismatch) errors++;
        checks.push({ t, x: pre.x, z: pre.z, zExp: pre.zExp, cmp, mismatch, bit: checks.length });
      }
      sig.state = pre.rst === 1 ? 'S0' : pre.next;
      sig.hist = pre.rst === 1 ? [0, 0, 0] : [sig.hist[1], sig.hist[2], pre.x];
      sig.clk = 1;
    } else {
      sig.clk = 0;
      if (t === RESET_RELEASE) sig.rst = 0;
      const i = (t - RESET_RELEASE) / PERIOD;
      if (i >= 0 && i < bits.length) sig.x = bits[i];
    }
    pre = record(t);
  }

  const firstMismatch = checks.find((c) => c.mismatch)?.t ?? null;
  const pass = errors === 0 && matches > 0;
  let reason;
  if (errors > 0) reason = 'mismatch';
  else if (matches === 0) reason = 'no-matches';
  else if (checks.some((c) => c.z === X)) reason = 'missed-x';
  else reason = 'ok';
  return { waves, checks, matches, errors, firstMismatch, pass, reason, end };
}

/** The value of a wave (a list of { t, v } changes) at time t; at an edge, the new value. */
export function valueAt(wave, t) {
  let v = wave[0]?.v;
  for (const c of wave) {
    if (c.t <= t) v = c.v;
    else break;
  }
  return v;
}

/** Format a state for the viewer in the chosen radix: 'hex', 'bin' or 'name'. */
export function formatState(state, radix = 'hex') {
  if (state === X) return radix === 'bin' ? 'xx' : 'x';
  const code = STATE_CODE[state];
  if (radix === 'name') return state;
  if (radix === 'bin') return code.toString(2).padStart(2, '0');
  return code.toString(16);
}

/**
 * Debugging the overlap bug: the buggy DUT's state against the state the specification predicts
 * (the good design's state). Returns the times where they differ and the first one.
 */
export function stateDifferences(bits = PATTERN) {
  const good = runTestbench({ bits }).waves.state;
  const bad = runTestbench({ bits, bug: 'overlap' }).waves.state;
  const times = [...new Set([...good, ...bad].map((c) => c.t))].sort((a, b) => a - b);
  const diffs = times.filter((t) => valueAt(good, t) !== valueAt(bad, t));
  return { good, bad, diffs, first: diffs[0] ?? null };
}

/** Is the buggy state different from the predicted one at time t? */
export function differsAt(t, bits = PATTERN) {
  const { good, bad } = stateDifferences(bits);
  return valueAt(good, t) !== valueAt(bad, t);
}

// ---- Clock generation and simulation time ----

export const TIMESCALES = {
  '1ns/1ps': { unit: 1e-9, label: 'ns' },
  '1us/1ns': { unit: 1e-6, label: 'µs' },
};

/**
 * `initial clk = 0; always #half clk = ~clk;` up to time `until` (in time units).
 * Returns the edge times and the clock's period and frequency in hertz.
 */
export function clockFromDelay(half, until, timescale = '1ns/1ps') {
  const edges = [];
  for (let t = half, v = 1; t <= until; t += half, v ^= 1) edges.push({ t, rising: v === 1 });
  const period = 2 * half;
  return { edges, period, hz: 1 / (period * TIMESCALES[timescale].unit) };
}

/** Readable frequency: 1e8 -> "100 MHz", 5e4 -> "50 kHz". */
export function formatHz(hz) {
  const steps = [
    [1e9, 'GHz'],
    [1e6, 'MHz'],
    [1e3, 'kHz'],
    [1, 'Hz'],
  ];
  const [div, unit] = steps.find(([d]) => hz >= d) ?? [1, 'Hz'];
  return `${Number((hz / div).toPrecision(3))} ${unit}`;
}

// ---- One clock edge, round by round (the event-driven simulator) ----

/**
 * The steps the simulator takes from 50 ns to 60 ns of the detector run. Each step lists the signal
 * values after it, and which part of the time slot it happens in.
 */
export function edgeSteps() {
  const before = detectorComb('S10', 1); // x has just risen at 50 ns
  const after = detectorComb('S101', 1); // state after the 55 ns edge
  const v = (clk, state, next, z) => ({ clk, x: 1, state, next, z });
  return [
    { t: 50, phase: 'active', block: `always_comb: next = ${before.next}, z = ${before.z}`, vals: v(0, 'S10', before.next, before.z), changed: ['clk', 'x', 'next'], text: '50 ns: clk falls and the testbench sets x = 1. That change wakes always_comb, which works out next = S101 and z = 0.' },
    { t: 50, phase: 'done', block: '', vals: v(0, 'S10', before.next, before.z), changed: [], text: 'Nothing else is waiting at 50 ns. The simulator jumps straight to the next time on its list: the rising clock edge at 55 ns.' },
    { t: 55, phase: 'active', block: 'always_ff: state <= next (S101), not yet', vals: v(1, 'S10', before.next, before.z), changed: ['clk'], text: '55 ns, round 1: clk rises and wakes always_ff. It reads next (S101) and schedules state <= S101. state has not changed yet.' },
    { t: 55, phase: 'nba', block: 'state = S101', vals: v(1, 'S101', before.next, before.z), changed: ['state'], text: '55 ns, update: every scheduled <= takes effect together. state becomes S101, and that change wakes always_comb again.' },
    { t: 55, phase: 'active', block: `always_comb: next = ${after.next}, z = ${after.z}`, vals: v(1, 'S101', after.next, after.z), changed: ['next', 'z'], text: `55 ns, round 2: always_comb runs with state = S101 and x = 1: next = ${after.next}, z = ${after.z}. Still the same instant.` },
    { t: 55, phase: 'done', block: '', vals: v(1, 'S101', after.next, after.z), changed: [], text: 'Nothing is left at 55 ns. A waveform shows only these final values. Next stop: 60 ns, the falling edge.' },
  ];
}
