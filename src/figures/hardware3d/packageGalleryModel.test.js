import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKAGES, dualRowPins, quadPins, bgaBalls, signedArea, IN } from './packageGalleryModel.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('pitches are the chapter values', () => {
  const p = Object.fromEntries(PACKAGES.map((x) => [x.id, x.pitchMm]));
  assert.ok(near(p.dip28, 2.54));
  assert.equal(p.soic8, 1.27);
  assert.equal(p.qfn32, 0.5);
  assert.equal(p.bga, 0.8);
  assert.equal(p.tqfp32, null); // the chapter gives no TQFP pitch
});

test('DIP-28 numbering runs counter-clockwise from the notch end', () => {
  const pins = dualRowPins(28, 0.1 * IN, 0.3 * IN);
  assert.equal(pins.length, 28);
  assert.ok(signedArea(pins) > 0);
  const by = (n) => pins.find((q) => q.n === n);
  assert.ok(near(by(1).x, by(28).x)); // pin 1 faces pin 28 across the package
  assert.ok(near(by(14).x, by(15).x)); // pin 14 faces pin 15 at the far end
  assert.ok(by(1).x < by(14).x); // pin 1 is at the notch (-x) end
  assert.ok(near(by(2).x - by(1).x, 2.54));
});

test('quad numbering runs counter-clockwise and pin 1 is at the marked corner', () => {
  const pins = quadPins(32, 0.5, 4.6);
  assert.equal(pins.length, 32);
  assert.ok(signedArea(pins) > 0);
  assert.ok(pins[0].x < 0 && pins[0].z < 0);
  assert.equal(pins[8].side, 'near');
  assert.ok(near(pins[1].z - pins[0].z, 0.5));
});

test('BGA balls are named by row letter and column', () => {
  const balls = bgaBalls(10, 0.8);
  assert.equal(balls.length, 100);
  assert.equal(balls[0].name, 'A1');
  assert.equal(balls[99].name, 'K10');
  assert.ok(!balls.some((b) => /^I/.test(b.name)));
});
