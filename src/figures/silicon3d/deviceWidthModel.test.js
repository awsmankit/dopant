import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIN, SHEET, GATE_SIDES, finWeff, finsNeeded, finsWidth, sheetWeff, stackWeff, planarWeff } from './deviceWidthModel.js';

test('FinFET numbers match the chapter', () => {
  assert.equal(finWeff(), 86); // 2 × 40 + 6
  assert.equal(finsNeeded(170), 2); // 170 nm needs two fins…
  assert.equal(finsWidth(2), 172); // …which give 172 nm
  assert.equal(finsWidth(FIN.count), 258); // the three-fin device in the figure
  assert.equal(finsNeeded(172), 2);
  assert.equal(finsNeeded(173), 3);
  assert.equal(finsNeeded(50), 1);
});

test('taller fins: fewer fins for the same width', () => {
  assert.equal(finWeff(30), 66);
  assert.equal(finsNeeded(170, finWeff(30)), 3);
  assert.equal(finsNeeded(170, finWeff(85)), 1); // 176 nm from one fin
});

test('nanosheet numbers match the chapter', () => {
  assert.equal(sheetWeff(), 50); // 2 × 20 + 2 × 5
  assert.equal(stackWeff(), 150); // 3 × 50
  assert.equal(stackWeff(3, 30, 5), 210);
  assert.equal(SHEET.count, 3);
});

test('gate sides and planar width', () => {
  assert.deepEqual(GATE_SIDES, { planar: 1, finfet: 3, gaa: 4 });
  assert.equal(planarWeff(123), 123);
});
