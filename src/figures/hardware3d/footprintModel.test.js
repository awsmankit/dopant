import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QFN, R0603, qfnPads, padUnderPin, inchToMm, qfnExtent, snaps } from './footprintModel.js';

test('QFN-32 numbering and pitch', () => {
  const pads = qfnPads();
  assert.equal(pads.length, 32);
  const p = Object.fromEntries(pads.map((x) => [x.pin, x]));
  // Pin 1 at the top of the left side, counting down the left, along the bottom, up the right, back along the top.
  assert.ok(p[1].x < 0 && p[1].y < 0 && p[1].side === 0);
  assert.ok(p[8].x < 0 && p[8].y > 0);
  assert.ok(p[9].y > 0 && p[9].x < 0 && p[9].side === 1);
  assert.ok(p[17].x > 0 && p[17].y > 0);
  assert.ok(p[25].y < 0 && p[25].x > 0);
  assert.ok(p[32].y < 0 && p[32].x < 0);
  // Neighbours are one pitch apart (0.5 mm, the chapter's value).
  assert.equal(Number((p[2].y - p[1].y).toFixed(6)), 0.5);
  assert.equal(Number((p[10].x - p[9].x).toFixed(6)), 0.5);
  // Pads span 3.5 mm per side, inside the 5 mm body.
  assert.equal(p[8].y - p[1].y, 3.5);
  assert.ok(qfnExtent().courtyard > QFN.body / 2);
});

test('0603 is 1.6 x 0.8 mm', () => {
  assert.equal(Number(inchToMm(0.06).toFixed(2)), 1.52);
  // The chapter (and KiCad's R_0603_1608Metric name) rounds the imperial 0.06 x 0.03 in to 1.6 x 0.8 mm.
  assert.deepEqual(R0603.body, [1.6, 0.8]);
});

test('rotating the part moves pin 1 to the wrong pad', () => {
  assert.equal(padUnderPin(1, 0), 1);
  assert.equal(padUnderPin(1, 1), 9);
  assert.equal(padUnderPin(1, 2), 17);
  assert.equal(padUnderPin(1, 3), 25);
  assert.equal(padUnderPin(32, 1), 8);
  assert.equal(padUnderPin(1, -1), 25);
  assert.ok(snaps(0.3, 0.3));
  assert.ok(!snaps(1, 0));
});
