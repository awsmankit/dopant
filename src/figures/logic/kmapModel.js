// Model for the kmap-bcd-ge5 figure: a 4-variable Karnaugh map and an exact two-level minimiser
// (all prime implicants, then a minimum cover by branch and bound: fewest terms, then fewest literals).
// Variables are A B C D with A the most significant bit: minterm m = 8A + 4B + 2C + D.

export const VARS = ['A', 'B', 'C', 'D'];
export const GRAY = [0, 1, 3, 2]; // K-map row/column order: 00, 01, 11, 10

/** Minterm number of the cell at K-map row r (AB) and column c (CD). */
export const cellMinterm = (r, c) => GRAY[r] * 4 + GRAY[c];

/** "BCD digit is 5 or more": 1 for 5..9, 0 for 0..4, don't-care (X) for 10..15. */
export const BCD_GE5 = Array.from({ length: 16 }, (_, m) => (m >= 10 ? 'X' : m >= 5 ? 1 : 0));

// A cube is { mask, value }: bits set in mask are fixed literals with the bit in value.
const covers = (cube, m) => (m & cube.mask) === cube.value;
const mintermsOf = (cube) => Array.from({ length: 16 }, (_, m) => m).filter((m) => covers(cube, m));
export const literalCount = (cube) => [8, 4, 2, 1].filter((b) => cube.mask & b).length;

/** Every cube whose cells are all 1 or (if useDontCares) X, that is not inside a bigger such cube. */
export function primeImplicants(cells, useDontCares = true) {
  const ok = (m) => cells[m] === 1 || (useDontCares && cells[m] === 'X');
  const implicants = [];
  for (let mask = 0; mask < 16; mask++) {
    for (let value = 0; value < 16; value++) {
      if ((value & ~mask) !== 0) continue;
      const cube = { mask, value };
      const ms = mintermsOf(cube);
      if (ms.every(ok) && ms.some((m) => cells[m] === 1)) implicants.push(cube);
    }
  }
  // prime: no other implicant strictly contains it (fewer fixed bits that agree)
  return implicants.filter(
    (c) => !implicants.some((d) => d !== c && (d.mask & c.mask) === d.mask && d.mask !== c.mask && (c.value & d.mask) === d.value),
  );
}

/** Minimum sum of products. Returns { terms: [cube], constant: 0 | 1 | null }. */
export function minimise(cells, useDontCares = true) {
  const ones = cells.map((v, m) => (v === 1 ? m : -1)).filter((m) => m >= 0);
  if (ones.length === 0) return { terms: [], constant: 0 };
  const primes = primeImplicants(cells, useDontCares);
  if (primes.some((p) => p.mask === 0)) return { terms: [{ mask: 0, value: 0 }], constant: 1 };
  // deterministic order: bigger groups first, then by position
  primes.sort((a, b) => literalCount(a) - literalCount(b) || a.mask - b.mask || a.value - b.value);
  let best = null;
  const cost = (sel) => [sel.length, sel.reduce((s, p) => s + literalCount(p), 0)];
  const better = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  function search(sel, uncovered) {
    if (best && !better(cost(sel), best.cost) && sel.length >= best.cost[0]) return;
    if (uncovered.length === 0) {
      const c = cost(sel);
      if (!best || better(c, best.cost)) best = { sel: sel.slice(), cost: c };
      return;
    }
    // branch on the uncovered minterm with the fewest covering primes
    let pick = null;
    for (const m of uncovered) {
      const opts = primes.filter((p) => covers(p, m));
      if (!pick || opts.length < pick.opts.length) pick = { m, opts };
    }
    for (const p of pick.opts) {
      sel.push(p);
      search(sel, uncovered.filter((m) => !covers(p, m)));
      sel.pop();
    }
  }
  search([], ones);
  const order = (a, b) => literalCount(a) - literalCount(b) || a.mask - b.mask || a.value - b.value;
  return { terms: best.sel.slice().sort(order), constant: null };
}

/** A term as text, e.g. "A′BD" (′ marks a complemented variable). */
export function termText(cube) {
  if (cube.mask === 0) return '1';
  return VARS.map((v, i) => {
    const bit = 8 >> i;
    if (!(cube.mask & bit)) return '';
    return cube.value & bit ? v : `${v}′`;
  }).join('');
}

export function sopText(result) {
  if (result.constant === 0) return '0';
  if (result.constant === 1) return '1';
  return result.terms.map(termText).join(' + ');
}

export const totalLiterals = (result) => (result.constant === null ? result.terms.reduce((s, t) => s + literalCount(t), 0) : 0);

/** Value of the sum of products at minterm m. */
export const evalSop = (result, m) => (result.constant !== null ? result.constant : result.terms.some((t) => covers(t, m)) ? 1 : 0);

/**
 * Where a group sits on the map: rectangles in (row, col) grid units, split where the group wraps
 * round an edge. Returns [{ r0, r1, c0, c1, openTop, openBottom, openLeft, openRight }].
 */
export function groupRects(cube) {
  const rows = [0, 1, 2, 3].filter((r) => (((GRAY[r] << 2) & cube.mask) === (cube.value & cube.mask & 12)));
  const cols = [0, 1, 2, 3].filter((c) => ((GRAY[c] & cube.mask) === (cube.value & cube.mask & 3)));
  const runs = (set) => {
    if (set.length === 4) return [{ a: 0, b: 3, openA: false, openB: false }];
    if (set.length === 2 && set[0] === 0 && set[1] === 3) return [{ a: 0, b: 0, openA: true, openB: false }, { a: 3, b: 3, openA: false, openB: true }];
    return [{ a: set[0], b: set[set.length - 1], openA: false, openB: false }];
  };
  const out = [];
  for (const r of runs(rows)) {
    for (const c of runs(cols)) {
      out.push({ r0: r.a, r1: r.b, c0: c.a, c1: c.b, openTop: r.openA, openBottom: r.openB, openLeft: c.openA, openRight: c.openB });
    }
  }
  return out;
}

/** Gate cost of a two-level SOP with complemented inputs available: AND gates for multi-literal terms plus one OR. */
export function gateCount(result) {
  if (result.constant !== null) return 0;
  const ands = result.terms.filter((t) => literalCount(t) > 1).length;
  return ands + (result.terms.length > 1 ? 1 : 0);
}
