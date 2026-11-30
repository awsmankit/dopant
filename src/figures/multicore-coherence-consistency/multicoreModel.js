// Small models for the multicore chapter: the power argument for many cores, caches without coherence,
// snooping versus directory counts, interconnect hop counts, lock traffic and FENCE encodings.
import { initialSystem, access } from './mesiModel.js';

// ---- Why many cores -------------------------------------------------------------------------------
// Dynamic power P ∝ C·V²·f. The chapter's simplification: over a limited range the voltage must scale
// with the clock rate, so P ∝ f³ per core. Everything is relative to one core at full clock (power 1,
// work per second 1), and the work is assumed to split perfectly between cores. Leakage is ignored.

export const corePower = (cores, f) => cores * f ** 3;
export const coreThroughput = (cores, f) => cores * f;
/** The clock rate (fraction of full) at which `cores` cores use exactly `budget` power. */
export const clockForBudget = (cores, budget = 1) => (budget / cores) ** (1 / 3);

// ---- Caches without coherence ---------------------------------------------------------------------
// Write-back caches with nothing keeping them in step: a read uses the core's own copy if it has one,
// else memory; a write changes only the writer's own copy.

export function initialPlain(cores = 2, memValue = 4) {
  return { copies: Array(cores).fill(null), mem: memValue, latest: memValue };
}

/** One access with or without coherence. Returns { sys, step } with step.readValue and step.stale. */
export function plainAccess(sys, core, op, value, coherent) {
  if (coherent) {
    // Reuse the MESI model; carry `latest` alongside it.
    const r = access(sys.mesi, core, op, value);
    const latest = op === 'write' ? value : sys.latest;
    const copies = r.sys.values;
    const invalidated = r.step.moves.filter((m) => m.kind === 'remote' && m.to === 'I').map((m) => m.core);
    return {
      sys: { ...sys, mesi: r.sys, copies, mem: r.sys.mem, latest },
      step: { core, op, value, readValue: r.step.readValue, stale: false, invalidated, miss: !r.step.hit },
    };
  }
  const copies = [...sys.copies];
  if (op === 'read') {
    const miss = copies[core] === null;
    if (miss) copies[core] = sys.mem;
    const readValue = copies[core];
    return { sys: { ...sys, copies }, step: { core, op, readValue, stale: readValue !== sys.latest, invalidated: [], miss } };
  }
  copies[core] = value;
  return { sys: { ...sys, copies, latest: value }, step: { core, op, value, stale: false, invalidated: [], miss: false } };
}

/** A fresh two-mode system (the MESI state is carried for the coherent mode). */
export function initialPair(cores = 2, memValue = 4) {
  return { ...initialPlain(cores, memValue), mesi: initialSystem(cores, memValue) };
}

// ---- Snooping versus a directory ------------------------------------------------------------------
// A write to a line that `sharers` other caches hold, on a chip with `cores` cores.
// Snooping: the request is broadcast, so every other cache checks its tags.
// Directory: the request goes to the line's home, which sends invalidations only to the sharers.
export const snoopLookups = (cores) => cores - 1;
export const directoryInvalidations = (sharers) => sharers;

// ---- Interconnect hop counts ----------------------------------------------------------------------
// Average hops over all ordered pairs of nodes, counting a node to itself (0 hops).
export function ringAverageHops(n) {
  let sum = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) sum += Math.min(Math.abs(a - b), n - Math.abs(a - b));
  return sum / (n * n);
}
export function meshAverageHops(k) {
  let sum = 0;
  for (let a = 0; a < k * k; a++) {
    for (let b = 0; b < k * k; b++) sum += Math.abs((a % k) - (b % k)) + Math.abs(Math.floor(a / k) - Math.floor(b / k));
  }
  return sum / (k * k) ** 2;
}

// ---- Lock traffic ---------------------------------------------------------------------------------
// Test-and-set: every retry is a write, so (in this simple model) every retry can move the line.
export const testAndSetTransfers = (waiters, holdCycles, retryEvery) => (waiters * holdCycles) / retryEvery;

// ---- FENCE encodings (RISC-V Volume I, table of RV32I instructions) -------------------------------
// fm[31:28] pred[27:24] succ[23:20] rs1=0 funct3=000 rd=0 opcode=0001111; each set is I O R W, W = bit 0.
const SET_BITS = { i: 8, o: 4, r: 2, w: 1 };
const setBits = (s) => [...s].reduce((n, ch) => n | SET_BITS[ch], 0);
export function fenceEncoding(pred, succ, fm = 0) {
  return ((fm << 28) | (setBits(pred) << 24) | (setBits(succ) << 20) | 0b0001111) >>> 0;
}
export const hex32 = (n) => `0x${n.toString(16).toUpperCase().padStart(8, '0')}`;

// ---- Compare-and-swap built from LR/SC (the RISC-V manual's example) ------------------------------
// One attempt with no other core interfering: returns { a0, mem }, a0 = 0 on success, 1 on mismatch.
export function casOnce(mem, expected, desired) {
  if (mem !== expected) return { a0: 1, mem };
  return { a0: 0, mem: desired };
}
