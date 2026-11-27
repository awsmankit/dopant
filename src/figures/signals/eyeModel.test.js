import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deBruijn, receivedWave, eyeTraces, measureEye, lossDb, bestDeemphasis, maskHits, UI, DJ } from './eyeModel.js';

const bits = deBruijn(7);

test('the pattern has every 7-bit run exactly once', () => {
  assert.equal(bits.length, 128);
  const seen = new Set();
  for (let k = 0; k < 128; k++) seen.add(Array.from({ length: 7 }, (_, j) => bits[(k + j) % 128]).join(''));
  assert.equal(seen.size, 128);
});

test("loss uses the chapter's dielectric figures: 0.57 dB/in at 5 GHz, 1.14 at 10 GHz", () => {
  assert.equal(Number(lossDb(1, 5e9).toFixed(2)), 0.57);
  assert.equal(Number(lossDb(1, 10e9).toFixed(2)), 1.14);
  assert.equal(Number(lossDb(10, 10e9).toFixed(1)), 11.4);
});

test('a short trace gives a 200 mV eye, 100 ps UI minus the 20 ps jitter wide', () => {
  const m = measureEye(eyeTraces(receivedWave(bits, 0), bits));
  assert.ok(Math.abs(m.height - 0.2) < 0.004, `height ${m.height}`);
  assert.ok(Math.abs(m.width - (UI - DJ)) < 3e-12, `width ${m.width}`);
  assert.ok(Math.abs(m.spread - DJ) < 2e-12);
  assert.equal(maskHits(eyeTraces(receivedWave(bits, 0), bits)), 0);
});

test('loss closes the eye and de-emphasis reopens it', () => {
  const h = (inch, c = 0) => measureEye(eyeTraces(receivedWave(bits, inch, c), bits)).height;
  assert.ok(h(10) < h(5) && h(5) < h(0));
  assert.ok(h(20) < 0.08);
  const c = bestDeemphasis(bits, 20);
  assert.ok(c > 0);
  assert.ok(h(20, c) > h(20) + 0.015);
  assert.ok(Math.abs(h(10) - 0.1) < 0.005); // 10 inches halves the eye, as in the figure spec
});
