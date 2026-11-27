import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CMOS, solveInverter, switchingThreshold, transferCurve } from './cmosInverter.js';

test('PMOS made wider by the mobility ratio puts VM at VDD / 2', () => {
  assert.equal(Number(switchingThreshold(CMOS.mobilityRatio).toFixed(6)), CMOS.vdd / 2);
  const t = transferCurve(CMOS.mobilityRatio);
  assert.ok(Math.abs(t.vm - 0.9) < 0.01, `${t.vm}`);
  assert.ok(Math.abs(t.nmh - t.nml) < 0.03); // symmetric margins
});

test('a weaker PMOS (equal widths) moves VM down; a wider one moves it up', () => {
  assert.ok(transferCurve(1).vm < 0.85);
  assert.ok(transferCurve(5).vm > 0.95);
  assert.ok(Math.abs(transferCurve(1).vm - switchingThreshold(1)) < 0.03);
});

test('stable states: one transistor off, output at a rail, no supply current', () => {
  const low = solveInverter(0, 2.5);
  assert.equal(low.nmos, 'off');
  assert.ok(Math.abs(low.vout - CMOS.vdd) < 1e-6);
  assert.ok(low.current < 1e-12);
  const high = solveInverter(CMOS.vdd, 2.5);
  assert.equal(high.pmos, 'off');
  assert.ok(high.vout < 1e-6);
  assert.ok(high.current < 1e-12);
});

test('at VM both are saturated and the current peaks', () => {
  const mid = solveInverter(0.9, 2.5);
  assert.equal(mid.nmos, 'saturated');
  assert.equal(mid.pmos, 'saturated');
  const t = transferCurve(2.5);
  const peak = t.pts.reduce((a, b) => (b.current > a.current ? b : a));
  assert.ok(Math.abs(peak.vin - 0.9) < 0.02);
});
