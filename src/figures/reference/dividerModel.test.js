import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadedOutput, errorPercent } from './dividerModel.js';

// These are the numbers the chapter prints; the figure must agree with them.
test('divider figure matches the chapter text', () => {
  assert.equal(loadedOutput(Infinity), 4.8);
  assert.equal(Number(loadedOutput(1e6).toFixed(2)), 4.77);
  assert.equal(Number(loadedOutput(1e5).toFixed(2)), 4.53);
  assert.equal(loadedOutput(1e4), 3);
  assert.equal(Number(errorPercent(1e5).toFixed(1)), 5.7);
  assert.equal(Number(errorPercent(1e6).toFixed(1)), 0.6);
});
