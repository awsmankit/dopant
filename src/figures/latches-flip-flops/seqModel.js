// Pure models for the latches-flip-flops figures. Waves are lists of { time, value } sorted by time,
// the same shape src/sim/logic.js records, so the logic kit's WaveTrace can draw them.
//
// Parts are ideal (no delay) unless a delay is passed. Two conventions settle what happens when two
// things change at the same instant, and both match how a master-slave flip-flop behaves:
//  - a flip-flop samples D as it was just BEFORE the rising edge;
//  - a latch that closes at the same instant D changes keeps the old D.

/** Value of a wave at time t, counting changes that happen exactly at t. */
export function levelAt(wave, t) {
  let v = wave[0].value;
  for (const e of wave) {
    if (e.time <= t) v = e.value;
    else break;
  }
  return v;
}

/** Value of a wave just before time t (changes exactly at t not yet applied). */
export function levelBefore(wave, t) {
  let v = wave[0].value;
  for (const e of wave) {
    if (e.time < t) v = e.value;
    else break;
  }
  return v;
}

/** A 0/1 wave that starts at v0 (at time t0) and flips at each time in `edges`. */
export function toggleWave(v0, edges, t0 = 0) {
  const w = [{ time: t0, value: v0 }];
  let v = v0;
  for (const t of [...edges].sort((a, b) => a - b)) {
    v = v ? 0 : 1;
    w.push({ time: t, value: v });
  }
  return w;
}

/** A clock that starts low at 0 and rises at `first`, `first + period`, ...; high for half a period. */
export function clockWave(period, first, end) {
  const w = [{ time: 0, value: 0 }];
  for (let t = first; t < end; t += period) {
    w.push({ time: t, value: 1 });
    if (t + period / 2 < end) w.push({ time: t + period / 2, value: 0 });
  }
  return w;
}

/** Times where a wave steps from 0 to 1. */
export function risingEdges(wave) {
  const out = [];
  for (let i = 1; i < wave.length; i++) if (wave[i - 1].value === 0 && wave[i].value === 1) out.push(wave[i].time);
  return out;
}

function push(w, time, value) {
  if (w[w.length - 1].value !== value) w.push({ time, value });
}

/**
 * Level-sensitive D latch: transparent (Q = D) while en = 1, holding while en = 0.
 * q0 is the value it holds before it is first enabled.
 */
export function latchWave(d, en, q0 = 0) {
  const times = [...new Set([...d, ...en].map((e) => e.time))].sort((a, b) => a - b);
  const w = [{ time: times[0], value: q0 }];
  for (const t of times) if (levelAt(en, t) === 1) push(w, t, levelAt(d, t));
  return w;
}

/** Positive-edge D flip-flop: at each rising edge of clk, Q takes D as it was just before the edge. */
export function flopWave(d, clk, q0 = 0, tcq = 0) {
  const w = [{ time: clk[0].time, value: q0 }];
  for (const t of risingEdges(clk)) push(w, t + tcq, levelBefore(d, t));
  return w;
}

/** Master-slave flip-flop from two latches: the master is open while CLK = 0, the slave while CLK = 1. */
export function masterSlave(d, clk, q0 = 0) {
  const clkN = clk.map((e) => ({ time: e.time, value: e.value ? 0 : 1 }));
  const master = latchWave(d, clkN, q0);
  const slave = latchWave(master, clk, q0);
  return { master, slave };
}

/** Number of value changes in a wave (after its starting value). */
export const changes = (wave) => wave.length - 1;

// ---- Lesson 1 and 2: SR latch and gated D latch (settled values, no timing) ----

const NOR = (a, b) => (a || b ? 0 : 1);

/** Let the cross-coupled NOR pair settle: Q = NOR(R, Q̄), Q̄ = NOR(S, Q). Returns { q, qn, stable }. */
export function srSettle(s, r, q, qn) {
  for (let i = 0; i < 6; i++) {
    const nqn = NOR(s, q);
    const nq = NOR(r, nqn);
    if (nq === q && nqn === qn) return { q, qn, stable: true };
    q = nq;
    qn = nqn;
  }
  return { q, qn, stable: false };
}

/**
 * Gated D latch: S = D AND EN, R = (NOT D) AND EN, feeding the NOR SR latch.
 * Returns every internal value, so the drawing can colour each wire.
 */
export function dLatch(d, en, qPrev) {
  const nd = d ? 0 : 1;
  const s = d & en;
  const r = nd & en;
  const { q, qn } = srSettle(s, r, qPrev, qPrev ? 0 : 1);
  return { d, en, nd, s, r, q, qn };
}

/** Apply a list of { d, en } settings in order, starting from Q = q0. Returns the states. */
export function runDLatch(actions, q0 = 0) {
  let q = q0;
  return actions.map((a) => {
    const st = dLatch(a.d, a.en, q);
    q = st.q;
    return st;
  });
}

// ---- Lesson 6: two-flip-flop synchroniser (illustrative timing units) ----

export const SYNC = {
  period: 10, // clock period
  first: 10, // first rising edge
  count: 5, // rising edges shown
  tsu: 2, // setup time
  th: 1, // hold time
  tcq: 1, // clock to Q
  settle: 5, // how long FF1 hangs when it goes metastable (less than a period here)
  end: 60,
};

/** Is a change at `t` inside the window (edge − tsu, edge + th] of the rising edge at `edge`? */
export function inWindow(t, edge, p = SYNC) {
  const rel = t - edge;
  return rel > -p.tsu && rel <= p.th;
}

/**
 * The input steps from 0 to 1 at `inEdge` (any moment: it has no clock). FF1 samples it, FF2 samples
 * FF1, both on the same clock. If the step lands in FF1's window, FF1 goes metastable ('X') for
 * `settle` and then falls to `outcome` (0 or 1, random in real hardware).
 * Returns { clk, input, ff1, ff2, edges, metaEdge, refEdge, ff1High, ff2High, cyclesLate }, where
 * cyclesLate counts clock periods from refEdge (the edge the change met) to the edge that sets FF2.
 */
export function syncRun(inEdge, outcome = 1, p = SYNC) {
  const clk = clockWave(p.period, p.first, p.end);
  const edges = Array.from({ length: p.count }, (_, i) => p.first + i * p.period);
  const input = [
    { time: 0, value: 0 },
    { time: inEdge, value: 1 },
  ];
  const ff1 = [{ time: 0, value: 0 }];
  let metaEdge = null;
  for (const e of edges) {
    if (inWindow(inEdge, e, p)) {
      metaEdge = e;
      push(ff1, e + p.tcq, 'X');
      push(ff1, e + p.tcq + p.settle, outcome);
    } else {
      // outside the window the flip-flop sees the input cleanly: 1 if it changed at least tsu before
      push(ff1, e + p.tcq, inEdge <= e - p.tsu ? 1 : 0);
    }
  }
  const ff2 = [{ time: 0, value: 0 }];
  for (const e of edges) push(ff2, e + p.tcq, levelBefore(ff1, e));
  const firstHigh = (w) => w.find((x) => x.value === 1)?.time ?? null;
  const ff2High = firstHigh(ff2);
  // the edge the input change met: the first one whose window ends at or after the change
  const refEdge = edges.find((e) => e + p.th >= inEdge) ?? null;
  const cyclesLate = ff2High === null || refEdge === null ? null : Math.round((ff2High - p.tcq - refEdge) / p.period);
  return { clk, input, ff1, ff2, edges, metaEdge, refEdge, ff1High: firstHigh(ff1), ff2High, cyclesLate };
}

// ---- Lesson 7: register and shift register ----

/** One clock edge of an N-bit register: every bit loads together (or holds when enable is 0). */
export const registerEdge = (q, d, enable = 1) => (enable ? [...d] : [...q]);

/** Bits (most significant first) to a number. */
export const bitsToNumber = (bits) => bits.reduce((n, b) => n * 2 + b, 0);

/** Bits (most significant first) to "0xA". */
export const bitsToHex = (bits) => `0x${bitsToNumber(bits).toString(16).toUpperCase()}`;

/** One edge of a shift register: stage 0 takes the input, every other stage takes its neighbour's OLD value. */
export const shiftEdge = (q, input) => [input, ...q.slice(0, -1)];
