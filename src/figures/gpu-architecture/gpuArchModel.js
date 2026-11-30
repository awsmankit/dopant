// Models for the gpu-architecture chapter's new drawings: a CPU against a GPU on many small jobs,
// one warp scheduler hiding memory waits with more warps, occupancy limits, and tensor cores against
// FP32 lanes. Tested in gpuArchModel.test.js against hand-worked values.

// ---- Latency against throughput (illustrative round numbers, not real chips) ----

/** A few fast cores against many slow lanes. Each job is independent and takes `perJob` time units. */
export const CPU_TOY = { name: 'CPU', lanes: 8, perJob: 1 };
export const GPU_TOY = { name: 'GPU', lanes: 4096, perJob: 20 };

/** Time until the first result, and until all `jobs` are done, when jobs run in waves of `lanes`. */
export function finishTimes(jobs, chip) {
  const waves = Math.ceil(jobs / chip.lanes);
  return {
    first: chip.perJob,
    all: waves * chip.perJob,
    waves,
    busyLanes: Math.min(jobs, chip.lanes),
    busyShare: Math.min(jobs, chip.lanes) / chip.lanes,
  };
}

export function compareChips(jobs, cpu = CPU_TOY, gpu = GPU_TOY) {
  const c = finishTimes(jobs, cpu);
  const g = finishTimes(jobs, gpu);
  const winner = c.all < g.all ? 'CPU' : g.all < c.all ? 'GPU' : 'tie';
  return { cpu: c, gpu: g, winner, ratio: Math.max(c.all, g.all) / Math.min(c.all, g.all) };
}

// ---- Hiding memory latency with many warps ----

/**
 * One warp scheduler issuing at most one instruction per cycle. Each warp issues `work` instructions
 * (the last one a load), then cannot continue until the load returns `wait` cycles later. The
 * scheduler keeps issuing the same warp while it can, then switches to the warp that has been ready
 * longest (a greedy-then-oldest policy, one published option; NVIDIA does not document its own).
 *
 * Returns rows[w][t] in 'issue' | 'wait' | 'ready', slot[t] = warp index or -1 (idle), and the busy
 * share of the cycles shown.
 */
export function scheduleWarps(nWarps, { work = 4, wait = 20, cycles = 48 } = {}) {
  const warps = Array.from({ length: nWarps }, () => ({ left: work, readyAt: 0, waitingUntil: -1 }));
  const rows = Array.from({ length: nWarps }, () => []);
  const slot = [];
  let current = -1;
  for (let t = 0; t < cycles; t++) {
    const ready = warps.map((w, i) => (w.readyAt <= t ? i : -1)).filter((i) => i >= 0);
    let pick = -1;
    if (current >= 0 && ready.includes(current)) pick = current;
    else if (ready.length) pick = ready.reduce((a, b) => (warps[b].readyAt < warps[a].readyAt ? b : a));
    for (let i = 0; i < nWarps; i++) {
      const w = warps[i];
      rows[i].push(i === pick ? 'issue' : t < w.readyAt ? 'wait' : 'ready');
    }
    slot.push(pick);
    if (pick >= 0) {
      const w = warps[pick];
      w.left -= 1;
      if (w.left === 0) {
        w.left = work;
        w.readyAt = t + 1 + wait;
        current = -1;
      } else {
        w.readyAt = t + 1;
        current = pick;
      }
    }
  }
  const busy = slot.filter((s) => s >= 0).length;
  return { rows, slot, busy, cycles, utilisation: busy / cycles };
}

/** Steady-state busy share: each warp supplies `work` issue cycles every `work + wait` cycles. */
export const steadyUtilisation = (nWarps, work = 4, wait = 20) => Math.min(1, (nWarps * work) / (work + wait));
/** Warps needed to keep the scheduler busy every cycle. */
export const warpsNeeded = (work = 4, wait = 20) => Math.ceil((work + wait) / work);

/** Little's law for memory: bytes that must be in flight = bandwidth × latency. */
export const bytesInFlight = (bandwidthGBs, latencyNs) => bandwidthGBs * 1e9 * latencyNs * 1e-9;

// ---- Occupancy on an A100 SM (compute capability 8.0, A100 whitepaper 2020) ----

export const A100_LIMITS = { threads: 2048, blocks: 32, registers: 65536, sharedKB: 164, warps: 64 };

/** Blocks resident per SM and occupancy, ignoring register allocation granularity. */
export function occupancy({ regsPerThread, blockThreads, sharedKBPerBlock = 0 }, sm = A100_LIMITS) {
  const limits = {
    threads: Math.floor(sm.threads / blockThreads),
    blocks: sm.blocks,
    registers: Math.floor(sm.registers / (regsPerThread * blockThreads)),
    shared: sharedKBPerBlock > 0 ? Math.floor(sm.sharedKB / sharedKBPerBlock) : Infinity,
  };
  const blocks = Math.min(...Object.values(limits));
  const threads = blocks * blockThreads;
  const limitedBy = Object.keys(limits).filter((k) => limits[k] === blocks);
  return { blocks, threads, occupancy: threads / sm.threads, limitedBy };
}

// ---- Tensor cores against FP32 lanes (A100 whitepaper, 2020) ----

/** One A100 tensor core: an 8 × 4 × 8 mixed-precision matrix multiply per clock = 256 FMA. */
export const TC_SHAPE = { m: 8, k: 4, n: 8 };
export const TC_FMA_PER_CLOCK = TC_SHAPE.m * TC_SHAPE.k * TC_SHAPE.n;
export const SM_RATES = {
  fp32: { label: 'FP32 lanes', fmaPerClock: 64 }, // 4 partitions × 16 FP32 units
  tensor: { label: 'Tensor cores', fmaPerClock: 4 * TC_FMA_PER_CLOCK }, // 4 tensor cores × 256
};

/** Multiply-adds needed for an M × K by K × N matrix product. */
export const matmulFmas = (m, k, n) => m * k * n;

/** Clocks one SM needs for `fmas` multiply-adds at a given rate, and the share done after `clock` clocks. */
export function race(fmas, clock) {
  const out = {};
  for (const [id, r] of Object.entries(SM_RATES)) {
    const clocks = Math.ceil(fmas / r.fmaPerClock);
    out[id] = { clocks, done: Math.min(1, (clock * r.fmaPerClock) / fmas) };
  }
  return out;
}

/** Peak TFLOPS = SMs × FMA per clock per SM × 2 FLOP per FMA × clock (GHz) ÷ 1000. */
export const peakTflops = (sms, fmaPerClockPerSM, ghz) => (sms * fmaPerClockPerSM * 2 * ghz) / 1000;

/** The A × B inputs feeding one output of the 8 × 4 × 8 tile: row i of A, column j of B. */
export function feeds(i, j) {
  return {
    a: Array.from({ length: TC_SHAPE.k }, (_, k) => [i, k]),
    b: Array.from({ length: TC_SHAPE.k }, (_, k) => [k, j]),
    fmas: TC_SHAPE.k,
  };
}
