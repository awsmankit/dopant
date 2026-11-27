import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, noiseMarginHigh, noiseMarginLow, zone, stepResponse, ringExtremes, ringingWave, EDGES } from './logicLevelsModel.js';

test('noise margins match the chapter: 1.2 V high, 0.6 V low', () => {
  assert.equal(Number(noiseMarginHigh().toFixed(2)), 1.2);
  assert.equal(Number(noiseMarginLow().toFixed(2)), 0.6);
  assert.equal(LEVELS.vil, 0.3 * LEVELS.vcc);
  assert.equal(LEVELS.vih, 0.6 * LEVELS.vcc);
  assert.deepEqual([zone(1.0), zone(2.0), zone(3.5)], ['low', 'undefined', 'high']);
});

test('the step response overshoots by os and rings back by os²', () => {
  for (const os of [0.1, 0.3, 0.6]) {
    let max = -Infinity;
    let minAfter = Infinity;
    let tPeak = 0;
    for (let t = 0; t < 30e-9; t += 1e-11) {
      const v = stepResponse(t, os);
      if (v > max) { max = v; tPeak = t; }
    }
    for (let t = tPeak; t < tPeak + 6e-9; t += 1e-11) minAfter = Math.min(minAfter, stepResponse(t, os));
    assert.ok(Math.abs(max - 1 - os) < 1e-3);
    assert.ok(Math.abs(minAfter - (1 - os * os)) < 1e-3);
  }
  assert.ok(stepResponse(5e-9, 0) < 1 && stepResponse(50e-9, 0) > 0.999);
});

test('ringing breaks the smaller low-side margin first', () => {
  // ring-back of the low level reaches VIL when 3.3 os² = 0.6, os = 0.43; the high side needs os = 0.60
  assert.equal(zone(ringExtremes(0.45).fallBump), 'undefined');
  assert.equal(zone(ringExtremes(0.45).riseDip), 'high');
  assert.equal(zone(ringExtremes(0.62).riseDip), 'undefined');
  assert.ok(Math.abs(ringingWave(EDGES.fall - 1e-12, 0.2) - LEVELS.voh) < 0.01);
});
