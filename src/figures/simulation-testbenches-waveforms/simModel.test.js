import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  X, PATTERN, ZEROS, runTestbench, valueAt, formatState, stateDifferences, differsAt, detectorComb,
  logicNe, caseNe, ifTrue, clockFromDelay, formatHz, edgeSteps, bitTime,
} from './simModel.js';

const changes = (wave) => wave.map((c) => [c.t, c.v]);

test('stimulus timing: bit i is applied at 20 + 10 i ns', () => {
  assert.equal(bitTime(0), 20);
  assert.equal(bitTime(3), 50);
  assert.equal(bitTime(11), 130);
});

test('good run: the chapter waveform table, worked by hand', () => {
  const r = runTestbench();
  // clk: 0 at 0, rises at 5, 15, 25 ...
  assert.deepEqual(changes(r.waves.clk).slice(0, 4), [[0, 0], [5, 1], [10, 0], [15, 1]]);
  assert.deepEqual(changes(r.waves.rst), [[0, 1], [20, 0]]);
  // x = 0 1 0 1 1 0 1 1 1 0 1 1 from 20 ns, changing only where the bit changes.
  assert.deepEqual(changes(r.waves.x), [[0, 0], [30, 1], [40, 0], [50, 1], [70, 0], [80, 1], [110, 0], [120, 1]]);
  // state: X, then S0 at 5, S1 at 35, S10 at 45, S101 at 55, S1 at 65, S10 at 75, S101 at 85, S1 at 95,
  // S10 at 115, S101 at 125, S1 at 135 (hex 0 1 3 2 1 3 2 1 3 2 1).
  assert.deepEqual(changes(r.waves.state), [
    [0, X], [5, 'S0'], [35, 'S1'], [45, 'S10'], [55, 'S101'], [65, 'S1'], [75, 'S10'], [85, 'S101'],
    [95, 'S1'], [115, 'S10'], [125, 'S101'], [135, 'S1'],
  ]);
  // z: 0 from the start (always_comb runs at time 0), pulses 55-65, 85-95, 125-135.
  assert.deepEqual(changes(r.waves.z), [[0, 0], [55, 1], [65, 0], [85, 1], [95, 0], [125, 1], [135, 0]]);
  assert.equal(r.checks.length, 12);
  assert.equal(r.checks[0].t, 25);
  assert.equal(r.matches, 3);
  assert.equal(r.errors, 0);
  assert.equal(r.pass, true);
  assert.equal(r.reason, 'ok');
  // The checks that expect a 1 are at 65, 95 and 135 ns (bits 5, 8 and 12).
  assert.deepEqual(r.checks.filter((c) => c.zExp === 1).map((c) => c.t), [65, 95, 135]);
});

test('overlap bug: one mismatch at 95 ns, state first differs at 65 ns', () => {
  const r = runTestbench({ bug: 'overlap' });
  assert.equal(r.errors, 1);
  assert.equal(r.firstMismatch, 95);
  const c = r.checks.find((k) => k.t === 95);
  assert.deepEqual([c.x, c.z, c.zExp], [1, 0, 1]);
  assert.equal(r.pass, false);
  assert.deepEqual(changes(r.waves.state).slice(4, 8), [[55, 'S101'], [65, 'S0'], [85, 'S1'], [115, 'S10']]);
  const d = stateDifferences();
  assert.equal(d.first, 65);
  assert.equal(differsAt(60), false);
  assert.equal(differsAt(70), true); // S0 where the good design is in S1
  assert.equal(differsAt(80), true); // S0 where the good design is in S10
  assert.equal(differsAt(100), false); // both back in S1
});

test('output never driven: != misses it, !== catches it', () => {
  const missed = runTestbench({ bug: 'undriven', op: '!=' });
  assert.equal(missed.errors, 0);
  assert.equal(missed.matches, 3); // matches are counted from the model, not from z
  assert.equal(missed.pass, true);
  assert.equal(missed.reason, 'missed-x');
  const caught = runTestbench({ bug: 'undriven', op: '!==' });
  assert.equal(caught.errors, 12);
  assert.equal(caught.firstMismatch, 25);
  assert.equal(caught.pass, false);
});

test('a test that cannot fail: all-zero stimulus sees no matches', () => {
  const r = runTestbench({ bits: ZEROS });
  assert.equal(r.errors, 0);
  assert.equal(r.matches, 0);
  assert.equal(r.pass, false);
  assert.equal(r.reason, 'no-matches');
  // Even the overlap bug is invisible to it.
  assert.equal(runTestbench({ bits: ZEROS, bug: 'overlap' }).errors, 0);
});

test('four-valued comparisons', () => {
  assert.equal(logicNe(X, 1), X);
  assert.equal(logicNe(0, 1), 1);
  assert.equal(caseNe(X, 1), 1);
  assert.equal(caseNe(X, X), 0);
  assert.equal(ifTrue(X), false);
  assert.equal(ifTrue(1), true);
});

test('detector logic: unknown state goes to S0 with z = 0', () => {
  assert.deepEqual(detectorComb(X, 1), { next: 'S0', z: 0 });
  assert.deepEqual(detectorComb('S10', 1), { next: 'S101', z: 0 });
  assert.deepEqual(detectorComb('S101', 1), { next: 'S1', z: 1 });
  assert.deepEqual(detectorComb('S101', 1, 'overlap'), { next: 'S0', z: 1 });
  assert.deepEqual(detectorComb('S101', 0), { next: 'S10', z: 0 });
});

test('viewer helpers', () => {
  const r = runTestbench();
  assert.equal(valueAt(r.waves.state, 3), X);
  assert.equal(valueAt(r.waves.state, 55), 'S101');
  assert.equal(valueAt(r.waves.state, 54), 'S10');
  assert.equal(formatState('S10', 'hex'), '3');
  assert.equal(formatState('S101', 'bin'), '10');
  assert.equal(formatState('S1', 'name'), 'S1');
  assert.equal(formatState(X, 'hex'), 'x');
  assert.equal(PATTERN.join(''), '010110111011');
});

test('clock from a delay: #5 with 1 ns units is 10 ns and 100 MHz', () => {
  const c = clockFromDelay(5, 40);
  assert.deepEqual(c.edges.map((e) => [e.t, e.rising]), [[5, true], [10, false], [15, true], [20, false], [25, true], [30, false], [35, true], [40, false]]);
  assert.equal(c.period, 10);
  assert.equal(formatHz(c.hz), '100 MHz');
  assert.equal(formatHz(clockFromDelay(8, 40).hz), '62.5 MHz');
  assert.equal(formatHz(clockFromDelay(5, 40, '1us/1ns').hz), '100 kHz');
});

test('one clock edge takes two rounds at the same instant', () => {
  const s = edgeSteps();
  const at55 = s.filter((k) => k.t === 55);
  assert.deepEqual(at55.map((k) => k.phase), ['active', 'nba', 'active', 'done']);
  assert.equal(at55[0].vals.state, 'S10');
  assert.equal(at55[1].vals.state, 'S101');
  assert.deepEqual([at55[2].vals.next, at55[2].vals.z], ['S1', 1]);
});
