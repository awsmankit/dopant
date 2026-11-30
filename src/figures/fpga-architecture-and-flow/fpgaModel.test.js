import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTER_LUTS,
  DESIGN_LUT,
  LUT2_FUNCTIONS,
  UTILISATION,
  bestPlacement,
  bitstream,
  counterRun,
  deviceCounts,
  firstToFill,
  fullAt,
  functionCount,
  lut2Function,
  lut2Init,
  lut2Read,
  lutBits,
  percent,
  routeDesign,
  routeL,
} from './fpgaModel.js';

test('a k-input LUT stores 2^k bits and can hold 2^(2^k) functions', () => {
  assert.equal(lutBits(2), 4);
  assert.equal(lutBits(4), 16);
  assert.equal(lutBits(6), 64);
  assert.equal(functionCount(2), 16n);
  assert.equal(functionCount(4), 65536n);
  assert.equal(functionCount(6), 18446744073709551616n); // about 1.8 × 10^19
});

test('the 16 two-input functions are all different and cover every 4-bit pattern', () => {
  assert.equal(LUT2_FUNCTIONS.length, 16);
  const keys = new Set(LUT2_FUNCTIONS.map((f) => f.bits.join('')));
  assert.equal(keys.size, 16);
});

test('hand-written truth tables (address = a + 2b)', () => {
  const bits = (name) => LUT2_FUNCTIONS.find((f) => f.name === name).bits;
  assert.deepEqual(bits('AND'), [0, 0, 0, 1]);
  assert.deepEqual(bits('OR'), [0, 1, 1, 1]);
  assert.deepEqual(bits('XOR'), [0, 1, 1, 0]);
  assert.deepEqual(bits('NAND'), [1, 1, 1, 0]);
  assert.deepEqual(bits('NOR'), [1, 0, 0, 0]);
  assert.deepEqual(bits('XNOR'), [1, 0, 0, 1]);
  assert.deepEqual(bits('NOT a'), [1, 0, 1, 0]);
  assert.deepEqual(bits('a AND NOT b'), [0, 1, 0, 0]);
  assert.equal(lut2Function([0, 0, 0, 1]).name, 'AND');
  assert.equal(lut2Function([1, 1, 1, 1]).name, 'always 1');
  assert.equal(lut2Init([0, 0, 0, 1]), "4'b1000");
  assert.equal(lut2Init([0, 1, 1, 0]), "4'b0110");
  assert.equal(lut2Read([0, 0, 0, 1], 1, 1), 1);
  assert.equal(lut2Read([0, 0, 0, 1], 1, 0), 0);
});

test('two LUT + flip-flop pairs count 0, 1, 2, 3, 0', () => {
  assert.deepEqual(COUNTER_LUTS[0], [1, 0, 1, 0]);
  assert.deepEqual(COUNTER_LUTS[1], [0, 1, 1, 0]);
  assert.deepEqual(counterRun(COUNTER_LUTS, [0, 0], 5), [0, 1, 2, 3, 0, 1]);
  // break LUT1 (always 0): the top bit never sets, so it counts 0, 1, 0, 1
  assert.deepEqual(counterRun([COUNTER_LUTS[0], [0, 0, 0, 0]], [0, 0], 4), [0, 1, 0, 1, 0]);
});

test('XC7A100T counts from the data sheet', () => {
  const c = deviceCounts();
  assert.equal(c.clbs, 7925);
  assert.equal(c.luts, 63400);
  assert.equal(c.ffs, 126800);
  assert.equal(c.clbLuts, 8);
  assert.equal(c.clbFfs, 16);
  assert.equal(c.cellsPerLut, 1.6);
});

test('routing on the toy grid', () => {
  assert.deepEqual(routeL([0, 1], [2, 0]), [[0, 1], [1, 1], [2, 1], [2, 0]]);
  assert.deepEqual(DESIGN_LUT, [0, 0, 0, 1]);
  // next to the buttons: inputs need no hops, the output goes 3 hops right to the LED pin
  const near = routeDesign([0, 1]);
  assert.equal(near.hops, 3);
  assert.equal(near.switchCount, 6);
  // far corner: 3 + 1, 3 + 1 and 1 hops
  assert.equal(routeDesign([3, 0]).hops, 9);
  assert.deepEqual(bestPlacement(), { at: [0, 1], hops: 3 });
});

test('the toy bitstream: 12 blocks × 5 bits + 20 switch boxes', () => {
  const bits = bitstream([0, 1]);
  assert.equal(bits.length, 80);
  assert.equal(bits.filter((b) => b.bit).length, 1 + 1 + 6); // one LUT bit (AND), the flip-flop, 6 switches
  const lut = bits.filter((b) => b.kind === 'lut' && b.owner === '0,1').map((b) => b.bit);
  assert.deepEqual(lut, [0, 0, 0, 1]);
});

test('utilisation: the chapter numbers, and block RAM fills first', () => {
  const pct = Object.fromEntries(UTILISATION.map((r) => [r.key, percent(r)]));
  assert.equal(pct.lut.toFixed(2), '27.05');
  assert.equal(pct.ff.toFixed(2), '13.25');
  assert.equal(pct.bram.toFixed(2), '72.92');
  assert.equal(pct.dsp.toFixed(2), '0.60');
  const bram = UTILISATION.find((r) => r.key === 'bram');
  const lut = UTILISATION.find((r) => r.key === 'lut');
  assert.equal(percent(bram, 1.5).toFixed(1), '109.4');
  assert.equal(percent(lut, 1.5).toFixed(1), '40.6');
  assert.equal(fullAt(bram).toFixed(2), '1.37');
  assert.equal(firstToFill().key, 'bram');
});
