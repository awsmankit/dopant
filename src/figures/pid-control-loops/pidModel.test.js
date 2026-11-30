import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANT, DT, ADC_STEP_C, simulate, pOnlyError, stepMetrics, quantize, driveJitter, PRESETS, pVerdict, sampleBreakdown, tuningAdvice } from './pidModel.js';

const r = (v, d) => Number(v.toFixed(d));
const a = Math.exp(-DT / PLANT.T); // 0.987578

test('plant numbers: one step of the block, and the ADC step of a TMP36 on a 5 V Arduino', () => {
  assert.equal(r(a, 6), 0.987578);
  assert.equal(r(ADC_STEP_C, 3), 0.488); // 5000 mV / 1024 / 10 mV per °C
  // 25 °C is 750 mV = 153.6 counts, read as 154 counts = 751.95 mV = 25.195 °C
  assert.equal(r(quantize(25), 3), 25.195);
});

test('P only, hand-worked first steps: Kp = 2 gives 50 % drive and 0.62 °C of rise after one sample', () => {
  const s = simulate({ kp: 2, duration: 10 });
  assert.equal(s.e[0], 25);
  assert.equal(s.u[0], 50); // 2 × 25
  assert.equal(r(s.temp[1] - 25, 4), r((1 - a) * 50, 4)); // 0.6211 °C
  assert.equal(r(s.temp[1] - 25, 4), 0.6211);
  // the sensor sees nothing for 5 s (10 samples), so the drive stays at 50 %
  for (let k = 0; k <= 10; k++) assert.equal(s.u[k], 50);
  // sample 11 sees the rise of sample 1: e = 25 − 0.6211, u = 2 × 24.3789
  assert.equal(r(s.u[11], 3), r(2 * (25 - 0.62111), 3));
});

test('P only leaves error = 25 / (1 + Kp × K) at steady state', () => {
  assert.equal(pOnlyError(2), 25 / 3);
  assert.equal(r(pOnlyError(6), 2), 3.57);
  for (const kp of [1, 2, 4, 6, 8]) {
    const s = simulate({ kp, duration: 1200 });
    assert.equal(r(50 - s.temp.at(-1), 3), r(pOnlyError(kp), 3), `Kp ${kp}`);
  }
});

test('P only: low gain creeps up, high gain overshoots, very high gain keeps swinging', () => {
  const low = stepMetrics(simulate({ kp: 2 }));
  assert.equal(low.overshoot, 0);
  assert.ok(low.peak < 42);
  const mid = simulate({ kp: 8 });
  const peak = Math.max(...mid.temp);
  assert.ok(peak - mid.temp.at(-1) > 3, 'Kp 8 overshoots its own final value');
  const high = stepMetrics(simulate({ kp: 18 }));
  assert.ok(high.swing > 4, 'Kp 18 still swings by several degrees after 4 minutes');
});

test('PID, hand-worked first steps with Kp 6, Ki 0.2, Kd 10', () => {
  const s = simulate({ ...PRESETS.good, duration: 10 });
  // k = 0: e = 25, P = 150, D = 0, I = 0, so the controller wants 150 % and gets 100 %
  assert.equal(s.p[0], 150);
  assert.equal(s.d[0], 0);
  assert.equal(s.want[0], 150);
  assert.equal(s.u[0], 100);
  // the output is pinned and the error pushes further, so the clamp adds nothing to I
  assert.equal(s.i[1], 0);
  // without the clamp, I grows by Ki × e × dt = 0.2 × 25 × 0.5 = 2.5 per sample
  const free = simulate({ ...PRESETS.good, windup: 'none', duration: 10 });
  assert.equal(free.i[1], 2.5);
  assert.equal(free.i[2], 5);
  // k = 11: the sensor sees the first rise, 100 % × (1 − a) = 1.2422 °C
  const rise = (1 - a) * 100;
  assert.equal(r(s.meas[11] - 25, 4), 1.2422);
  assert.equal(r(s.d[11], 3), r((-10 * rise) / 0.5, 3)); // −24.84 %
  assert.equal(r(s.p[11], 3), r(6 * (25 - rise), 3)); // 142.55 %
});

test('I removes the steady-state error that P leaves', () => {
  const pOnly = stepMetrics(simulate({ kp: 6 }));
  const pi = stepMetrics(simulate({ kp: 6, ki: 0.2 }));
  assert.ok(pOnly.finalError > 3.5);
  assert.ok(Math.abs(pi.finalError) < 0.05);
  // at the end the I term alone holds the 25 % drive the block needs
  const s = simulate({ kp: 6, ki: 0.2, duration: 600 });
  assert.equal(r(s.i.at(-1), 1), 25);
  // too much I overshoots
  assert.ok(stepMetrics(simulate({ kp: 6, ki: 0.8 })).overshoot > 20);
});

test('D damps overshoot, too much D brings oscillation back', () => {
  const noD = stepMetrics(simulate({ kp: 8, ki: 0.3 }));
  const someD = stepMetrics(simulate({ kp: 8, ki: 0.3, kd: 15 }));
  const tooMuch = stepMetrics(simulate({ kp: 8, ki: 0.3, kd: 50 }));
  assert.ok(noD.overshoot > 10);
  assert.ok(someD.overshoot < 2);
  assert.ok(tooMuch.swing > 2);
});

test('D amplifies the ADC steps; a filter on the measurement calms the drive', () => {
  const base = { kp: 8, ki: 0.3, sensor: 'adc', noise: 0.5 };
  const j0 = driveJitter(simulate({ ...base, kd: 0 }), 100);
  const j15 = driveJitter(simulate({ ...base, kd: 15 }), 100);
  const j15f = driveJitter(simulate({ ...base, kd: 15, filterTf: 1 }), 100);
  assert.ok(j0 < 2, `no D: ${j0}`);
  assert.ok(j15 > 10, `Kd 15: ${j15}`);
  assert.ok(j15f < 4, `Kd 15 filtered: ${j15f}`);
  // the braking survives the filter
  assert.ok(stepMetrics(simulate({ ...base, kd: 15, filterTf: 1 })).overshoot < 3);
  assert.ok(stepMetrics(simulate({ ...base })).overshoot > 12);
});

test('windup: heater supply switched on at 60 s', () => {
  const run = (windup) => Math.max(...simulate({ ...PRESETS.good, windup, supplyOn: 60 }).temp);
  const none = run('none');
  const limit = run('limit');
  const stop = run('stop');
  assert.ok(none > 70, `no protection peaks at ${none}`);
  assert.ok(limit > 60 && limit < none);
  assert.ok(stop < 50.5);
  // the I term with no protection: about Ki × 25 × 60 s = 300 % before the heater works
  const s = simulate({ ...PRESETS.good, windup: 'none', supplyOn: 60 });
  assert.ok(s.i[Math.round(60 / DT)] > 290);
});

test('open loop holds only while nothing changes; closed loop recovers from a fan', () => {
  const fan = (t) => (t >= 150 ? 10 : 0);
  const open = simulate({ open: true, openDrive: 25, cooling: fan, duration: 600 });
  // a fixed 25 % drive: rise = 25 × (1 − a^k), 24.4 °C after 149 s (k = 298), heading for 25 °C
  assert.equal(r(open.temp[298] - 25, 4), r(25 * (1 - a ** 298), 4));
  assert.equal(r(open.temp[298] - 25, 1), 24.4);
  assert.equal(r(open.temp.at(-1), 1), 40);
  const closed = simulate({ ...PRESETS.good, cooling: fan, duration: 600 });
  assert.equal(r(closed.temp.at(-1), 1), 50);
  assert.equal(r(closed.u.at(-1), 1), 35); // 25 % + 10 % to replace the fan's loss
});

test('the tuned preset settles without overshoot', () => {
  const m = stepMetrics(simulate(PRESETS.good));
  assert.ok(m.overshoot < 1);
  assert.ok(m.settle < 40);
});

test('the step-through repeats the sketch arithmetic', () => {
  const g = PRESETS.good;
  const s = simulate(g);
  const b0 = sampleBreakdown(s, 0, g);
  assert.equal(b0.millis, 0);
  assert.equal(b0.error, 25);
  assert.equal(b0.out, 150);
  assert.equal(b0.pinned, true);
  assert.equal(b0.iAdd, 0);
  assert.equal(b0.drive, 100);
  assert.equal(b0.pwm, 255); // 100 × 255 / 100
  // every sample: out = P + I + D, the drive is out limited to 0…100, and I[k+1] = I[k] + iAdd
  for (let k = 0; k < 120; k++) {
    const b = sampleBreakdown(s, k, g);
    assert.equal(r(b.out, 9), r(s.want[k], 9));
    assert.equal(r(b.drive, 9), r(s.u[k], 9));
    assert.equal(r(b.i + b.iAdd, 9), r(s.i[k + 1], 9));
  }
  // a hand-checked sample in the middle: 30 s
  const b = sampleBreakdown(s, 60, g);
  assert.equal(b.millis, 30000);
  assert.equal(r(b.p, 6), r(6 * (50 - b.temp), 6));
  assert.equal(r(b.d, 6), r((-10 * (b.temp - s.meas[59])) / 0.5, 6));
  assert.equal(b.pwm, Math.trunc((b.drive * 255) / 100));
});

test('P-only verdicts follow the drawing', () => {
  const v = (kp) => pVerdict(stepMetrics(simulate({ kp }))).text;
  assert.match(v(2), /Too little/);
  assert.match(v(8), /Overshoots/);
  assert.match(v(16), /keeps swinging/);
});

test('Ziegler–Nichols from the heater: swings for ever from Kp 12.5 with a 20 s period', () => {
  const s = simulate({ kp: 12.5, duration: 1500 });
  const tail = s.temp.slice(-800);
  assert.ok(Math.max(...tail) - Math.min(...tail) > 0.5);
  assert.ok(Math.max(...simulate({ kp: 12, duration: 1500 }).temp.slice(-800)) - 50 < -1.9); // 12 settles
  // rule (Åström and Murray, table 10.1b): Kp = 0.6 kc, Ti = 0.5 Tc, Td = 0.125 Tc; Ki = Kp/Ti, Kd = Kp × Td
  const kp = 0.6 * 12.5;
  const ki = kp / (0.5 * 20);
  const kd = kp * 0.125 * 20;
  assert.equal(kp, 7.5);
  assert.equal(ki, 0.75);
  assert.equal(kd, 18.75);
  const m = stepMetrics(simulate({ kp, ki, kd }));
  assert.ok(m.overshoot > 12 && m.overshoot < 25, `ZN overshoot ${m.overshoot}`);
});

test('tuning advice walks P, then D, then I', () => {
  const adv = (g) => tuningAdvice(g, stepMetrics(simulate(g))).step;
  assert.equal(adv({ kp: 2, ki: 0, kd: 0 }), 1);
  assert.equal(adv({ kp: 8, ki: 0, kd: 0 }), 2);
  assert.equal(adv({ kp: 8, ki: 0, kd: 20 }), 3);
  assert.equal(adv({ kp: 8, ki: 0.3, kd: 20 }), 4);
  assert.equal(adv({ kp: 16, ki: 0, kd: 0 }), 0);
});
