import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, functionCount, initHex, inputsOf, readLut, tableOf } from './lutModel.js';

const preset = (k) => PRESETS.find((p) => p.key === k).bits;

test("chapter: f = (a AND b) OR (c XOR d) is stored as 0,0,0,1,1,1,1,1,1,1,1,1,0,0,0,1 = 16'h8FF8", () => {
  assert.deepEqual(preset('f'), [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1]);
  assert.equal(initHex(preset('f')), "16'h8FF8");
  assert.equal(initHex(preset('and4')), "16'h8000");
  assert.equal(initHex(preset('xor4')), "16'h6996");
});

test('the gate-level mux tree reads the stored bit at the input address, for every address and preset', () => {
  for (const p of PRESETS) {
    for (let addr = 0; addr < 16; addr++) {
      const r = readLut(p.bits, inputsOf(addr));
      assert.equal(r.f, p.bits[addr], `${p.key} @ ${addr}`);
    }
  }
  // and the chapter's formula, evaluated directly
  const fn = ({ a, b, c, d }) => (a & b) | (c ^ d);
  for (let addr = 0; addr < 16; addr++) assert.equal(readLut(tableOf(fn), inputsOf(addr)).f, fn(inputsOf(addr)));
});

test('function counts: 65,536 for a LUT4, about 1.8e19 for a LUT6', () => {
  assert.equal(functionCount(4), 65536n);
  assert.equal(Number(functionCount(6)).toPrecision(2), '1.8e+19');
});
