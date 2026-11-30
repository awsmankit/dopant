import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AND, OR, NOT, rowBits, allRows, LAWS, checkLaw, lawHolds, bubbleForm, evalForm,
  MAJORITY, mintermText, canonicalSop, minimalSop, sopText, rowsOf, cubeText,
  ORDERS, bitsDiffer, neighbours, allPairs, cellRow, isPowerOfTwo,
} from './boolModel.js';

test('gates follow their truth tables', () => {
  assert.deepEqual([AND(0, 0), AND(0, 1), AND(1, 0), AND(1, 1)], [0, 0, 0, 1]);
  assert.deepEqual([OR(0, 0), OR(0, 1), OR(1, 0), OR(1, 1)], [0, 1, 1, 1]);
  assert.deepEqual([NOT(0), NOT(1)], [1, 0]);
});

test('rows are numbered in binary, A most significant', () => {
  assert.deepEqual(rowBits(5, 3), [1, 0, 1]);
  assert.deepEqual(rowBits(3, 3), [0, 1, 1]);
  assert.equal(allRows(3).length, 8);
  assert.equal(allRows(2).length, 4);
});

test('the real laws hold on every row, the trap fails on two rows', () => {
  for (const law of LAWS) assert.equal(lawHolds(law), !law.trap, law.id);
  const trap = LAWS.find((l) => l.trap);
  // (AB)' versus A'B': they differ at AB = 01 and 10 (left 1, right 0)
  const bad = checkLaw(trap).filter((r) => !r.same).map((r) => r.bits.join(''));
  assert.deepEqual(bad, ['01', '10']);
  // distributive, hand-worked row A=1,B=0,C=1: A(B+C)=1, AB+AC=0+1=1
  const dist = checkLaw(LAWS.find((l) => l.id === 'distributive-and'));
  assert.deepEqual(dist[5], { bits: [1, 0, 1], left: 1, right: 1, same: true });
});

test('pushing the bubble swaps AND and OR and keeps the output', () => {
  assert.deepEqual(bubbleForm('NAND', false), { body: 'AND', bubbles: 'output', text: '(AB)′' });
  assert.deepEqual(bubbleForm('NAND', true), { body: 'OR', bubbles: 'inputs', text: 'A′ + B′' });
  assert.deepEqual(bubbleForm('NOR', true), { body: 'AND', bubbles: 'inputs', text: 'A′B′' });
  for (const start of ['NAND', 'NOR']) {
    const before = bubbleForm(start, false);
    const after = bubbleForm(start, true);
    for (const [a, b] of allRows(2)) assert.equal(evalForm(before, a, b), evalForm(after, a, b));
  }
  // NAND is 0 only for 11; NOR is 1 only for 00
  assert.deepEqual(allRows(2).map(([a, b]) => evalForm(bubbleForm('NAND', false), a, b)), [1, 1, 1, 0]);
  assert.deepEqual(allRows(2).map(([a, b]) => evalForm(bubbleForm('NOR', false), a, b)), [1, 0, 0, 0]);
});

test('majority: the table gives four minterms, which shrink to AB + AC + BC', () => {
  assert.equal(mintermText(3), 'A′BC');
  assert.equal(mintermText(0), 'A′B′C′');
  assert.equal(canonicalSop(MAJORITY), 'A′BC + AB′C + ABC′ + ABC');
  const min = minimalSop(MAJORITY);
  assert.equal(sopText(min), 'AB + AC + BC');
  // each term covers two rows
  assert.deepEqual(min.terms.map((t) => rowsOf(t)), [[6, 7], [5, 7], [3, 7]]);
});

test('minimal sums of products on hand-worked tables', () => {
  // Check yourself 3: 1s at rows 1, 3, 5, 6, 7 -> C + AB
  assert.equal(sopText(minimalSop([0, 1, 0, 1, 0, 1, 1, 1])), 'C + AB');
  // rows 1 and 6: no merging possible
  const t = [0, 1, 0, 0, 0, 0, 1, 0];
  assert.equal(canonicalSop(t), 'A′B′C + ABC′');
  assert.equal(sopText(minimalSop(t)), 'ABC′ + A′B′C');
  // rows 4..7 -> A
  assert.equal(sopText(minimalSop([0, 0, 0, 0, 1, 1, 1, 1])), 'A');
  // XOR of B and C (rows 1,2,5,6) -> B'C + BC'
  assert.equal(sopText(minimalSop([0, 1, 1, 0, 0, 1, 1, 0])), 'BC′ + B′C');
  assert.equal(sopText(minimalSop(Array(8).fill(0))), '0');
  assert.equal(sopText(minimalSop(Array(8).fill(1))), '1');
  assert.equal(canonicalSop(Array(8).fill(0)), '0');
  assert.equal(cubeText({ care: 0b011, value: 0b011 }), 'BC');
});

test('Gray order makes every neighbour differ in one bit; binary order does not', () => {
  assert.equal(bitsDiffer(0b01, 0b10), 2);
  assert.equal(bitsDiffer(0b11, 0b10), 1);
  assert.equal(cellRow(1, 2, ORDERS.gray), 7); // A=1, BC=11
  assert.equal(cellRow(1, 2, ORDERS.binary), 6); // A=1, BC=10
  const gray = allPairs(ORDERS.gray);
  const bin = allPairs(ORDERS.binary);
  assert.equal(gray.length, 12);
  assert.equal(gray.filter((p) => p.differ === 1).length, 12);
  // binary: BC 01|10 and the wrap 11|00 differ in two bits, in each of the two rows
  assert.equal(bin.filter((p) => p.differ === 1).length, 8);
  // cell A=0, BC=00 in Gray order: left wraps to BC=10, right is 01, below is A=1
  assert.deepEqual(neighbours(0, 0, ORDERS.gray).map((n) => [cellRow(n.r, n.c, ORDERS.gray), n.differ]), [[2, 1], [1, 1], [4, 1]]);
});

test('group sizes are powers of two', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 8].map(isPowerOfTwo), [true, true, false, true, false, true]);
});

test('substitute writes the working for one row', async () => {
  const { substitute } = await import('./boolModel.js');
  assert.equal(substitute('(A + B)(A + C)', [1, 0, 1]), '(1 + 0)·(1 + 1)');
  assert.equal(substitute('A′B′', [1, 0]), '1′·0′');
  assert.equal(substitute('(AB)′', [1, 1]), '(1·1)′');
  assert.equal(substitute('AB + AC', [0, 1, 1]), '0·1 + 0·1');
});
