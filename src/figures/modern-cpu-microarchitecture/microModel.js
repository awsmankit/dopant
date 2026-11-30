// Small models for the "Modern CPUs" chapter: in-order superscalar issue and SIMD strip-mining.
// Branch prediction is in branchModel.js, out-of-order scheduling and renaming in oooModel.js.

// ---- Superscalar issue ----
// Eight one-cycle instructions in program order. needsPrev[i] = true means instruction i uses the
// result of instruction i - 1. Each cycle the core starts, in order, up to `width` instructions; it
// stops at the first one whose input is not ready (its producer must have started in an earlier cycle).
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const DEFAULT_LINKS = [false, true, false, true, false, true, false, true];

export function issueInOrder(needsPrev, width) {
  const issue = needsPrev.map(() => null);
  let next = 0;
  let c = 0;
  while (next < needsPrev.length) {
    c++;
    let n = 0;
    while (next < needsPrev.length && n < width) {
      const blocked = needsPrev[next] && next > 0 && issue[next - 1] === c;
      if (blocked) break;
      issue[next] = c;
      next++;
      n++;
    }
  }
  const cycles = c;
  // rows[c - 1] = indices started in cycle c
  const rows = Array.from({ length: cycles }, (_, k) => issue.map((ic, i) => (ic === k + 1 ? i : -1)).filter((i) => i >= 0));
  return { issue, cycles, rows, ipc: needsPrev.length / cycles };
}

// ---- SIMD strip-mining ----
// RISC-V V: vsetvli returns vl. The specification requires vl = AVL when AVL <= VLMAX and vl = VLMAX
// when AVL >= 2 x VLMAX; in between, any vl from ceil(AVL / 2) to VLMAX is allowed. 'max' takes VLMAX
// (as many as fit); 'even' takes ceil(AVL / 2), the spec's own example of the alternative.
export function vlFor(avl, vlmax, policy = 'max') {
  if (avl <= vlmax) return avl;
  if (avl >= 2 * vlmax) return vlmax;
  return policy === 'even' ? Math.ceil(avl / 2) : vlmax;
}

/** The passes of the strip-mined loop: [{ start, vl }]. */
export function stripMine(n, vlmax, policy = 'max') {
  const passes = [];
  let start = 0;
  while (start < n) {
    const vl = vlFor(n - start, vlmax, policy);
    passes.push({ start, vl });
    start += vl;
  }
  return passes;
}
