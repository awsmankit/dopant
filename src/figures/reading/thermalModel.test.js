import { test } from 'node:test';
import assert from 'node:assert/strict';
import { junctionTemp, allowedPower, R_JA, TJ_MAX, P_RATED, DERATE, R_CA, caseTemp } from './thermalModel.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('numbers printed in the chapter', () => {
  near(junctionTemp(25, 0.3), 85);
  near((TJ_MAX - 25) / R_JA, P_RATED);
  near(DERATE, 1 / R_JA);
  near(allowedPower(25), 0.625);
  near(allowedPower(70), 0.4);
  near(allowedPower(85), 0.325);
  near(allowedPower(150), 0);
  near(allowedPower(0), 0.625);
});

test('derating line is the same as keeping TJ at 150 °C above 25 °C', () => {
  for (const ta of [30, 60, 100, 140]) near(junctionTemp(ta, allowedPower(ta)), TJ_MAX, 1e-9);
});

test('series split of the path', () => {
  assert.equal(R_CA, 116.7);
  near(caseTemp(25, 0.3), 85 - 83.3 * 0.3);
});
