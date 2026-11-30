// Pure maths for the "Boolean algebra and combinational building blocks" figures: gates, laws checked
// row by row, De Morgan's bubble pushing, truth table to sum of products, and Karnaugh-map neighbours.
// Tested in boolModel.test.js against hand-worked values.

export const AND = (a, b) => a & b;
export const OR = (a, b) => a | b;
export const NOT = (a) => 1 - a;

/** Bits of row `i` in an n-input truth table, most significant first: row 5 of 3 inputs is [1, 0, 1]. */
export function rowBits(i, n) {
  return Array.from({ length: n }, (_, k) => (i >> (n - 1 - k)) & 1);
}

/** Every row of an n-input table: [[0,0,0], [0,0,1], ...]. */
export const allRows = (n) => Array.from({ length: 2 ** n }, (_, i) => rowBits(i, n));

// ---- Laws, each checked on every row -------------------------------------------------------------

/**
 * Laws to check. `left` and `right` take the input bits [A, B, C] (2-input laws ignore C).
 * `trap` marks a tempting rule that is NOT a law, so the checker shows the rows where it fails.
 */
export const LAWS = [
  {
    id: 'demorgan-and',
    name: "De Morgan's law",
    leftText: '(AB)′',
    rightText: 'A′ + B′',
    n: 2,
    left: ([a, b]) => NOT(AND(a, b)),
    right: ([a, b]) => OR(NOT(a), NOT(b)),
  },
  {
    id: 'demorgan-or',
    name: "De Morgan's law",
    leftText: '(A + B)′',
    rightText: 'A′B′',
    n: 2,
    left: ([a, b]) => NOT(OR(a, b)),
    right: ([a, b]) => AND(NOT(a), NOT(b)),
  },
  {
    id: 'distributive-and',
    name: 'Distributive law',
    leftText: 'A(B + C)',
    rightText: 'AB + AC',
    n: 3,
    left: ([a, b, c]) => AND(a, OR(b, c)),
    right: ([a, b, c]) => OR(AND(a, b), AND(a, c)),
  },
  {
    id: 'distributive-or',
    name: 'Distributive law (OR form)',
    leftText: 'A + BC',
    rightText: '(A + B)(A + C)',
    n: 3,
    left: ([a, b, c]) => OR(a, AND(b, c)),
    right: ([a, b, c]) => AND(OR(a, b), OR(a, c)),
  },
  {
    id: 'trap-demorgan',
    name: 'Not a law',
    leftText: '(AB)′',
    rightText: 'A′B′',
    n: 2,
    trap: true,
    left: ([a, b]) => NOT(AND(a, b)),
    right: ([a, b]) => AND(NOT(a), NOT(b)),
  },
];

/** Every row of the law's table with both sides: [{ bits, left, right, same }]. */
export function checkLaw(law) {
  return allRows(law.n).map((bits) => {
    const left = law.left(bits);
    const right = law.right(bits);
    return { bits, left, right, same: left === right };
  });
}

export const lawHolds = (law) => checkLaw(law).every((r) => r.same);

// ---- De Morgan: push the bubble -------------------------------------------------------------------

/**
 * The two drawings of one gate. `start` is 'NAND' or 'NOR'.
 *   NAND = AND with a bubble on the output  = OR with bubbles on both inputs
 *   NOR  = OR with a bubble on the output   = AND with bubbles on both inputs
 * `pushed` false = bubble on the output, true = bubbles on the inputs.
 */
export function bubbleForm(start, pushed) {
  const nand = start === 'NAND';
  if (!pushed) return { body: nand ? 'AND' : 'OR', bubbles: 'output', text: nand ? '(AB)′' : '(A + B)′' };
  return { body: nand ? 'OR' : 'AND', bubbles: 'inputs', text: nand ? 'A′ + B′' : 'A′B′' };
}

/** Output of a drawn form: body gate with its bubbles. */
export function evalForm(form, a, b) {
  const g = form.body === 'AND' ? AND : OR;
  return form.bubbles === 'output' ? NOT(g(a, b)) : g(NOT(a), NOT(b));
}

// ---- Truth table to sum of products ---------------------------------------------------------------

export const VARS3 = ['A', 'B', 'C'];

/** The 3-input majority function: 1 when at least two inputs are 1 (rows 3, 5, 6, 7). */
export const MAJORITY = [0, 0, 0, 1, 0, 1, 1, 1];

/** The AND term that is 1 on exactly row `i`: row 3 (011) is A′BC. */
export function mintermText(i, vars = VARS3) {
  return rowBits(i, vars.length)
    .map((bit, k) => (bit ? vars[k] : `${vars[k]}′`))
    .join('');
}

/** Rows whose output is 1. */
export const onRows = (outputs) => outputs.flatMap((v, i) => (v === 1 ? [i] : []));

/** The sum of products read straight off the table: one AND term per 1-row, joined by OR. */
export function canonicalSop(outputs, vars = VARS3) {
  const rows = onRows(outputs);
  if (rows.length === 0) return '0';
  if (rows.length === outputs.length) return '1';
  return rows.map((i) => mintermText(i, vars)).join(' + ');
}

// A product term ("cube") over n variables: `care` has a 1 for each variable that appears, `value` says
// whether it appears plain (1) or with a bar (0). Bits are numbered as in rowBits: the first variable is
// the most significant.
const covers = (cube, row) => (row & cube.care) === cube.value;

function allCubes(n) {
  const cubes = [];
  const full = 2 ** n - 1;
  for (let care = 0; care <= full; care++) {
    for (let value = 0; value <= full; value++) {
      if ((value & ~care) === 0) cubes.push({ care, value });
    }
  }
  return cubes;
}

/** The literal count of a cube (how many variables it keeps). */
export const cubeLiterals = (cube, n = 3) => rowBits(cube.care, n).reduce((s, b) => s + b, 0);

/** Text of a product term: { care: 0b011, value: 0b011 } over A, B, C is "BC". */
export function cubeText(cube, vars = VARS3) {
  const n = vars.length;
  const care = rowBits(cube.care, n);
  const val = rowBits(cube.value, n);
  const t = care.map((c, k) => (c ? (val[k] ? vars[k] : `${vars[k]}′`) : '')).join('');
  return t || '1';
}

/**
 * An exact minimal sum of products for a small table (n ≤ 3; brute force): the fewest terms, then the fewest
 * literals, built only from prime implicants (the largest groups). Returns { constant, terms }.
 */
export function minimalSop(outputs) {
  const n = Math.log2(outputs.length);
  const ones = onRows(outputs);
  if (ones.length === 0) return { constant: 0, terms: [] };
  if (ones.length === outputs.length) return { constant: 1, terms: [] };
  const implicants = allCubes(n).filter((c) => outputs.every((v, row) => !covers(c, row) || v === 1));
  const primes = implicants.filter(
    (c) => !implicants.some((d) => d !== c && (d.care & c.care) === d.care && d.care !== c.care && (c.value & d.care) === d.value),
  );
  let best = null;
  const total = primes.length;
  for (let mask = 1; mask < 2 ** total; mask++) {
    const chosen = primes.filter((_, k) => mask & (1 << k));
    if (!ones.every((row) => chosen.some((c) => covers(c, row)))) continue;
    const lits = chosen.reduce((s, c) => s + cubeLiterals(c, n), 0);
    if (!best || chosen.length < best.terms.length || (chosen.length === best.terms.length && lits < best.lits)) {
      best = { terms: chosen, lits };
    }
  }
  const terms = [...best.terms].sort((x, y) => cubeLiterals(x, n) - cubeLiterals(y, n) || y.care - x.care || y.value - x.value);
  return { constant: null, terms };
}

export function sopText(result, vars = VARS3) {
  if (result.constant !== null) return String(result.constant);
  return result.terms.map((t) => cubeText(t, vars)).join(' + ');
}

/** Rows a term covers (for highlighting the table). */
export const rowsOf = (cube, n = 3) => Array.from({ length: 2 ** n }, (_, r) => r).filter((r) => covers(cube, r));

// ---- Karnaugh-map neighbours ----------------------------------------------------------------------

/** Column orders for the BC axis of a 3-input map (2 rows for A, 4 columns for BC). */
export const ORDERS = { gray: [0, 1, 3, 2], binary: [0, 1, 2, 3] };

/** How many bits differ between two codes. */
export function bitsDiffer(x, y) {
  let d = x ^ y;
  let n = 0;
  while (d) {
    n += d & 1;
    d >>= 1;
  }
  return n;
}

/** The row number (A B C) shown in map cell (r, c) for a column order. */
export const cellRow = (r, c, order) => r * 4 + order[c];

/**
 * The neighbours of cell (r, c) on a 2 × 4 map whose edges wrap round:
 * [{ r, c, side, differ }], where `differ` is how many of A, B, C change.
 */
export function neighbours(r, c, order) {
  const here = cellRow(r, c, order);
  const list = [
    { r, c: (c + 3) % 4, side: c === 0 ? 'left (wraps)' : 'left' },
    { r, c: (c + 1) % 4, side: c === 3 ? 'right (wraps)' : 'right' },
    { r: 1 - r, c, side: r === 0 ? 'below' : 'above' },
  ];
  return list.map((n) => ({ ...n, differ: bitsDiffer(here, cellRow(n.r, n.c, order)) }));
}

/** Every side-by-side pair on the map (12 for 2 × 4 with wrap), with how many bits differ. */
export function allPairs(order) {
  const pairs = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      pairs.push({ a: [r, c], b: [r, (c + 1) % 4], differ: bitsDiffer(cellRow(r, c, order), cellRow(r, (c + 1) % 4, order)) });
    }
  }
  for (let c = 0; c < 4; c++) pairs.push({ a: [0, c], b: [1, c], differ: bitsDiffer(cellRow(0, c, order), cellRow(1, c, order)) });
  return pairs;
}

/** A group of 2^k cells drops k variables: the size of a group must be a power of two. */
export const isPowerOfTwo = (n) => n > 0 && (n & (n - 1)) === 0;

/**
 * Put the input values into an expression's text, with a dot for each hidden AND:
 * substitute('(A + B)(A + C)', [1, 0, 1]) is '(1 + 0)·(1 + 1)'.
 */
export function substitute(text, bits) {
  return text
    .replace(/([A-C′)])(?=[A-C(])/g, '$1·')
    .replace(/[A-C]/g, (v) => String(bits['ABC'.indexOf(v)]));
}
