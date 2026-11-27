import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE, STATES, nextCode, simulateTraffic, stateStart } from './trafficModel.js';

test('next-state rule a = b, b = not a walks 00 -> 01 -> 11 -> 10 -> 00', () => {
  const seq = [];
  let s = { a: 0, b: 0 };
  for (let i = 0; i < 5; i++) {
    seq.push(`${s.a}${s.b}`);
    s = nextCode(s.a, s.b);
  }
  assert.deepEqual(seq, ['00', '01', '11', '10', '00']);
});

test('the gate-level controller gives the 14-tick pattern NSG x5, NSY x2, EWG x5, EWY x2, then repeats', () => {
  assert.equal(CYCLE, 14);
  const snaps = simulateTraffic(3 * CYCLE);
  const names = snaps.slice(0, 3 * CYCLE).map((s) => s.state.name);
  const one = [...Array(5).fill('NSG'), ...Array(2).fill('NSY'), ...Array(5).fill('EWG'), ...Array(2).fill('EWY')];
  assert.deepEqual(names, [...one, ...one, ...one]);
  assert.deepEqual(['NSG', 'NSY', 'EWG', 'EWY'].map(stateStart), [0, 5, 7, 12]);
  // timer counts duration-1 down to 0 in each state
  assert.deepEqual(snaps.slice(0, 14).map((s) => s.t), [4, 3, 2, 1, 0, 1, 0, 4, 3, 2, 1, 0, 1, 0]);
});

test('outputs: one NS light and one EW light on, never both roads green or yellow', () => {
  for (const s of simulateTraffic(CYCLE)) {
    const o = s.outs;
    assert.equal(o.nsRed + o.nsYellow + o.nsGreen, 1);
    assert.equal(o.ewRed + o.ewYellow + o.ewGreen, 1);
    assert.ok(o.nsRed === 1 || o.ewRed === 1);
    const st = STATES.find((x) => x.name === s.state.name);
    assert.equal(o.nsGreen, st.ns === 'green' ? 1 : 0);
    assert.equal(o.ewYellow, st.ew === 'yellow' ? 1 : 0);
  }
});
