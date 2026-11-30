// Two-core litmus tests (store buffering and message passing) under three memory models, decided the way
// the RISC-V specification defines RVWMO (Volume I, chapter 18): an execution is allowed if there is one
// global memory order of all four memory operations that
//   1. keeps every pair the model preserves (its "preserved program order"), and
//   2. gives every load the value of the latest store to that address before it in the global order, or
//      of an earlier store by its own core in program order (the load value axiom; store forwarding).
// The three models differ only in which same-core pairs they keep:
//   SC     sequential consistency: every pair, in program order;
//   TSO    total store order (x86, RISC-V Ztso): every pair except an earlier store and a later load;
//   RVWMO  RISC-V weak memory ordering: for these tests (different addresses, no dependencies, no
//          acquire/release bits) only the pairs a FENCE orders (PPO rule 4).
// A FENCE pred,succ keeps an earlier operation of a kind in pred before a later one of a kind in succ, in
// every model. Same-address rule 1 (a later store to the same address stays later) is also applied,
// though neither test has two accesses to one address on the same core.

export const MODELS = {
  sc: { name: 'SC', long: 'Sequential consistency' },
  tso: { name: 'TSO', long: 'Total store order (x86)' },
  rvwmo: { name: 'RVWMO', long: 'RISC-V weak memory ordering' },
};

export const TESTS = {
  sb: {
    name: 'Store buffering',
    ops: [
      { id: 'a', core: 0, kind: 'W', addr: 'x', val: 1, text: 'x = 1' },
      { id: 'b', core: 0, kind: 'R', addr: 'y', reg: 'r1', text: 'r1 = y' },
      { id: 'c', core: 1, kind: 'W', addr: 'y', val: 1, text: 'y = 1' },
      { id: 'd', core: 1, kind: 'R', addr: 'x', reg: 'r2', text: 'r2 = x' },
    ],
    fences: [
      { core: 0, after: 'a', pred: 'W', succ: 'R', text: 'fence w,r' },
      { core: 1, after: 'c', pred: 'W', succ: 'R', text: 'fence w,r' },
    ],
    // the surprising outcome the lesson is about
    surprise: '0,0',
  },
  mp: {
    name: 'Message passing',
    ops: [
      { id: 'a', core: 0, kind: 'W', addr: 'x', val: 1, text: 'x = 1', note: 'data' },
      { id: 'b', core: 0, kind: 'W', addr: 'y', val: 1, text: 'y = 1', note: 'flag' },
      { id: 'c', core: 1, kind: 'R', addr: 'y', reg: 'r1', text: 'r1 = y', note: 'flag' },
      { id: 'd', core: 1, kind: 'R', addr: 'x', reg: 'r2', text: 'r2 = x', note: 'data' },
    ],
    fences: [
      { core: 0, after: 'a', pred: 'W', succ: 'W', text: 'fence w,w' },
      { core: 1, after: 'c', pred: 'R', succ: 'R', text: 'fence r,r' },
    ],
    surprise: '1,0',
  },
};

export const OUTCOMES = ['0,0', '0,1', '1,0', '1,1'];

const byId = (test) => Object.fromEntries(test.ops.map((o, i) => [o.id, { ...o, index: i }]));

/**
 * The same-core pairs [earlier, later] the model must keep in order, with the reason.
 * fencesOn: [bool for core 0's fence, bool for core 1's fence].
 */
export function keptPairs(test, model, fencesOn = [false, false]) {
  const pairs = [];
  for (const core of [0, 1]) {
    const ops = test.ops.filter((o) => o.core === core);
    for (let i = 0; i < ops.length; i++) {
      for (let j = i + 1; j < ops.length; j++) {
        const a = ops[i];
        const b = ops[j];
        const fence = test.fences.find((f) => f.core === core && fencesOn[core]);
        const fenced =
          fence &&
          ops.findIndex((o) => o.id === fence.after) >= i &&
          ops.findIndex((o) => o.id === fence.after) < j &&
          fence.pred.includes(a.kind) &&
          fence.succ.includes(b.kind);
        let why = null;
        if (fenced) why = 'fence';
        else if (a.addr === b.addr && b.kind === 'W') why = 'same address';
        else if (model === 'sc') why = 'program order';
        else if (model === 'tso' && !(a.kind === 'W' && b.kind === 'R')) why = 'program order';
        if (why) pairs.push({ from: a.id, to: b.id, why });
      }
    }
  }
  return pairs;
}

/** Register values produced by a global memory order (an array of op ids). */
export function outcomeOf(test, order) {
  const ops = byId(test);
  const pos = Object.fromEntries(order.map((id, k) => [id, k]));
  const regs = {};
  for (const id of order) {
    const ld = ops[id];
    if (ld.kind !== 'R') continue;
    // candidate stores: same address, before the load in the global order, or earlier on the same core
    const cands = test.ops.filter(
      (s) => s.kind === 'W' && s.addr === ld.addr && (pos[s.id] < pos[id] || (s.core === ld.core && ops[s.id].index < ld.index)),
    );
    cands.sort((p, q) => pos[p.id] - pos[q.id]);
    regs[ld.reg] = cands.length ? cands[cands.length - 1].val : 0;
  }
  return regs;
}

export const outcomeKey = (regs) => `${regs.r1},${regs.r2}`;

/** Pairs the order breaks (the later op placed before the earlier one). */
export function brokenPairs(test, model, fencesOn, order) {
  const pos = Object.fromEntries(order.map((id, k) => [id, k]));
  return keptPairs(test, model, fencesOn).filter((p) => pos[p.from] > pos[p.to]);
}

function permutations(xs) {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

export const ALL_ORDERS = permutations(['a', 'b', 'c', 'd']);

/**
 * For each of the four outcomes, an allowed global order that produces it, or null when the model
 * forbids that outcome. Orders are tried in a fixed sequence, so the witness is stable.
 */
export function allowedOutcomes(test, model, fencesOn = [false, false]) {
  const res = Object.fromEntries(OUTCOMES.map((k) => [k, null]));
  for (const order of ALL_ORDERS) {
    if (brokenPairs(test, model, fencesOn, order).length) continue;
    const k = outcomeKey(outcomeOf(test, order));
    if (!res[k]) res[k] = order;
  }
  return res;
}

/** Any global order that produces an outcome, ignoring every model rule (null if none does). */
export function anyOrderFor(test, key) {
  return ALL_ORDERS.find((o) => outcomeKey(outcomeOf(test, o)) === key) ?? null;
}
