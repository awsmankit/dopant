// Data and maths for the "Power, heat and performance per watt" chapter. The figures only draw what
// these functions return. Sources are given beside each table; anything invented for illustration is
// marked as such (and the figure says so in its illustrative note).

// ---------- 1. Dynamic and leakage power ----------

/** Dynamic (switching) power of N nodes: P = α · C · V² · f, in watts. */
export function dynamicPower({ alpha, C, V, f, nodes = 1 }) {
  return nodes * alpha * C * V * V * f;
}

/** Factor by which dynamic power changes when V and f change: (V1/V0)² × (f1/f0). */
export function dynamicScale(V0, f0, V1, f1) {
  return (V1 / V0) ** 2 * (f1 / f0);
}

// An illustrative chip of six blocks. Invented round numbers (100 W in total, 24 % leakage), chosen so
// the arithmetic is easy to follow; real splits depend on process, temperature and design.
export const BLOCKS = [
  { id: 'mx1', label: 'Matrix unit 1', kind: 'compute', dyn: 16, leak: 4 },
  { id: 'mx2', label: 'Matrix unit 2', kind: 'compute', dyn: 16, leak: 4 },
  { id: 'mx3', label: 'Matrix unit 3', kind: 'compute', dyn: 16, leak: 4 },
  { id: 'mx4', label: 'Matrix unit 4', kind: 'compute', dyn: 16, leak: 4 },
  { id: 'sram1', label: 'SRAM bank 1', kind: 'sram', dyn: 6, leak: 4 },
  { id: 'sram2', label: 'SRAM bank 2', kind: 'sram', dyn: 6, leak: 4 },
];

export const GATE_STATES = ['run', 'clock-gated', 'power-gated'];

/** Power of one block in a gating state: clock gating stops switching only; power gating stops both. */
export function blockPower(block, state) {
  if (state === 'run') return { dyn: block.dyn, leak: block.leak };
  if (state === 'clock-gated') return { dyn: 0, leak: block.leak };
  return { dyn: 0, leak: 0 };
}

export function chipPower(blocks, states) {
  let dyn = 0;
  let leak = 0;
  for (const b of blocks) {
    const p = blockPower(b, states[b.id] ?? 'run');
    dyn += p.dyn;
    leak += p.leak;
  }
  return { dyn, leak, total: dyn + leak };
}

// ---------- 2. Voltage and frequency ----------

// Illustrative operating point: 0.9 V gives 100 % clock, and that point uses 100 % of the power limit.
// First-order model: the highest working clock is proportional to V (a common simplification near the
// operating point; real curves bend near the lowest usable voltage). Leakage is ignored here.
export const V_NOM = 0.9;
export const V_MIN = 0.6;
export const V_MAX = 1.05;

/** Highest clock (percent of nominal) at which the gates are still fast enough at voltage V. */
export function maxClockPct(V) {
  return (100 * V) / V_NOM;
}

/** Dynamic power as a percentage of the limit, for voltage V and clock (percent of nominal). */
export function powerPct(V, clockPct) {
  return 100 * (V / V_NOM) ** 2 * (clockPct / 100);
}

/** Energy per operation as a percentage of nominal: depends on V² only. */
export function energyPerOpPct(V) {
  return 100 * (V / V_NOM) ** 2;
}

/** Clock (percent) on the power contour P for voltage V: clock = P / (V/V_NOM)². */
export function clockOnPowerContour(V, pPct) {
  return pPct / (V / V_NOM) ** 2;
}

/** Status of an operating point: 'timing' if gates are too slow, 'power' if over the limit, else 'ok'. */
export function operatingStatus(V, clockPct, limitPct = 100) {
  if (clockPct > maxClockPct(V) + 1e-9) return 'timing';
  if (powerPct(V, clockPct) > limitPct + 1e-9) return 'power';
  return 'ok';
}

/** Constant-field (Dennard) scaling by S per generation, with or without the voltage scaling too. */
export function dennard(S, voltageScales) {
  const c = 1 / S;
  const v = voltageScales ? 1 / S : 1;
  const f = S;
  const perTransistor = c * v * v * f;
  const density = S * S;
  return { perTransistor, density, powerDensity: perTransistor * density };
}

// ---------- 3. Energy per operation (Horowitz, ISSCC 2014, Figure 1.1.9: 45 nm, 0.9 V) ----------

export const ENERGY_45NM = [
  { id: 'add8', label: '8-bit integer add', group: 'math', pj: 0.03 },
  { id: 'add32', label: '32-bit integer add', group: 'math', pj: 0.1 },
  { id: 'mul8', label: '8-bit integer multiply', group: 'math', pj: 0.2 },
  { id: 'fadd16', label: '16-bit float add', group: 'math', pj: 0.4 },
  { id: 'fmul16', label: '16-bit float multiply', group: 'math', pj: 1.1 },
  { id: 'mul32', label: '32-bit integer multiply', group: 'math', pj: 3.1 },
  { id: 'fmul32', label: '32-bit float multiply', group: 'math', pj: 3.7 },
  { id: 'sram8k', label: 'Read 64 bits, 8 KB SRAM', group: 'move', pj: 10 },
  { id: 'sram32k', label: 'Read 64 bits, 32 KB SRAM', group: 'move', pj: 20 },
  { id: 'sram1m', label: 'Read 64 bits, 1 MB SRAM', group: 'move', pj: 100 },
  { id: 'dram', label: 'Read 64 bits, DRAM', group: 'move', pj: 1300, pjHigh: 2600 },
];

/** How many times the energy of `a` is the energy of `b` (low and high ends for a range). */
export function energyRatio(a, b) {
  return { low: a.pj / b.pj, high: (a.pjHigh ?? a.pj) / b.pj };
}

// ---------- 4. Reuse: energy per multiply-add when each fetched word feeds `reuse` multiply-adds ----------

// A 16-bit float multiply plus add at 45 nm: 1.1 + 0.4 = 1.5 pJ (Horowitz 2014).
export const MAC_PJ = 1.1 + 0.4;
export const FETCH = {
  dram: { label: 'DRAM', pj: 1300 }, // low end of Horowitz's 1.3 to 2.6 nJ per 64-bit access
  sram: { label: '32 KB SRAM', pj: 20 },
};

/** Energy per multiply-add, split into arithmetic and data movement, for a given reuse. */
export function energyPerMac(reuse, fetchPj, macPj = MAC_PJ) {
  const move = fetchPj / reuse;
  return { math: macPj, move, total: macPj + move, moveShare: move / (macPj + move) };
}

/** Reuse at which movement and arithmetic cost the same. */
export function breakEvenReuse(fetchPj, macPj = MAC_PJ) {
  return fetchPj / macPj;
}

/** Decode at batch B with 16-bit weights: a 64-bit word holds 4 weights, each used once per sequence. */
export function decodeReuse(batch, bitsPerWeight = 16) {
  return (64 / bitsPerWeight) * batch;
}

// ---------- 5. Heat: junction temperature through a chain of thermal resistances ----------

// Worked example (all values assumed for illustration, except the 700 W, which is the H100 SXM's maximum
// TDP in NVIDIA's datasheet): 30 °C coolant, a 90 °C junction limit, 0.020 K/W die and lid,
// 0.0123 K/W for a good thermal paste (5 W/m·K), 0.040 K/W cold plate to coolant.
export const THERMAL = {
  coolant: 30,
  limit: 90,
  power: 700,
  layers: [
    { id: 'die', label: 'Die and lid', theta: 0.02 },
    { id: 'tim', label: 'Thermal paste (TIM)', theta: 0.0123 },
    { id: 'cooler', label: 'Cold plate to coolant', theta: 0.04 },
  ],
};

/** Thermal resistance of a flat layer: θ = t / (k · A), in K/W (t in m, k in W/m·K, A in m²). */
export function layerTheta(t, k, A) {
  return t / (k * A);
}

/** Temperatures at each node, from the coolant up to the junction: T = T_coolant + P × Σθ. */
export function temperatureStack(power, coolant, thetas) {
  const nodes = [coolant];
  let t = coolant;
  for (let i = thetas.length - 1; i >= 0; i--) {
    t += power * thetas[i];
    nodes.push(t);
  }
  return nodes; // [coolant, after the last layer, ..., junction]
}

export function junctionTemp(power, ambient, thetas) {
  return ambient + power * thetas.reduce((a, b) => a + b, 0);
}

/** The most power the chain can carry before the junction reaches its limit. */
export function maxPower(limit, ambient, thetas) {
  return (limit - ambient) / thetas.reduce((a, b) => a + b, 0);
}

// ---------- 6. Reading a TOPS/W claim (NVIDIA H100 SXM datasheet, July 2023) ----------

// The datasheet lists tensor-core figures "with sparsity"; the dense figure is half of it.
export const H100_SXM = {
  tdp: 700, // "Up to 700W (configurable)"
  sparse: { fp16: 1979, fp8: 3958 }, // TFLOPS (FP16 and BF16 are the same; INT8 TOPS equal FP8)
};
// Measured in training: Llama 3 405B, 400 TFLOPS per GPU in BF16 on 16,384 GPUs (Meta, 2024).
export const LLAMA3_SUSTAINED = 400;

/** Throughput for a claim: precision 'fp16' | 'fp8', sparse true/false, rate 'peak' | 'sustained'. */
export function claimTflops({ precision, sparse, rate }) {
  if (rate === 'sustained') return precision === 'fp16' && !sparse ? LLAMA3_SUSTAINED : null;
  const s = H100_SXM.sparse[precision];
  return sparse ? s : s / 2;
}

/** Operations per second per watt (TFLOPS/W) and its inverse, picojoules per operation. */
export function perWatt(tflops, watts) {
  const tpw = tflops / watts;
  return { tpw, pjPerOp: 1 / tpw };
}

/** PUE: total facility power for a given IT load. */
export function facilityPower(itPower, pue) {
  return itPower * pue;
}
