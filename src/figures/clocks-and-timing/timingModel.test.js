import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HOLD, PATHS, PATHS_PERIOD, PIPE, SYNC, WORKED,
  cutLongest, evenCuts, fmaxMHz, holdSlack, minPeriod, pathReport, pipeline, setupSlack, synchroniser, toGray,
} from './timingModel.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('worked example: 0.35 + 0.75 + 0.10 + 0.05 = 1.25 ns, 800 MHz', () => {
  const logic = WORKED.gates.reduce((s, g) => s + g, 0);
  near(logic, 0.75);
  const T = minPeriod({ ...WORKED, logic });
  assert.equal(T, 1.25);
  near(fmaxMHz(T), 800);
  // with no logic at all, the flip-flop overhead alone allows 2,000 MHz
  assert.equal(minPeriod({ ...WORKED, logic: 0 }), 0.5);
  near(fmaxMHz(0.5), 2000);
});

test('check question 1: 1.02 ns, 980 MHz, slack −0.02 ns at 1 GHz; with +0.10 ns skew, 0.92 ns', () => {
  const p = { tcq: 0.3, logic: 0.6, setup: 0.08, margin: 0.04 };
  assert.equal(minPeriod(p), 1.02);
  assert.equal(Math.round(fmaxMHz(1.02)), 980);
  assert.equal(setupSlack({ ...p, period: 1.0 }).slack, -0.02);
  assert.equal(minPeriod({ ...p, skew: 0.1 }), 0.92);
});

test('the four paths at T = 1.6 ns: slacks, critical path E to F, 667 MHz', () => {
  const rep = pathReport(PATHS, PATHS_PERIOD);
  assert.deepEqual(rep.rows.map((r) => r.slack), [0.35, 0.7, 0.1, 0.2]);
  assert.equal(rep.rows[rep.critical].name, 'E to F');
  assert.equal(rep.minPeriod, 1.5);
  assert.equal(Math.round(rep.fmaxMHz), 667);
  // E to F: arrival 1.35, required 1.45 (the timing report)
  assert.equal(rep.rows[2].arrival, 1.35);
  assert.equal(rep.rows[2].required, 1.45);
  // a period below 1.50 ns makes E to F fail
  assert.ok(pathReport(PATHS, 1.45).rows[2].slack < 0);
  // speeding up a path that is not critical does not change the limit
  const faster = PATHS.map((p) => (p.name === 'A to B' ? { ...p, logic: 0.3 } : p));
  assert.equal(pathReport(faster, 1.6).minPeriod, 1.5);
});

test('hold example: +0.16 ns at 0.10 ns skew, −0.14 ns at 0.40 ns, fixed by 0.14 ns of delay', () => {
  assert.equal(holdSlack(HOLD).slack, 0.16);
  assert.equal(holdSlack({ ...HOLD, skew: 0.4 }).slack, -0.14);
  assert.equal(holdSlack({ ...HOLD, skew: 0.4, logicMin: 0.05 + 0.14 }).slack, 0);
  // check question 2: 0.20 ns, no logic, 0.05 ns hold, 0.30 ns skew
  assert.equal(holdSlack({ tcqMin: 0.2, logicMin: 0, hold: 0.05, skew: 0.3 }).slack, -0.15);
});

test('pipelining table: 4.0 ns of logic, 0.5 ns overhead', () => {
  const table = { 1: [4.5, 222, 4.5], 2: [2.5, 400, 5], 4: [1.5, 667, 6], 8: [1.0, 1000, 8], 16: [0.75, 1333, 12] };
  for (const [k, [T, f, lat]] of Object.entries(table)) {
    const p = pipeline(evenCuts(Number(k)), PIPE);
    assert.equal(p.k, Number(k));
    near(p.period, T);
    assert.equal(Math.round(p.fMHz), f);
    near(p.latency, lat);
  }
  // check question 5: k = 3 gives 1.833 ns, 545 MHz, 5.5 ns
  const p3 = pipeline(evenCuts(3));
  near(p3.period, 1.8333333, 1e-6);
  assert.equal(Math.round(p3.fMHz), 545);
  near(p3.latency, 5.5);
});

test('an unbalanced split: the longest stage sets the clock', () => {
  const p = pipeline([1.0]); // stages of 1.0 and 3.0 ns
  assert.deepEqual(p.stages, [1, 3]);
  assert.equal(p.longest, 1);
  assert.equal(p.period, 3.5);
  assert.equal(p.latency, 7);
  // adding a register goes into the middle of the longest stage
  assert.deepEqual(cutLongest([1.0]), [1, 2.5]);
  assert.deepEqual(cutLongest([]), [2]);
});

test('two-flop synchroniser: the output is a clean step one or two edges after the input', () => {
  const s = { ...SYNC };
  // input well between edges: FF1 takes it at edge 1, FF2 at edge 2, the second edge after the input
  const a = synchroniser({ ...s, tIn: 0.5 });
  assert.equal(a.metastable, false);
  assert.equal(a.ff1Edge, 1);
  assert.equal(a.ff2Edge, 2);
  assert.equal(a.ff2Rise, 2.1);
  assert.equal(a.edgesAfterInput, 2);
  // input just before edge 1: FF1 goes metastable; resolving to 1 gives edge 2, to 0 gives edge 3
  const b1 = synchroniser({ ...s, tIn: 0.95, resolvesTo: 1 });
  const b0 = synchroniser({ ...s, tIn: 0.95, resolvesTo: 0 });
  assert.equal(b1.metastable, true);
  assert.equal(b1.metaEdge, 1);
  assert.equal(b1.ff2Edge, 2);
  assert.equal(b0.ff2Edge, 3);
  assert.equal(b1.edgesAfterInput, 2);
  assert.equal(b0.edgesAfterInput, 3);
  // input just after edge 1 (inside its hold side): resolving to 1 can catch it one edge early
  const c1 = synchroniser({ ...s, tIn: 1.02, resolvesTo: 1 });
  const c0 = synchroniser({ ...s, tIn: 1.02, resolvesTo: 0 });
  assert.equal(c1.metaEdge, 1);
  assert.equal(c1.edgesAfterInput, 1);
  assert.equal(c0.edgesAfterInput, 2);
  // outside the window the result never depends on how a metastable flip-flop resolves
  assert.deepEqual(synchroniser({ ...s, tIn: 1.5, resolvesTo: 0 }), synchroniser({ ...s, tIn: 1.5, resolvesTo: 1 }));
});

test('Gray code: 3-bit sequence from the chapter, one bit changes per step', () => {
  const seq = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => toGray(b).toString(2).padStart(3, '0'));
  assert.deepEqual(seq, ['000', '001', '011', '010', '110', '111', '101', '100']);
  for (let i = 0; i < 8; i++) {
    const d = toGray(i) ^ toGray((i + 1) % 8);
    assert.equal(d & (d - 1), 0);
  }
});
