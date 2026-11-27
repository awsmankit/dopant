import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regulatorHeat } from './linearRegulator.js';

const r = (v, d) => Number(v.toFixed(d));

test('case 1: 5 V in, 500 mA, SOT-223', () => {
  const h = regulatorHeat({ vin: 5, iload: 0.5 });
  assert.equal(r(h.pTotal, 3), 0.875);
  assert.equal(r(h.rise, 1), 53.9);
  assert.equal(r(h.tj, 0), 79);
  assert.equal(r(h.efficiency * 100, 0), 65);
  assert.equal(h.overTemp, false);
});

test('case 2: 12 V in, 500 mA', () => {
  const h = regulatorHeat({ vin: 12, iload: 0.5 });
  assert.equal(r(h.vDrop, 2), 8.7);
  assert.equal(r(h.pPass, 2), 4.35); // the figure spec's pass-element heat
  assert.equal(r(h.pLoad, 2), 1.65);
  assert.equal(r(h.pTotal, 2), 4.41);
  assert.equal(r(h.rise, 0), 272);
  assert.equal(h.overTemp, true);
  assert.equal(r(h.efficiency * 100, 0), 27);
  const t = regulatorHeat({ vin: 12, iload: 0.5, pkg: 'to220' });
  assert.equal(r(t.rise, 0), 105);
  assert.equal(r(t.tj, 0), 130);
  assert.equal(t.overTemp, true);
});

test('dropout: 4.6 V is the least input that still regulates at 800 mA', () => {
  assert.equal(regulatorHeat({ vin: 4.6, iload: 0.8 }).inDropout, false);
  assert.equal(regulatorHeat({ vin: 4.2, iload: 0.8 }).inDropout, true);
});
