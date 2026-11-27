import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRONT, totalFrontTracks, frontPowerTracks, frontSignalTracks, supplyPath, metalLayersOnPath, verticalHops, isPowerTrack } from './backsidePowerModel.js';

test('track counts in the illustrative stack', () => {
  assert.equal(totalFrontTracks(), 10 + 10 + 10 + 6 + 6 + 4 + 3 + 2); // 51
  assert.equal(frontPowerTracks('front'), 16);
  assert.equal(frontSignalTracks('front'), 35);
  assert.equal(frontPowerTracks('back'), 0);
  assert.equal(frontSignalTracks('back'), 51);
  assert.equal(isPowerTrack('front', FRONT[0], 0), true);
  assert.equal(isPowerTrack('back', FRONT[0], 0), false);
});

test('supply path is shorter from the back', () => {
  assert.deepEqual(supplyPath('front'), ['M7', 'M6', 'M5', 'M4', 'M3', 'M2', 'M1', 'M0', 'contact']);
  assert.deepEqual(supplyPath('back'), ['BM2', 'BM1', 'BM0', 'nano-TSV']);
  assert.equal(metalLayersOnPath('front'), 8);
  assert.equal(metalLayersOnPath('back'), 3);
  assert.equal(verticalHops('front'), 8); // 7 vias + contact
  assert.equal(verticalHops('back'), 3); // 2 vias + nano-TSV
});
