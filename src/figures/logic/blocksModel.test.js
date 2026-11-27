import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBlock, gateCounts, depth, muxTree, INPUTS } from './blocksModel.js';

const all = (names) => Array.from({ length: 2 ** names.length }, (_, m) => Object.fromEntries(names.map((n, i) => [n, (m >> (names.length - 1 - i)) & 1])));

test('2:1 NAND mux: Y = S′A + SB for all 8 inputs; 3 NAND + 1 inverter', () => {
  for (const v of all(INPUTS.mux2)) assert.equal(evaluateBlock('mux2', v).Y, v.S ? v.B : v.A);
  assert.deepEqual(gateCounts('mux2'), { NOT: 1, NAND: 3 });
});

test('4:1 mux tree: Y = D[S1 S0] for all 64 inputs; three 2:1 muxes in 2 levels; 8:1 is 7 in 3', () => {
  for (const v of all(INPUTS.mux4)) assert.equal(evaluateBlock('mux4', v).Y, v[`D${v.S1 * 2 + v.S0}`]);
  assert.deepEqual(gateCounts('mux4'), { MUX: 3 });
  assert.equal(depth('mux4'), 2);
  assert.deepEqual(muxTree(2), { muxes: 3, levels: 2 });
  assert.deepEqual(muxTree(3), { muxes: 7, levels: 3 });
});

test('3-to-8 decoder: exactly the selected output is 1; 3 inverters + 8 AND3', () => {
  for (const v of all(INPUTS.dec3)) {
    const r = evaluateBlock('dec3', v);
    const k = v.C * 4 + v.B * 2 + v.A;
    for (let j = 0; j < 8; j++) assert.equal(r[`Y${j}`], j === k ? 1 : 0);
  }
  assert.deepEqual(gateCounts('dec3'), { NOT: 3, AND: 8 });
  // input 101 selects Y5, as in the chapter figure
  assert.equal(evaluateBlock('dec3', { C: 1, B: 0, A: 1 }).Y5, 1);
});

test('priority encoder: reports the highest active input for all 16 patterns, V = 0 only when none', () => {
  for (const v of all(INPUTS.prio4)) {
    const r = evaluateBlock('prio4', v);
    const hi = [3, 2, 1, 0].find((i) => v[`I${i}`] === 1);
    assert.equal(r.V, hi === undefined ? 0 : 1);
    if (hi !== undefined) assert.equal(r.Y1 * 2 + r.Y0, hi);
    else assert.equal(r.Y1 * 2 + r.Y0, 0);
  }
});
