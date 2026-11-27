import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, halfPitch, minPitch, dofScale, impliedK1, exposuresNeeded, maxNA, needsImmersion } from './rayleighModel.js';

const r1 = (x) => Math.round(x * 10) / 10;

test('reproduces the chapter table at k1 = 0.25', () => {
  const rows = PRESETS.map((p) => [r1(halfPitch(0.25, p.lambda, p.na)), r1(minPitch(0.25, p.lambda, p.na)), Math.round(dofScale(p.lambda, p.na))]);
  assert.deepEqual(rows, [
    [51.9, 103.8, 223],
    [35.7, 71.5, 106],
    [10.2, 20.5, 124],
    [6.1, 12.3, 45],
  ]);
});

test('implied k1 of manufacturer figures', () => {
  assert.equal(Math.round(impliedK1(38, 193, 1.35) * 100) / 100, 0.27);
  assert.equal(Math.round(impliedK1(8, 13.5, 0.55) * 100) / 100, 0.33);
  assert.equal(Math.round(impliedK1(45, 193, 1.35) * 1000) / 1000, 0.315);
  assert.equal(r1(halfPitch(0.3, 13.5, 0.33)), 12.3);
});

test('worked example: a 40 nm metal pitch', () => {
  const imm = minPitch(0.25, 193, 1.35);
  assert.equal(exposuresNeeded(40, imm), 2);
  assert.equal(r1(imm / 2), 35.7);
  assert.equal(r1(imm / 4), 17.9);
  const euv = minPitch(0.25, 13.5, 0.33);
  assert.equal(exposuresNeeded(40, euv), 1);
  assert.equal(Math.round(impliedK1(20, 13.5, 0.33) * 100) / 100, 0.49);
});

test('check-yourself: 24 nm half-pitch (48 nm pitch)', () => {
  assert.equal(exposuresNeeded(48, minPitch(0.25, 193, 1.35)), 2);
  assert.equal(exposuresNeeded(48, minPitch(0.25, 13.5, 0.33)), 1);
  assert.equal(Math.round(impliedK1(24, 13.5, 0.33) * 100) / 100, 0.59);
});

test('history: 68 times from 1975 to 2010', () => {
  const ratio = halfPitch(1.0, 436, 0.16) / halfPitch(0.28, 193, 1.35);
  assert.equal(Math.round(ratio), 68);
});

test('NA limits and immersion', () => {
  assert.equal(maxNA(13.5), 0.55);
  assert.equal(maxNA(193), 1.35);
  assert.equal(maxNA(248), 0.93);
  assert.equal(needsImmersion(0.93), false);
  assert.equal(needsImmersion(1.35), true);
});
