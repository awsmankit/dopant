// The VALID/READY handshake (AMBA AXI): a transfer happens at a rising clock edge where VALID and
// READY are both high. Cycle i lies between edge T(i) and edge T(i+1); signals change just after an
// edge and are sampled at the next one, so a transfer "in cycle i" happens at edge T(i+1).

/** The chapter's three cases on one diagram: VALID first, READY first, both together. */
export const THREE_CASES = {
  valid: [0, 1, 1, 0, 0, 1, 0, 0, 1, 0],
  ready: [0, 0, 1, 0, 1, 1, 0, 0, 1, 0],
};

const runStart = (sig, i) => {
  let s = i;
  while (s > 0 && sig[s - 1]) s--;
  return s;
};

/**
 * Simulate a source that has items D0, D1, ... to send. Returns one entry per cycle:
 * { valid, ready, item (index shown on the data bus, or null), transfer, wait, violation, order }.
 */
export function simulate(valid, ready) {
  const out = [];
  let item = 0;
  let pending = false; // VALID was high at the last edge without a transfer
  for (let i = 0; i < valid.length; i++) {
    const v = !!valid[i];
    const r = !!ready[i];
    const violation = pending && !v ? 'VALID dropped before the transfer' : null;
    const transfer = v && r;
    let order = null;
    if (transfer) {
      // restart the VALID run after a previous transfer in the same run
      let vs = runStart(valid, i);
      for (let j = i - 1; j >= vs; j--) if (out[j]?.transfer) { vs = j + 1; break; }
      const rs = runStart(ready, i);
      if (i > 0 && out[i - 1].transfer) order = 'back-to-back';
      else order = vs < rs ? 'valid-first' : rs < vs ? 'ready-first' : 'together';
    }
    out.push({ valid: v, ready: r, item: v ? item : null, transfer, wait: v && !r, violation, order, edge: i + 1 });
    if (transfer) item++;
    pending = v && !r;
  }
  return out;
}

export function summary(cycles) {
  return {
    transfers: cycles.filter((c) => c.transfer).length,
    waits: cycles.filter((c) => c.wait).length,
    violations: cycles.filter((c) => c.violation).length,
  };
}
