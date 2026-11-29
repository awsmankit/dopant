import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pulseStats, screenSpan, sampleRate, aliasFrequency,
  SQ, squareAt, squareRange, triggerTime,
  leadInductance, ringFrequency, dampingRatio, probeResponse, peakOf, PROBE,
  SHOT, zetaForOvershoot, step2, shotAt,
} from './scopeLessonsModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('pulse train numbers from the chapter', () => {
  // 3.3 V at 25 % duty: mean 0.825 V, RMS 1.65 V
  const a = pulseStats(3.3, 4e-6, 1e-6);
  near(a.mean, 0.825, 1e-12);
  near(a.rms, 1.65, 1e-12);
  // check question 1: 3.3 V, 8 µs period, 1 µs high
  const b = pulseStats(3.3, 8e-6, 1e-6);
  near(b.f, 125e3, 1e-6);
  near(b.duty, 0.125, 1e-12);
  near(b.mean, 0.4125, 1e-12);
  near(b.rms, 1.17, 0.005);
  // the worked screenshot: 5 V, 2 µs, 500 ns high
  const c = pulseStats(5, 2e-6, 500e-9);
  near(c.f, 500e3, 1e-6);
  near(c.duty, 0.25, 1e-12);
  near(c.mean, 1.25, 1e-12);
  near(c.rms, 2.5, 1e-12);
  // a 16 MHz clock has a 62.5 ns period
  near(1 / 16e6, 62.5e-9, 1e-15);
});

test('screen, sample rate and aliasing', () => {
  assert.equal(screenSpan(500e-9, 5).volts, 40); // 8 div × 5 V/div (Tektronix example)
  assert.equal(screenSpan(500e-9, 0.5).volts, 4);
  near(screenSpan(500e-9, 1).time, 5e-6, 1e-18); // 500 ns/div × 10 = 5 µs
  near(sampleRate(1e6, 100e-6), 1e9, 1); // 1 GS/s
  near(sampleRate(1e6, 10e-3), 10e6, 1e-3); // 10 MS/s
  near(aliasFrequency(1e6, 1.2e6), 0.2e6, 1e-6); // 1 MHz at 1.2 MS/s looks like 0.2 MHz
  near(aliasFrequency(5e6, 6e6), 1e6, 1e-6); // check question 3
  near(aliasFrequency(1e6, 10e6), 1e6, 1e-6); // sampled fast enough: no alias
});

test('square wave, coupling and trigger', () => {
  near(squareAt(0.25e-6), 3.3, 1e-12);
  near(squareAt(0.75e-6), 0, 1e-12);
  near(squareAt(0), 1.65, 1e-12); // middle of the rising edge
  near(squareAt(0.25e-6, 'ac'), 1.65, 1e-12); // AC coupling: ±1.65 V about zero
  near(squareAt(0.75e-6, 'ac'), -1.65, 1e-12);
  assert.deepEqual(squareRange('ac'), [-1.65, 1.65]);
  assert.equal(triggerTime(4, 'rising'), null); // above the signal: never triggers
  assert.equal(triggerTime(2.5, 'rising', 'ac'), null); // AC-coupled wave tops out at 1.65 V
  near(triggerTime(1.65, 'rising'), 0, 1e-15);
  near(triggerTime(1.65, 'falling'), 0.5e-6, 1e-15);
  for (const [lvl, slope, cpl] of [[0.5, 'rising', 'dc'], [3, 'falling', 'dc'], [-1, 'rising', 'ac'], [1.2, 'falling', 'ac']]) {
    const t = triggerTime(lvl, slope, cpl);
    near(squareAt(t, cpl), lvl, 1e-9, `${lvl} ${slope} ${cpl}`);
    const dir = squareAt(t + 1e-9, cpl) - squareAt(t - 1e-9, cpl);
    assert.ok(slope === 'rising' ? dir > 0 : dir < 0);
  }
  assert.equal(SQ.f, 1e6);
});

test('probe ground lead: the chapter numbers', () => {
  near(leadInductance(6), 150e-9, 1e-18);
  near(leadInductance(1), 25e-9, 1e-18);
  near(ringFrequency(150e-9, 10e-12) / 1e6, 130, 0.5); // 6 inch lead rings at about 130 MHz
  near(ringFrequency(25e-9, 10e-12) / 1e6, 318, 0.5); // 1 inch: about 318 MHz
  near(ringFrequency(100e-9, 8e-12) / 1e6, 178, 0.5); // check question 4
  near(dampingRatio(50, 150e-9, 10e-12), 0.204, 0.001);
  near(dampingRatio(50, 25e-9, 10e-12), 0.5, 1e-9);
});

test('probe response: rings at the damped frequency and settles at the final value', () => {
  const long = probeResponse(6, { t1: 120e-9 });
  const short = probeResponse(1, { t1: 120e-9 });
  near(long.at(-1)[1], PROBE.v, 0.01);
  near(short.at(-1)[1], PROBE.v, 0.01);
  assert.ok(peakOf(long) > peakOf(short) + 0.5, 'the long lead overshoots more');
  // ring period from successive upward crossings of the final value
  const ups = [];
  for (let i = 1; i < long.length; i++) {
    if (long[i - 1][1] < PROBE.v && long[i][1] >= PROBE.v) ups.push(long[i][0]);
  }
  const L = leadInductance(6);
  const zeta = dampingRatio(PROBE.sourceR, L, PROBE.tipC);
  const fd = ringFrequency(L, PROBE.tipC) * Math.sqrt(1 - zeta * zeta);
  near(ups[2] - ups[1], 1 / fd, 0.02 / fd);
});

test('screenshot pulse: 0.6 V overshoot gives a 5.6 V peak, above the 5.5 V absolute maximum', () => {
  const zeta = zetaForOvershoot(SHOT.overshoot / SHOT.v);
  near(zeta, 0.559, 0.001);
  near(SHOT.v * step2(SHOT.ringPeriod / 2, zeta, SHOT.ringPeriod), 5.6, 1e-9); // peak at half a ring period
  let peak = 0;
  for (let t = 0; t < SHOT.period; t += 1e-9) peak = Math.max(peak, shotAt(t));
  near(peak, 5.6, 0.002);
  assert.ok(peak > SHOT.absMax);
  near(shotAt(SHOT.high - 1e-9), 5, 0.01); // settled by the end of the high time
  near(shotAt(1e-6), 0, 1e-12); // low between pulses
  near(shotAt(2e-6 + 0.3e-6), shotAt(0.3e-6), 1e-9); // repeats every 2 µs
});

test('reading the screenshot with cursors', async () => {
  const { readCursors } = await import('./scopeLessonsModel.js');
  const p = readCursors(2e-6);
  assert.equal(p.kind, 'period');
  assert.equal(p.divs, 4);
  near(p.f, 500e3, 1e-6);
  const h = readCursors(-500e-9);
  assert.equal(h.kind, 'high');
  near(h.duty, 0.25, 1e-12);
  assert.equal(readCursors(4e-6).kind, 'two-periods');
  assert.equal(readCursors(1.2e-6).kind, 'none');
});
