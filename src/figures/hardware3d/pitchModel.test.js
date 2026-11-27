import { test } from 'node:test';
import assert from 'node:assert/strict';
import { densityPerMm2, pitchForDensity, roundDensity, LEVELS, pitchLabel, densityLabel } from './pitchModel.js';

// The values the advanced-packaging chapter prints for 1 / p².
test('density matches the chapter', () => {
  assert.equal(roundDensity(130), 59);
  assert.equal(roundDensity(100), 100);
  assert.equal(roundDensity(55), 331);
  assert.equal(roundDensity(45), 494);
  assert.equal(roundDensity(25), 1600);
  assert.equal(roundDensity(10), 10000);
  assert.equal(roundDensity(1), 1000000);
  assert.equal(roundDensity(1000), 1);
});

test('halving the pitch quadruples the density', () => {
  assert.equal(densityPerMm2(50) / densityPerMm2(100), 4);
  assert.ok(Math.abs(pitchForDensity(100) - 100) < 1e-9);
});

test('level labels', () => {
  const c4 = LEVELS.find((l) => l.id === 'c4');
  assert.equal(pitchLabel(c4), '100 to 130 µm');
  assert.equal(densityLabel(c4), '59 to 100 per mm²');
  const micro = LEVELS.find((l) => l.id === 'micro');
  assert.equal(densityLabel(micro), '331 to 1,600 per mm²');
});
