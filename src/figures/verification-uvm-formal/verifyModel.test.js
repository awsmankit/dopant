import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  exhaustive, sci, durationText, roundHalfEven, scoreboard, DUT_VARIANTS, MODEL_VARIANTS, rng, randomShape,
  expectedToFill, expectedBinsHit, chanceHit, testsForConfidence, REPORT_LINES, lineMarker, lineCount, codeCoverage,
  functionalCoverage, WAVE_START, evalHold, modelCheck, boundedVerdict, sequencesCovered, INPUTS,
} from './verifyModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('exhaustive simulation at a billion cases a second', () => {
  // 2^32 = 4.29e9 cases: 4.3 s. 2^64 = 1.84e19 cases: about 585 years. 2^128: about 1.08e22 years.
  near(10 ** exhaustive(32).log10Seconds, 4.295, 0.001);
  near(10 ** exhaustive(64).log10Years, 584.5, 0.5);
  near(exhaustive(128).log10Years, Math.log10(1.078e22), 0.001);
  assert.equal(sci(exhaustive(64).log10Combos), '1.8 × 10^19');
  assert.equal(durationText(exhaustive(64).log10Seconds), '585 years');
  assert.equal(durationText(exhaustive(32).log10Seconds), '4.3 s');
  assert.equal(sci(exhaustive(8).log10Combos), '256');
});

test('the tie table: RTL rounds halves up, Python rounds halves to even', () => {
  const rtl = MODEL_VARIANTS.exact.f;
  const py = MODEL_VARIANTS.python.f;
  assert.deepEqual([-6, -2, 2, 6].map(rtl), [-1, 0, 1, 2]);
  assert.deepEqual([-6, -2, 2, 6].map(py), [-2, 0, 0, 2]);
  assert.equal(roundHalfEven(2.5), 2);
  assert.equal(roundHalfEven(-0.5), 0);
  assert.equal(roundHalfEven(1.5), 2);
  // Check question: (acc + 4) >> 3 against round(acc / 8) disagree at 4 and 20, not 12.
  const hw8 = (a) => Math.floor((a + 4) / 8);
  const diff = [];
  for (let a = 0; a <= 20; a++) if (hw8(a) !== roundHalfEven(a / 8)) diff.push(a);
  assert.deepEqual(diff, [4, 20]);
});

test('scoreboard: a correct DUT and exact model agree; each fault shows up', () => {
  assert.equal(scoreboard('ok', 'exact').mismatches, 0);
  // Forgetting + 2 breaks every input with remainder 2 or 3 (mod 4); -3 has remainder 1.
  const bug = scoreboard('bug', 'exact');
  assert.deepEqual(bug.rows.filter((r) => !r.ok).map((r) => r.acc), [-6, 2, 14, 6, -2]);
  // Python round() fails on half of the ties: 14 / 4 = 3.5 and -2 / 4 = -0.5 round the same both ways.
  const sloppy = scoreboard('ok', 'python');
  assert.deepEqual(sloppy.rows.filter((r) => !r.ok).map((r) => r.acc), [-6, 2]);
  assert.equal(DUT_VARIANTS.ok.f(9), 2);
});

test('seeded random shapes are reproducible and stay inside the constraints', () => {
  const a = rng(42);
  const b = rng(42);
  for (let k = 0; k < 200; k++) {
    const s = randomShape(a);
    assert.deepEqual(s, randomShape(b));
    assert.ok(s.M >= 1 && s.M <= 64 && s.N >= 1 && s.N <= 64);
    assert.equal(s.bin, (s.M % 16) * 16 + (s.N % 16));
  }
});

test('coupon collector and rare-bin numbers from the chapter', () => {
  near(expectedToFill(16), 54.1, 0.05);
  near(expectedToFill(256), 1568, 0.5);
  near(expectedToFill(4096), 36434, 1);
  near(chanceHit(1 / 1000, 1000), 0.632, 0.001);
  near(chanceHit(1 / 1000, 2000), 0.865, 0.001);
  near(chanceHit(1 / 1000, 5000), 0.993, 0.001);
  near(testsForConfidence(1 / 500, 0.95), 1496, 1);
  near(chanceHit(1 / 500, 1000), 0.865, 0.001);
  near(expectedBinsHit(256, 256), 162.0, 0.1); // 63.3 % after as many tests as bins
  near(expectedBinsHit(256, 1000), 250.9, 0.1);
});

test('coverage report markers follow the Verilator rules', () => {
  assert.equal(lineMarker(REPORT_LINES[1].points), ' ');
  assert.equal(lineMarker(REPORT_LINES[5].points), ' ');
  assert.equal(lineMarker(REPORT_LINES[7].points), '~'); // if hit 3 times, under the minimum of 10
  assert.equal(lineMarker(REPORT_LINES[8].points), '%');
  assert.equal(lineMarker(REPORT_LINES[10].points), '%');
  assert.equal(lineMarker(null), null);
  assert.equal(lineMarker([{ count: 9 }]), '%'); // below the default minimum of 10
  assert.equal(lineCount(REPORT_LINES[7].points), '000003');
  assert.deepEqual(codeCoverage(), { hit: 8, total: 12, pct: 67 });
  assert.deepEqual(functionalCoverage(), { hit: 9, total: 12, pct: 75 });
});

test('a_hold on the starting waveform fails at edge 4 and passes elsewhere', () => {
  const r = evalHold(WAVE_START);
  assert.deepEqual(r.status.map((x) => x.s), ['idle', 'idle', 'pass', 'fail', 'idle', 'pass', 'idle', 'idle']);
  assert.equal(r.firstFail, 3);
  assert.equal(r.covers, 1);
  // Keep out_valid high at edge 4 with the same data: the failure goes away.
  const fixed = { ...WAVE_START, valid: [0, 1, 1, 1, 1, 1, 1, 0], data: [null, 0, 0, 0, 1, 1, 2, null] };
  assert.equal(evalHold(fixed).firstFail, -1);
  // Change the data while stalled: a $stable failure.
  const changed = { ...WAVE_START, data: [null, 0, 1, null, 1, 1, 2, null] };
  assert.match(evalHold(changed).status[2].why, /out_data changed/);
});

test('bounded model check of the pipeline stage', () => {
  assert.equal(INPUTS.length, 8);
  const bug = modelCheck('bug');
  // Same as Yosys's sat -tempinduct on the chapter's module: reset, load, stall + overwrite, fail at cycle 4.
  assert.equal(bug.failCycle, 4);
  assert.deepEqual(bug.counterexample.map((c) => [c.rst, c.ov, c.od, c.iv, c.id, c.or]), [
    [1, 0, 0, 0, null, 0],
    [0, 0, 0, 1, 1, 0],
    [0, 1, 1, 1, 2, 0],
    [0, 1, 2, null, null, null],
  ]);
  assert.deepEqual(boundedVerdict(bug, 3), { kind: 'bounded' });
  assert.deepEqual(boundedVerdict(bug, 4), { kind: 'fail', cycle: 4 });
  const ok = modelCheck('ok');
  assert.equal(ok.failCycle, null);
  assert.equal(ok.states, 5); // (0,0), (1,1), (1,2), (0,1), (0,2)
  assert.equal(ok.fixpoint, 5);
  assert.deepEqual(boundedVerdict(ok, 4), { kind: 'bounded' });
  assert.deepEqual(boundedVerdict(ok, 5), { kind: 'proved', states: 5 });
  assert.equal(sequencesCovered(4), 64);
  assert.equal(sequencesCovered(10), 8 ** 8);
});
