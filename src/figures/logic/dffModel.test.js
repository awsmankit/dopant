import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TCQ, TSU, TH, runDff, windowCheck } from './dffModel.js';
import { valueAt } from './circuitGeom.js';

test('chapter numbers: setup 20 ns, hold 0 ns, clock-to-Q 20 ns typical', () => {
  assert.equal(TSU, 20);
  assert.equal(TH, 0);
  assert.equal(TCQ, 20);
});

test('D settling 25 ns before the edge is captured cleanly, Q changes 20 ns after the edge', () => {
  const r = runDff([-25, 30]);
  assert.equal(r.violation, null);
  assert.equal(r.dAtEdge, 1);
  assert.equal(valueAt(r.waves.q, 19), 0);
  assert.equal(valueAt(r.waves.q, 20), 1);
  // the later D change at +30 ns does not disturb Q (hold is 0 ns)
  assert.equal(r.qAfter, 1);
});

test('exactly 20 ns before the edge still meets setup; 19 ns does not', () => {
  assert.equal(runDff([-20, 30]).violation, null);
  const bad = runDff([-19, 30]);
  assert.equal(bad.violation.kind, 'setup');
  assert.equal(valueAt(bad.waves.q, 20), 'X');
});

test('a change at the edge itself violates; 1 ns after the edge is fine with a 0 ns hold time', () => {
  assert.ok(runDff([0, 30]).violation);
  const late = runDff([1, 30]);
  assert.equal(late.violation, null);
  assert.equal(late.qAfter, 0); // D was still 0 at the edge
});

test('window check agrees with the simulator over the whole range', () => {
  for (let t = -45; t <= 40; t++) {
    const sim = runDff([t, 55]);
    assert.equal(windowCheck([t]).inWindow, sim.violation !== null, `D change at ${t} ns`);
  }
});
