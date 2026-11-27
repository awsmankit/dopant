import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BCD_GE5, minimise, sopText, totalLiterals, evalSop, groupRects, primeImplicants, termText, cellMinterm } from './kmapModel.js';

const agrees = (cells, res) => cells.every((v, m) => v === 'X' || evalSop(res, m) === v);

test('BCD >= 5 with don\'t-cares is A + BD + BC (5 literals), as the chapter says', () => {
  const r = minimise(BCD_GE5, true);
  assert.deepEqual(new Set(r.terms.map(termText)), new Set(['A', 'BD', 'BC']));
  assert.equal(totalLiterals(r), 5);
  assert.ok(agrees(BCD_GE5, r));
  // the three prime implicants Quine-McCluskey finds
  assert.deepEqual(new Set(primeImplicants(BCD_GE5).map(termText)), new Set(['A', 'BD', 'BC']));
  // outputs 1 on every unused code 10..15
  for (let m = 10; m < 16; m++) assert.equal(evalSop(r, m), 1);
});

test('treating the X cells as 0 gives A′BD + A′BC + AB′C′ (9 literals)', () => {
  const r = minimise(BCD_GE5, false);
  assert.deepEqual(new Set(r.terms.map(termText)), new Set(['A′BD', 'A′BC', 'AB′C′']));
  assert.equal(totalLiterals(r), 9);
  const strict = BCD_GE5.map((v) => (v === 'X' ? 0 : v));
  assert.ok(strict.every((v, m) => evalSop(r, m) === v));
});

test('minimiser is correct for 2000 random maps', () => {
  let s = 7;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let k = 0; k < 2000; k++) {
    const cells = Array.from({ length: 16 }, () => { const x = rnd(); return x < 0.4 ? 0 : x < 0.8 ? 1 : 'X'; });
    const r = minimise(cells, true);
    assert.ok(agrees(cells, r), JSON.stringify(cells));
  }
});

test('constants and the wrap-around groups', () => {
  assert.equal(sopText(minimise(Array(16).fill(0))), '0');
  assert.equal(sopText(minimise(Array(16).fill(1))), '1');
  // the four corners: B′D′
  const corners = Array(16).fill(0);
  for (const [r, c] of [[0, 0], [0, 3], [3, 0], [3, 3]]) corners[cellMinterm(r, c)] = 1;
  const r = minimise(corners);
  assert.equal(sopText(r), 'B′D′');
  assert.equal(groupRects(r.terms[0]).length, 4);
});

test('Gray order on the map: minterm numbers of the chapter figure', () => {
  assert.deepEqual([0, 1, 2, 3].map((c) => cellMinterm(1, c)), [4, 5, 7, 6]);
  assert.deepEqual([0, 1, 2, 3].map((r) => cellMinterm(r, 0)), [0, 4, 12, 8]);
});
