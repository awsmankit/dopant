// False sharing: two cores each increment their own 8-byte counter, strictly alternating. Coherence
// works on whole 64-byte lines, so where the counters sit decides how often a line moves. Each increment
// is a read-modify-write, which a core performs by obtaining the line for writing (one MESI write), as in
// the chapter's worst-case model. Uses the tested MESI model, one instance per line.
import { initialSystem, access } from './mesiModel.js';

export const LINE_BYTES = 64;
export const COUNTER_BYTES = 8;
export const SLOTS_PER_LINE = LINE_BYTES / COUNTER_BYTES; // 8

export const lineOf = (slot) => Math.floor(slot / SLOTS_PER_LINE);

/**
 * Simulate `n` increments by each core, alternating core 0, core 1, core 0, ...
 * slots: [slot of counter[0], slot of counter[1]] (8-byte slots, numbered from 0 across consecutive lines).
 * Returns { steps, fetches, transfers, invalidations } where each step records the access and the line
 * states afterwards; fetches counts misses that had to bring the line in (from memory or the other core),
 * transfers counts those supplied by the other core.
 */
export function simulate(slots, n, { keepSteps = true, lines = 2 } = {}) {
  const sys = Array.from({ length: lines }, () => initialSystem(2, 0));
  const steps = [];
  let fetches = 0;
  let transfers = 0;
  let invalidations = 0;
  for (let k = 0; k < 2 * n; k++) {
    const core = k % 2;
    const line = lineOf(slots[core]);
    const r = access(sys[line], core, 'write', k + 1);
    sys[line] = r.sys;
    const fetched = r.step.bus === 'GetM';
    const inv = r.step.moves.filter((m) => m.kind === 'remote' && m.to === 'I').length;
    if (fetched) fetches += 1;
    if (fetched && r.step.source !== 'memory') transfers += 1;
    invalidations += inv;
    if (keepSteps) {
      steps.push({
        core,
        line,
        bus: r.step.bus,
        fetched,
        source: r.step.source,
        invalidated: inv > 0,
        states: sys.map((s) => [...s.states]),
        fetches,
      });
    }
  }
  return { steps, fetches, transfers, invalidations };
}

/** Bytes of memory the two counters occupy, counting whole lines touched. */
export function linesUsed(slots) {
  return new Set(slots.map(lineOf)).size;
}

/** Closed form of simulate(...).fetches for strictly alternating writes (checked against simulate in tests). */
export function fetchesFor(slots, n) {
  return lineOf(slots[0]) === lineOf(slots[1]) ? 2 * n : 2;
}
