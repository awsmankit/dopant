import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadsNoReuse, loadsTiled, footprintBytes, largestFittingTile, formatBytes, loadsPerStep, stepsPerTile, cTiles, formatCount } from './tiledModel.js';

test('chapter numbers for N = 4096, T = 64', () => {
  assert.equal(loadsNoReuse(4096), 137438953472);
  assert.equal(loadsTiled(4096, 64), 2147483648);
  assert.equal(loadsNoReuse(4096) / loadsTiled(4096, 64), 64);
  assert.equal(footprintBytes(64), 48 * 1024);
  assert.equal(formatBytes(footprintBytes(64)), '48 KiB');
  assert.equal(formatCount(loadsTiled(4096, 64)), '2,147,483,648');
});

test('the decomposition multiplies out to 2N^3 / T', () => {
  for (const t of [1, 8, 64, 512, 4096]) {
    assert.equal(loadsPerStep(t) * stepsPerTile(4096, t) * cTiles(4096, t), loadsTiled(4096, t));
  }
  assert.equal(loadsTiled(4096, 1), loadsNoReuse(4096));
});

test('check-yourself 6: 1 MiB scratchpad gives T = 256 and 536,870,912 loads', () => {
  assert.equal(footprintBytes(256), 786432);
  assert.equal(footprintBytes(512), 3145728);
  assert.equal(largestFittingTile(1024 * 1024), 256);
  assert.equal(loadsTiled(4096, 256), 536870912);
  assert.equal(largestFittingTile(32 * 1024), 32);
  assert.equal(largestFittingTile(24 * 1024 * 1024), 1024);
});
