import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAIN, isGood, suspects, halfwayPoint, worstCaseMeasurements, halvingMeasurements,
  benchSupply, limitThreshold, SUPPLY, healthyOhms,
  POWER_UP, railValidAt, defaultReset, powerUpTraces, resetVerdict,
  minPhaseCycles, maxSck, phaseCycles, ispAnswers, SIGNATURE, PROG_ENABLE, hex,
  STEPS, SCENARIOS, PARTS, runStep, firstFailure, FAULTS,
} from './debugModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('half-splitting: the chapter numbers', () => {
  assert.equal(CHAIN.length, 6);
  assert.equal(worstCaseMeasurements(6), 3); // check question 3
  assert.equal(worstCaseMeasurements(8), 3); // "eight stages need at most three measurements"
  assert.equal(worstCaseMeasurements(2), 1);
  // the first halfway measurement for six stages is after stage 3 (index 2)
  assert.equal(halfwayPoint(suspects(6, {})), 2);
  // every possible fault is found within the bound
  for (let f = 0; f < 6; f++) assert.ok(halvingMeasurements(6, f) <= 3, `fault ${f}`);
  for (let f = 0; f < 8; f++) assert.ok(halvingMeasurements(8, f) <= 3, `fault ${f} of 8`);
});

test('half-splitting: readings narrow the suspects', () => {
  // fault in the cable (index 3)
  assert.equal(isGood(2, 3), true);
  assert.equal(isGood(3, 3), false);
  assert.deepEqual(suspects(6, { 2: true }), { lo: 3, hi: 5, count: 3 });
  assert.deepEqual(suspects(6, { 2: true, 4: false }), { lo: 3, hi: 4, count: 2 });
  assert.deepEqual(suspects(6, { 2: true, 3: false }), { lo: 3, hi: 3, count: 1 });
  assert.deepEqual(suspects(6, { 0: false }), { lo: 0, hi: 0, count: 1 });
});

test('bench supply in CV and CC', () => {
  // the chapter: 5 V, 50 mA limit, fault pulls the rail to 0.9 V -> 18 Ω
  const s = benchSupply(5, 0.05, 18);
  assert.equal(s.mode, 'CC');
  near(s.v, 0.9, 1e-12);
  near(s.p, 0.045, 1e-12); // 45 mW in the fault
  near(s.rSeen, 18, 1e-12);
  // limit turned up past 5 / 18 = 278 mA: the fault gets the full 5 V
  const hi = benchSupply(5, 1, 18);
  assert.equal(hi.mode, 'CV');
  near(hi.i, 0.2778, 1e-4);
  near(hi.p, 25 / 18, 1e-12); // 1.39 W
  // 100 Ω is where a 50 mA limit starts to act
  near(limitThreshold(5, 0.05), 100, 1e-9);
  // the healthy worked-example board: 5.00 V and 3 mA
  const ok = benchSupply(SUPPLY.vSet, SUPPLY.suggestedLimit, healthyOhms);
  assert.equal(ok.mode, 'CV');
  near(ok.i, 0.003, 1e-12);
  // check question 1: 3.3 V, 100 mA limit, 0.40 V -> 4 Ω
  const q1 = benchSupply(3.3, 0.1, 4);
  assert.equal(q1.mode, 'CC');
  near(q1.v, 0.4, 1e-12);
});

test('power-up capture timing', () => {
  near(railValidAt, 3e-3, 1e-12);
  near(defaultReset, 23e-3, 1e-12); // 20 ms after the rail is valid
  near(POWER_UP.clockStart - railValidAt, 4e-3, 1e-12); // crystal starts 4 ms after the rail
  assert.equal(resetVerdict(defaultReset).ok, true);
  assert.equal(resetVerdict(2e-3).why, 'rail');
  assert.equal(resetVerdict(5e-3).why, 'clock');
  const tr = powerUpTraces();
  near(tr.rail.at(-1)[1], 3.3, 1e-12);
  near(tr.vin.at(-1)[1], 5, 1e-12);
  const bad = powerUpTraces(defaultReset, true);
  const peak = Math.max(...bad.rail.map((p) => p[1]));
  near(peak, POWER_UP.faultPeak, 0.01);
  assert.ok(bad.rail.at(-1)[1] < 0.01); // collapsed
});

test('ISP clock rule from the datasheet', () => {
  assert.equal(minPhaseCycles(1e6), 2);
  assert.equal(minPhaseCycles(16e6), 3);
  near(maxSck(1e6), 250e3, 1e-6); // factory default
  near(maxSck(8e6), 2e6, 1e-6);
  near(maxSck(16e6), 2.6667e6, 100);
  near(phaseCycles(1e6, 500e3), 1, 1e-12); // check question 4: 500 kHz gives 1 cycle per phase
  assert.equal(ispAnswers(1e6, 500e3), false);
  assert.equal(ispAnswers(1e6, 250e3), false); // exactly 2 cycles is not "more than 2"
  assert.equal(ispAnswers(1e6, 200e3), true);
  assert.equal(ispAnswers(16e6, 2.5e6), true);
  assert.equal(ispAnswers(16e6, 4e6), false);
  assert.equal(ispAnswers(0, 50e3), false); // no clock, no answer
  assert.deepEqual(SIGNATURE.map(hex), ['0x1E', '0x95', '0x0F']);
  assert.deepEqual(PROG_ENABLE.map(hex), ['0xAC', '0x53', '0x00', '0x00']);
});

test('bring-up ladder scenarios', () => {
  assert.equal(STEPS.length, 7);
  const healthy = SCENARIOS.find((s) => s.id === 'healthy');
  assert.equal(firstFailure(healthy), null);
  for (const sc of SCENARIOS.filter((s) => s.culprit)) {
    assert.equal(firstFailure(sc), sc.failsAt, sc.id);
    assert.ok(PARTS[sc.culprit], `${sc.id} culprit is a drawn part`);
    assert.ok(STEPS[sc.failsAt].parts.includes(sc.culprit), `${sc.id}: the failing step looks at the culprit`);
    assert.equal(runStep(sc, sc.failsAt).ok, false);
  }
  for (const st of STEPS) for (const p of st.parts) assert.ok(PARTS[p], p);
  assert.equal(FAULTS.length, 6);
});
