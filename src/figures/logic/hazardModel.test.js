import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hazardRun, fLogic } from './hazardModel.js';
import { valueAt } from './circuitGeom.js';

const ON = { A: 1, B: 1, C: 1 };
const AFALLS = { A: 0, B: 1, C: 1 };

test('chapter trace: A falls with B = C = 1, f dips to 0 from t = 2 to t = 3', () => {
  const r = hazardRun(ON, AFALLS, false);
  assert.deepEqual(r.waves.An, [{ time: -1, value: 0 }, { time: 1, value: 1 }]);
  assert.deepEqual(r.waves.AB, [{ time: -1, value: 1 }, { time: 1, value: 0 }]);
  assert.deepEqual(r.waves.AnC, [{ time: -1, value: 0 }, { time: 2, value: 1 }]);
  assert.deepEqual(r.waves.f, [{ time: -1, value: 1 }, { time: 2, value: 0 }, { time: 3, value: 1 }]);
  assert.deepEqual(r.glitch, { from: 2, to: 3, level: 0 });
});

test('with the consensus gate BC the output stays at 1', () => {
  const r = hazardRun(ON, AFALLS, true);
  assert.deepEqual(r.waves.f, [{ time: -1, value: 1 }]);
  assert.deepEqual(r.waves.A, [{ time: -1, value: 1 }, { time: 0, value: 0 }]);
  assert.equal(r.glitch, null);
});

test('A rising does not glitch in this circuit', () => {
  assert.equal(hazardRun(AFALLS, ON, false).glitch, null);
});

test('both circuits compute AB + A′C once settled, for all inputs', () => {
  for (let m = 0; m < 8; m++) {
    const v = { A: (m >> 2) & 1, B: (m >> 1) & 1, C: m & 1 };
    for (const cons of [false, true]) {
      const r = hazardRun({ A: 0, B: 0, C: 0 }, v, cons);
      assert.equal(valueAt(r.waves.f, 99), fLogic(v));
    }
  }
});
