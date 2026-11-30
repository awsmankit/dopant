// Stable-state MESI for one cache line shared by a few cores on a snooping bus.
//
// The version is the snooping MESI protocol of Sorin, Hill and Wood, A Primer on Memory Consistency and
// Cache Coherence (2011), section 7.3, plus the Upgrade transaction the Primer lists in table 6.4 and
// discusses in section 7.2.3 for the S-to-M change:
//   GetS     a read miss asks for a readable copy;
//   GetM     a write miss asks for the only, writable copy (often called "read for ownership");
//   Upgrade  a core that already holds S asks the others to drop their copies; no data moves.
// As in the Primer, E is an ownership state: a cache holding the line in E or M supplies the data;
// otherwise memory (the shared last-level cache or DRAM) does. M -> S on another core's GetS also writes
// the dirty data back to memory. Simplifications: one line, no transient states, no evictions, so "does
// anyone else have it?" is exact rather than the Primer's conservative tracking.

export const STATES = ['M', 'E', 'S', 'I'];

export const STATE_INFO = {
  M: 'Modified: the only copy, and changed (memory is out of date). May read and write.',
  E: 'Exclusive: the only copy, unchanged. May read; a write needs no bus message.',
  S: 'Shared: read-only; other caches may also hold it.',
  I: 'Invalid: no usable copy here. Any access misses.',
};

export const BUS_WORDS = {
  GetS: 'read request',
  GetM: 'read for ownership',
  Upgrade: 'upgrade: others drop their copies',
};

/** Initial system: every cache Invalid, memory holds `memValue`. */
export function initialSystem(cores = 3, memValue = 4) {
  return { states: Array(cores).fill('I'), values: Array(cores).fill(null), mem: memValue };
}

/**
 * Apply one access. op is 'read' or 'write'; for a write, `value` is stored.
 * Returns { sys, step } where step describes what happened:
 *   bus: null | 'GetS' | 'GetM' | 'Upgrade'
 *   hit: whether the requesting core already had the permission it needed
 *   source: where the data came from on a miss: 'memory' | core index | null (hit or Upgrade)
 *   writeback: whether a dirty copy was written back to memory
 *   moves: [{ core, from, to, kind: 'local' | 'remote', event }] for every cache the access touched
 *   readValue: for a read, the value the core gets
 */
export function access(sys, core, op, value) {
  const states = [...sys.states];
  const values = [...sys.values];
  let mem = sys.mem;
  const before = states[core];
  const others = states.map((_, i) => i).filter((i) => i !== core);
  const owner = others.find((i) => states[i] === 'M' || states[i] === 'E');
  const anyOther = others.some((i) => states[i] !== 'I');
  const moves = [];
  let bus = null;
  let hit = false;
  let source = null;
  let writeback = false;

  if (op === 'read') {
    if (before !== 'I') {
      hit = true;
      moves.push({ core, from: before, to: before, kind: 'local', event: 'read' });
    } else {
      bus = 'GetS';
      source = owner !== undefined ? owner : 'memory';
      if (owner !== undefined && states[owner] === 'M') {
        writeback = true;
        mem = values[owner];
      }
      const to = anyOther ? 'S' : 'E';
      moves.push({ core, from: 'I', to, kind: 'local', event: anyOther ? 'read, others have it' : 'read, no other copy' });
      for (const i of others) if (states[i] !== 'I') moves.push({ core: i, from: states[i], to: 'S', kind: 'remote', event: 'remote read' });
      values[core] = owner !== undefined ? values[owner] : mem;
    }
  } else {
    if (before === 'M' || before === 'E') {
      hit = true;
      moves.push({ core, from: before, to: 'M', kind: 'local', event: before === 'E' ? 'write, silent' : 'write' });
    } else {
      bus = before === 'S' ? 'Upgrade' : 'GetM';
      if (before === 'I') source = owner !== undefined ? owner : 'memory';
      moves.push({ core, from: before, to: 'M', kind: 'local', event: before === 'S' ? 'write, upgrade' : 'write, read for ownership' });
      for (const i of others) if (states[i] !== 'I') moves.push({ core: i, from: states[i], to: 'I', kind: 'remote', event: 'remote write' });
    }
    values[core] = value;
  }

  for (const m of moves) {
    states[m.core] = m.to;
    if (m.to === 'I') values[m.core] = null;
  }
  return {
    sys: { states, values, mem },
    step: { core, op, value, bus, hit, source, writeback, moves, readValue: op === 'read' ? values[core] : undefined },
  };
}

/** Run a list of { core, op, value } from a fresh system. Returns { sys, steps }. */
export function run(trace, cores = 3, memValue = 4) {
  let sys = initialSystem(cores, memValue);
  const steps = [];
  for (const a of trace) {
    const r = access(sys, a.core, a.op, a.value);
    sys = r.sys;
    steps.push({ ...r.step, states: [...sys.states], mem: sys.mem });
  }
  return { sys, steps };
}

/** Single writer or many readers: an M or E copy is never beside another valid copy. */
export function swmrHolds(states) {
  const valid = states.filter((s) => s !== 'I').length;
  const exclusive = states.filter((s) => s === 'M' || s === 'E').length;
  return exclusive === 0 || (exclusive === 1 && valid === 1);
}

/** The value a read by any core would return right now (the coherent value). */
export function coherentValue(sys) {
  const m = sys.states.findIndex((s) => s === 'M');
  return m >= 0 ? sys.values[m] : sys.mem;
}

/** The chapter's worked trace on two cores (a third core, if present, stays Invalid). */
export const CHAPTER_TRACE = [
  { core: 0, op: 'read' },
  { core: 1, op: 'read' },
  { core: 0, op: 'write', value: 5 },
  { core: 1, op: 'read' },
  { core: 1, op: 'write', value: 6 },
  { core: 0, op: 'write', value: 7 },
];

/** Plain-language sentence for a step. */
export function describe(step) {
  const c = `Core ${step.core}`;
  const src = step.source === 'memory' ? 'memory' : step.source !== null ? `core ${step.source}` : null;
  const inv = step.moves.filter((m) => m.kind === 'remote' && m.to === 'I').map((m) => m.core);
  const toS = step.moves.filter((m) => m.kind === 'remote' && m.to === 'S' && m.from !== 'S').map((m) => m.core);
  const me = step.moves.find((m) => m.kind === 'local');
  const verb = step.op === 'read' ? 'reads A' : `writes A = ${step.value}`;
  const list = (xs) => xs.map((i, k) => `${k ? 'core' : 'Core'} ${i}`).join(' and ');
  if (step.hit) {
    if (me.from === 'E' && me.to === 'M') return `${c} ${verb}. It holds the only copy in E, so E becomes M silently: no bus message.`;
    return `${c} ${verb}. Hit in ${me.from}: no bus message.`;
  }
  let s = `${c} ${verb}: ${me.from} to ${me.to}, bus message ${step.bus} (${BUS_WORDS[step.bus]}).`;
  if (step.bus === 'Upgrade') s += ' It already has the data, so only permission is needed.';
  else if (src) s += ` The data comes from ${src}${step.writeback ? ', which also writes its changed copy back to memory' : ''}.`;
  if (inv.length) s += ` ${list(inv)} ${inv.length > 1 ? 'go' : 'goes'} to I.`;
  if (toS.length) s += ` ${list(toS)} ${toS.length > 1 ? 'drop' : 'drops'} to S.`;
  if (step.op === 'read' && me.to === 'E') s += ' No one else has it, so it arrives in E.';
  return s;
}
