import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SLEW, LOAD, CELL_RISE, WORKED, lookup, riseTransition, interval } from './nldmModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('worked example from the chapter', () => {
  near(WORKED.load, 0.008906, 1e-12);
  const r = lookup(WORKED.slew, WORKED.load);
  assert.equal(r.i, 1);
  assert.equal(r.j, 1);
  near(r.ws, 0.38746, 5e-6);
  near(r.wl, 0.89679, 5e-6);
  near(r.rowLo, 0.086840, 2e-6);
  near(r.rowHi, 0.117364, 2e-6);
  near(r.value, 0.098666, 2e-6); // chapter: 0.098667 by hand, 0.098666 by script
  near(riseTransition(WORKED.slew, WORKED.load), 0.084837, 2e-6);
});

test('grid points return the table exactly', () => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) near(lookup(SLEW[i], LOAD[j]).value, CELL_RISE[i][j], 1e-12);
});

test('bilinear: order of interpolation does not matter', () => {
  const r = lookup(0.5, 0.05);
  const c = r.corners;
  const colLo = c[0][0] + r.ws * (c[1][0] - c[0][0]);
  const colHi = c[0][1] + r.ws * (c[1][1] - c[0][1]);
  near(colLo + r.wl * (colHi - colLo), r.value, 1e-12);
});

test('intervals', () => {
  assert.equal(interval(SLEW, 0.01), 0);
  assert.equal(interval(SLEW, 1.5), 2);
  assert.equal(interval(LOAD, 0.004), 1);
  assert.equal(riseTransition(0.02, 0.001), null);
});
