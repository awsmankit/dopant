import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layerDepth, stub, slotDetour, MIN_STUB } from './viaModel.js';

const r = (x) => Number(x.toFixed(3));

test('layer depths on a 1.6 mm 6-layer board', () => {
  assert.equal(layerDepth(0), 0);
  assert.equal(r(layerDepth(2)), 0.64);
  assert.equal(r(layerDepth(5)), 1.6);
});

test('stub below layer 3 and back-drilling', () => {
  const s = stub(2);
  assert.equal(r(s.full), 0.96); // three of the five gaps
  assert.equal(r(s.remaining), 0.96);
  assert.equal(r(stub(2, 0.5).remaining), 0.46);
  // The drill can never reach layer 3.
  assert.equal(r(stub(2, 5).remaining), MIN_STUB);
  // Leaving on the bottom layer uses the whole barrel: no stub.
  assert.equal(r(stub(5).remaining), 0);
});

test('slot detour', () => {
  const slot = { x0: 10, x1: 12, y0: 0, y1: 20 };
  assert.equal(slotDetour(25, slot).crosses, false);
  const a = slotDetour(5, slot);
  assert.equal(a.endY, 0);
  assert.equal(a.extra, 10);
  assert.equal(a.area, 10);
  const b = slotDetour(10, slot);
  assert.equal(b.extra, 20); // worst case: the middle of the slot
  assert.equal(b.area, 20);
});
