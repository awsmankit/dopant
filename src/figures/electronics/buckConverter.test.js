import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUCK, dutyCycle, rippleCurrent, minOutputCap, buckPeriod } from './buckConverter.js';

const r = (v, dd) => Number(v.toFixed(dd));

test('the chapter computed example', () => {
  const d = dutyCycle(BUCK.vout, BUCK.vin);
  assert.equal(r(d, 6), 0.275);
  const dI = rippleCurrent(d, BUCK.vin, BUCK.l, BUCK.f);
  assert.equal(r(dI, 3), 0.435);
  assert.equal(r(BUCK.iout + dI / 2, 2), 3.22);
  assert.equal(r(minOutputCap(dI, BUCK.f, 0.01) * 1e6, 1), 2.2);
  assert.equal(r(BUCK.esr * dI * 1e3, 1), 2.2);
  assert.equal(r(dI / 2, 4), 0.2175); // continuous-conduction boundary
});

test('sampled waveforms: average switch node is D × Vin, average inductor current is Iout', () => {
  const p = buckPeriod({ ...BUCK, d: 0.275 }, 4000);
  const avg = (a) => a.slice(0, -1).reduce((s, v) => s + v, 0) / (a.length - 1);
  assert.ok(Math.abs(avg(p.vsw) - 3.3) < 0.01);
  assert.ok(Math.abs(avg(p.il) - 3) < 0.001);
  assert.equal(r(Math.max(...p.il) - Math.min(...p.il), 3), 0.435);
  // capacitor ripple alone would be dI / (8 f C) = 0.99 mV; ESR adds up to 2.2 mV: a few mV total
  assert.ok(p.ripplePP > 0.002 && p.ripplePP < 0.0035, `${p.ripplePP}`);
  assert.equal(p.ccm, true);
  assert.equal(buckPeriod({ ...BUCK, d: 0.275, iout: 0.1 }).ccm, false);
});
