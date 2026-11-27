import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, sine, pulse, triangle, square, noisyDc, measure, riseTime, SQUARE_RISE } from './galleryModel.js';

const r = (x, d = 3) => Number(x.toFixed(d));

test('sine of 1.5 V peak: 3.0 V peak to peak, 1.06 V rms', () => {
  const m = measure((t) => sine(t, 1.5));
  assert.equal(r(m.pp, 2), 3.0);
  assert.equal(r(m.rms, 2), 1.06);
  assert.equal(r(1 / T / 1e3), 250);
});

test('3.3 V pulse at 25 %: mean 0.825 V, rms 1.65 V; at 12.5 %: 0.4125 V and 1.17 V', () => {
  const m = measure((t) => pulse(t, 0.25));
  assert.equal(r(m.mean), 0.825);
  assert.equal(r(m.rms, 2), 1.65);
  const m2 = measure((t) => pulse(t, 0.125));
  assert.equal(r(m2.mean, 4), 0.4125);
  assert.equal(r(m2.rms, 2), 1.17);
});

test('triangle rms is peak / √3; square mean is half the swing; edge 10-90 % is as drawn', () => {
  assert.equal(r(measure((t) => triangle(t, 1.5)).rms), r(1.5 / Math.sqrt(3)));
  assert.equal(r(measure((t) => square(t)).mean), 1.65);
  assert.ok(Math.abs(riseTime((t) => square(t), 0, 3.3).tr - SQUARE_RISE) < 1e-9);
});

test('the noisy DC level averages to its DC value', () => {
  const m = measure((t) => noisyDc(t), 0, 100 * T, 200000);
  assert.ok(Math.abs(m.mean - 2.5) < 0.01);
  assert.ok(m.pp < 0.31 && m.pp > 0.2);
});
