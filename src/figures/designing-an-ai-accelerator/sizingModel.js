// The sizing exercise of "Designing an AI accelerator", as pure functions.
//
// Every number here is either taken from the chapter's sources (labelled) or is a design-exercise
// assumption (labelled ASSUMED). The chapter text and the figures both use these functions, and
// sizingModel.test.js checks them against the hand-worked values printed in the chapter.

// ---- The workload (assumed, chosen for the exercise) ----
export const WORKLOAD = {
  layers: 24,
  d: 2048, // hidden size
  ffWidth: 4 * 2048, // feed-forward width 4d
  context: 2048, // tokens of context at the decode step
  prompt: 512, // prompt tokens processed in prefill
};

/** Parameters of the decoder: 12 d² per layer (embeddings ignored). */
export function params(w = WORKLOAD) {
  return 12 * w.d * w.d * w.layers;
}

/** Weight bytes at a given number of bits per weight. */
export function weightBytes(bits = 8, w = WORKLOAD) {
  return (params(w) * bits) / 8;
}

/** KV cache bytes per token of context: K and V, d bytes each at INT8, in every layer. */
export function kvBytesPerToken(w = WORKLOAD) {
  return 2 * w.d * w.layers;
}

/** One decode step (one new token) at a given context length. */
export function decodeStep({ context = WORKLOAD.context, weightBits = 8 } = {}, w = WORKLOAD) {
  const weightOps = 2 * params(w);
  const attentionOps = 4 * w.layers * context * w.d;
  const wBytes = weightBytes(weightBits, w);
  const kvBytes = kvBytesPerToken(w) * context;
  const ops = weightOps + attentionOps;
  const bytes = wBytes + kvBytes;
  return { weightOps, attentionOps, ops, weightBytes: wBytes, kvBytes, bytes, intensity: ops / bytes };
}

/** Operations to process a prompt of T tokens (causal attention: half the scores). */
export function prefillOps(tokens = WORKLOAD.prompt, w = WORKLOAD) {
  return 2 * params(w) * tokens + (4 * w.layers * tokens * tokens * w.d) / 2;
}

// ---- Targets (assumed, chosen for the exercise) ----
export const TARGETS = {
  tokensPerSecond: 20, // decode, one user
  prefillSeconds: 2, // 512-token prompt
  powerW: 5,
  areaMm2: 100,
};

// ---- Memory ----
export const LPDDR5X_RATE = 8.533e9; // bits per second per pin, JEDEC 2021 announcement (maximum)
export const ACHIEVABLE = 0.7; // ASSUMED share of peak bandwidth a real access pattern achieves

/** Peak bandwidth in bytes per second of an LPDDR5X interface of the given width in bits. */
export function busPeak(widthBits, rate = LPDDR5X_RATE) {
  return (rate * widthBits) / 8;
}

export function achievable(widthBits) {
  return busPeak(widthBits) * ACHIEVABLE;
}

/** Most tokens per second memory allows, and the bandwidth a token rate needs. */
export function decodeBound(bandwidth, bytesPerToken) {
  return bandwidth / bytesPerToken;
}
export function bandwidthNeeded(bytesPerToken, tokensPerSecond) {
  return bytesPerToken * tokensPerSecond;
}

// ---- Compute ----
export const UTILISATION = 0.6; // ASSUMED share of peak the array sustains in prefill
export const CLOCK = 0.8e9; // ASSUMED clock, 800 MHz

/** Peak operations per second: every MAC does a multiply and an add each cycle. */
export function peakOps(macs, clock = CLOCK) {
  return 2 * macs * clock;
}

/** MACs needed to finish `ops` in `seconds` at a sustained utilisation and clock. */
export function macsNeeded(ops, seconds, util = UTILISATION, clock = CLOCK) {
  return ops / seconds / util / (2 * clock);
}

/** Prefill time when only the array limits it. */
export function prefillTime(macs, clock = CLOCK, util = UTILISATION, ops = prefillOps()) {
  return ops / (util * peakOps(macs, clock));
}

/** Ridge point: peak operations per second divided by bandwidth, in operations per byte. */
export function ridge(peak, bandwidth) {
  return peak / bandwidth;
}

/** Roofline: the rate a kernel of a given intensity can reach. */
export function attainable(intensity, peak, bandwidth) {
  return Math.min(peak, bandwidth * intensity);
}

/** Smallest prefill chunk (tokens sharing one weight fetch, 2 ops per weight byte each) that is compute-bound. */
export function minChunk(peak, bandwidth) {
  return Math.ceil(ridge(peak, bandwidth) / 2);
}

// ---- On-chip memory for one prefill chunk of T tokens (INT8 activations) ----
const KiB = 1024;
export const WEIGHT_DOUBLE_BUFFER = 2 * 128 * KiB; // ASSUMED: two 128 KiB weight tiles

export function chunkBuffers(T, w = WORKLOAD) {
  const ffHidden = T * w.ffWidth; // feed-forward hidden activations
  const vectors = 3 * T * w.d; // input, output and residual
  const weights = WEIGHT_DOUBLE_BUFFER;
  const scores = T * T * 4; // attention score block, INT32
  const total = ffHidden + vectors + weights + scores;
  return { ffHidden, vectors, weights, scores, total, totalKiB: total / KiB };
}

/** Largest power-of-two chunk whose buffers fit in an SRAM of the given size in bytes (0 if none fits). */
export function maxChunk(sramBytes, w = WORKLOAD) {
  if (chunkBuffers(1, w).total > sramBytes) return 0;
  let T = 1;
  while (chunkBuffers(T * 2, w).total <= sramBytes) T *= 2;
  return T;
}

// ---- Energy (Horowitz, ISSCC 2014, 45 nm; O'Connor et al., MICRO 2017) ----
export const ENERGY = {
  mac: 0.2e-12 + 0.1e-12, // 8-bit multiply + 32-bit add, J per MAC
  sramLow: 20e-12 / 8, // 32 KB SRAM, 20 pJ per 64-bit read -> J per byte
  sramHigh: 100e-12 / 8, // 1 MB SRAM, 100 pJ per 64-bit read -> J per byte
  dramLow: 3.97e-12, // HBM2, J per bit
  dramHigh: 14.0e-12, // GDDR5, J per bit
};

/** Power of the modelled parts for a given DRAM byte rate and MAC rate. `bound`: 'low' | 'high'. */
export function powerParts({ dramBytesPerSecond, macsPerSecond }, bound = 'low') {
  const dram = dramBytesPerSecond * 8 * (bound === 'low' ? ENERGY.dramLow : ENERGY.dramHigh);
  // Each weight byte is written into an on-chip buffer and read out again: two accesses.
  const sram = dramBytesPerSecond * 2 * (bound === 'low' ? ENERGY.sramLow : ENERGY.sramHigh);
  const mac = macsPerSecond * ENERGY.mac;
  return { dram, sram, mac, total: dram + sram + mac };
}

/** Decode power at a token rate. */
export function decodePower(tokensPerSecond, bound = 'low', step = decodeStep()) {
  return powerParts({ dramBytesPerSecond: step.bytes * tokensPerSecond, macsPerSecond: (step.ops / 2) * tokensPerSecond }, bound);
}

// ---- Area (upper bounds from the 28 nm first TPU; a 7 nm SRAM point from Cerebras) ----
export const TPU_DIE_MAX_MM2 = 662 / 2; // "at most half" of the 662 mm² Haswell die
export const MAC_UM2_28NM = (0.25 * TPU_DIE_MAX_MM2 * 1e6) / 65536; // matrix unit is about a quarter of the die
export const SRAM_MM2_PER_MIB_28NM = TPU_DIE_MAX_MM2 / 3 / 24; // 24 MiB buffer is "almost a third"
export const SRAM_MM2_PER_MIB_7NM = ((19000 / (48 * 1024 * 8)) * 1024 * 1024 * 8) / 1e6; // half of a 38,000 µm² core holds 48 kB

export function areaBound(macs, sramMiB, sramPerMiB = SRAM_MM2_PER_MIB_28NM) {
  const mac = (macs * MAC_UM2_28NM) / 1e6;
  const sram = sramMiB * sramPerMiB;
  return { mac, sram, total: mac + sram };
}

// ---- Heat (all ASSUMED, design-exercise numbers) ----
export const THERMAL = {
  ambient: 35, // °C, air around the board
  limit: 95, // °C, junction limit
  resistance: 10, // K/W, junction to ambient for a small package with a small heat sink
};

export function junctionTemp(powerW, t = THERMAL) {
  return t.ambient + powerW * t.resistance;
}
export function maxPower(t = THERMAL) {
  return (t.limit - t.ambient) / t.resistance;
}

// ---- The whole worksheet ----
export const DEFAULT_DESIGN = { rows: 32, cols: 32, clock: 0.8e9, sramMiB: 2, busBits: 64, bound: 'low' };

export function evaluate(design = DEFAULT_DESIGN, w = WORKLOAD) {
  const macs = design.rows * design.cols;
  const peak = peakOps(macs, design.clock);
  const bw = achievable(design.busBits);
  const step = decodeStep({}, w);

  // Prefill: chunk of T tokens shares each weight fetch, so 2T operations per weight byte.
  const T = maxChunk(design.sramMiB * 1024 * 1024, w);
  const prefillRate = T > 0 ? Math.min(UTILISATION * peak, bw * 2 * T) : 0;
  const pOps = prefillOps(w.prompt, w);
  const prefillSeconds = prefillRate > 0 ? pOps / prefillRate : Infinity;
  const prefillMemoryBound = T > 0 && bw * 2 * T < UTILISATION * peak;

  // Decode: as fast as memory allows; it serves one user at the target rate if it can.
  const decodeMax = Math.min(decodeBound(bw, step.bytes), (UTILISATION * peak) / step.ops);
  const decodeRate = Math.min(decodeMax, TARGETS.tokensPerSecond);
  const decodeBusy = (decodeMax * step.ops) / peak; // share of the array in use when decoding flat out

  // Power: the worse of the two phases. Decode at its service rate; prefill flat out.
  const pDecode = decodePower(decodeRate, design.bound, step);
  const pPrefill = T > 0 ? powerParts({ dramBytesPerSecond: prefillRate / (2 * T), macsPerSecond: prefillRate / 2 }, design.bound) : powerParts({ dramBytesPerSecond: 0, macsPerSecond: 0 });
  const power = pDecode.total >= pPrefill.total ? { phase: 'decode', ...pDecode } : { phase: 'prefill', ...pPrefill };

  const area = areaBound(macs, design.sramMiB);
  const tj = junctionTemp(power.total);

  return {
    macs,
    peak,
    bandwidth: bw,
    ridge: ridge(peak, bw),
    chunk: T,
    prefillSeconds,
    prefillMemoryBound,
    decodeMax,
    decodeRate,
    decodeBusy,
    power,
    pDecode,
    pPrefill,
    area,
    tj,
    checks: {
      decode: decodeMax >= TARGETS.tokensPerSecond,
      prefill: prefillSeconds <= TARGETS.prefillSeconds,
      power: power.total <= TARGETS.powerW,
      area: area.total <= TARGETS.areaMm2,
      heat: tj <= THERMAL.limit,
    },
  };
}

// ---- A GPU at the same model, for a fair comparison (decode is memory-bound) ----
export function gpuDecode(batch, { bandwidth = 3.35e12, power = 700 } = {}, step = decodeStep()) {
  const bytes = step.weightBytes + batch * step.kvBytes; // weights shared, one KV cache per sequence
  const seconds = bytes / bandwidth;
  return { bytes, seconds, total: batch / seconds, perUser: 1 / seconds, joulesPerToken: (power * seconds) / batch };
}

// ---- Exploration tools, from fast and coarse to slow and detailed ----
export const TOOLS = [
  { id: 'sheet', name: 'Your roofline sheet', kind: 'analytical', what: 'Bytes, operations and joules per unit of work, written by hand.', io: 'workload shapes and a few chip numbers → bounds on speed, bandwidth and power', check: 'The baseline every other result is compared against.' },
  { id: 'maestro', name: 'MAESTRO', kind: 'analytical', what: 'A cost model for a dataflow written as data-centric directives.', io: 'layer shapes, dataflow, hardware → runtime, energy, buffer use', check: 'Runtime within 3.9 % on average against RTL of two accelerators (MAERI, Eyeriss).' },
  { id: 'timeloop', name: 'Timeloop', kind: 'analytical', what: 'An analytical model plus a mapper that searches every way to map a layer onto the hardware.', io: 'architecture and layer → best mapping, cycles, energy, area', check: 'Energy within 8 % on 107 workloads; cycles 78 to 99 % of the reference.' },
  { id: 'accelergy', name: 'Accelergy', kind: 'energy', what: 'Energy from counts of actions on each component, before any RTL exists.', io: 'component list and action counts → energy per component', check: 'Total energy within 5 % of post-layout on Eyeriss (65 nm).' },
  { id: 'cacti', name: 'CACTI', kind: 'energy', what: 'Access time, energy and area of a cache or memory array.', io: 'size, banks, ports, node → time, energy, area', check: 'Its README lists 90 to 32 nm only; newer nodes need vendor data.' },
  { id: 'scalesim', name: 'SCALE-Sim', kind: 'cycle', what: 'A cycle-accurate simulator of systolic arrays.', io: 'array shape, SRAM sizes, layers → cycles, stalls, utilisation, bandwidth', check: 'Checked against an in-house RTL model of an output-stationary array.' },
  { id: 'ramulator', name: 'Ramulator 2.0', kind: 'cycle', what: 'A cycle-accurate DRAM simulator (DDR, LPDDR, HBM).', io: 'memory access trace → timing, achieved bandwidth', check: 'Replaces the assumed 70 % achievable bandwidth with a number.' },
  { id: 'rtl', name: 'Gemmini in Chipyard', kind: 'rtl', what: 'Generates real RTL of a systolic accelerator with a RISC-V core, and runs software on it.', io: 'parameters → RTL, software runs, FPGA-accelerated simulation', check: 'Real hardware behaviour, but slow: few candidates.' },
];
