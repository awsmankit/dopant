import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FREQS, rippleEstimate, steadyRipple, startup, settle1pct, STEP, average, steadyWave } from './pwmModel.js';

test("ripple table: 255 mV at 490.2 Hz, 128 mV at 976.6 Hz, 4.0 mV at 31 373 Hz", () => {
  assert.equal(Math.round(FREQS[2].f), 31373);
  const est = FREQS.map(({ f }) => rippleEstimate(0.5, f) * 1e3);
  assert.deepEqual([Math.round(est[0]), Math.round(est[1]), Number(est[2].toFixed(1))], [255, 128, 4.0]);
  // the exact RC answer agrees to within 1 %
  for (const { f } of FREQS) assert.ok(Math.abs(steadyRipple(0.5, f).pp / rippleEstimate(0.5, f) - 1) < 0.01);
});

test('8-bit steps of 19.6 mV, settling in 46 ms, average 2.5 V at half duty', () => {
  assert.equal(Number((STEP * 1e3).toFixed(1)), 19.6);
  assert.equal(Math.round(settle1pct() * 1e3), 46);
  assert.ok(Math.abs(average(127.5) - 2.5) < 1e-9);
});

test('the start-up converges onto the steady ripple band around D × VCC', () => {
  const pts = startup(0.5, FREQS[0].f, 0.1);
  const tail = pts.slice(-6).map((p) => p[1]);
  const { vmax, vmin } = steadyRipple(0.5, FREQS[0].f);
  assert.ok(Math.abs(Math.max(...tail) - vmax) < 0.001 && Math.abs(Math.min(...tail) - vmin) < 0.001);
  const w = steadyWave(0.5, FREQS[0].f, 2);
  assert.ok(Math.abs(w[0][1] - vmin) < 1e-9 && Math.abs(w.at(-1)[1] - vmin) < 1e-6);
});
