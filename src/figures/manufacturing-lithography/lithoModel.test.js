import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cd, pitchFromCd, impliedK1, dofScale, photonEv, K1_FLOOR,
  LOOP_STEPS, STATIONS, masksUsed, nextStation, visited, daysPerStep,
  SINGLE_PITCH, linePositions, conflicts, maskPitch, masksNeeded, alternate,
  erf, threshold, maskRects, pullback, cornerLoss, hammerheadForZero, serifForZero, printedRuns, OPC, bulge, SERIF_PRESET,
} from './lithoModel.js';

const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('Rayleigh table at k1 = 0.25 matches the hand-worked chapter values', () => {
  near(cd(K1_FLOOR, 193, 0.93), 51.9);
  near(cd(K1_FLOOR, 193, 1.35), 35.7);
  near(pitchFromCd(cd(K1_FLOOR, 193, 1.35)), 71.5);
  near(cd(K1_FLOOR, 13.5, 0.33), 10.2);
  near(pitchFromCd(cd(K1_FLOOR, 13.5, 0.33)), 20.5);
  near(cd(K1_FLOOR, 13.5, 0.55), 6.1);
  near(dofScale(193, 0.93), 223, 0.5);
  near(dofScale(193, 1.35), 106, 0.5);
  near(dofScale(13.5, 0.33), 124, 0.5);
  near(dofScale(13.5, 0.55), 45, 0.5);
});

test('k1 implied by the manufacturers\' stated resolutions', () => {
  near(impliedK1(38, 193, 1.35), 0.27, 0.005); // ASML NXT:2050i, 38 nm dipole
  near(impliedK1(13, 13.5, 0.33), 0.32, 0.005); // ASML NXE:3600D, 13 nm
  near(impliedK1(8, 13.5, 0.55), 0.33, 0.005); // ASML EXE:5000, 8 nm
  near(cd(0.3, 13.5, 0.33), 12.3); // ZEISS and ASML talk
  near(impliedK1(45, 193, 1.35), 0.315, 0.001); // Check yourself 1
  near(impliedK1(24, 13.5, 0.33), 0.59, 0.005); // Check yourself 2
  near(photonEv(13.5), 91.8, 0.1);
  near(photonEv(193), 6.4, 0.05);
});

test('the loop builds one layer with one mask and visits every station', () => {
  const last = LOOP_STEPS.length - 1;
  assert.equal(masksUsed(last), 1);
  assert.equal(masksUsed(2), 0);
  assert.equal(visited(last).size, STATIONS.length);
  assert.equal(nextStation(0), 'deposit');
  assert.equal(nextStation(last), null);
  assert.equal(LOOP_STEPS[last].state.insulator, 'flat');
  for (const s of LOOP_STEPS.slice(1)) assert.ok(STATIONS.some((st) => st.id === s.station));
  // 12 weeks over 400 to 1,400 steps: about 0.2 and 0.06 days per step
  near(daysPerStep(12, 400), 0.21, 0.005);
  near(daysPerStep(12, 1400), 0.06, 0.005);
});

test('multi-patterning: 76 nm single pitch, two masks at 40 nm, three at 36 nm', () => {
  assert.equal(SINGLE_PITCH, 76);
  assert.equal(masksNeeded(80), 1);
  assert.equal(masksNeeded(76), 1);
  assert.equal(masksNeeded(40), 2);
  assert.equal(masksNeeded(36), 3);
  assert.equal(masksNeeded(24), 4);

  const x40 = linePositions(40);
  assert.equal(x40.length, 9); // 0, 40, ..., 320
  assert.equal(conflicts(x40, alternate(x40.length, 2)).length, 0);
  assert.equal(maskPitch(x40, alternate(x40.length, 2), 0), 80);
  assert.equal(conflicts(x40, alternate(x40.length, 1)).length, 8); // every neighbour pair (80 nm apart is fine)

  const x36 = linePositions(36);
  assert.equal(maskPitch(x36, alternate(x36.length, 2), 1), 72);
  assert.ok(conflicts(x36, alternate(x36.length, 2)).length > 0);
  assert.equal(conflicts(x36, alternate(x36.length, 3)).length, 0);
  assert.equal(maskPitch(x36, alternate(x36.length, 3), 0), 108);
});

test('OPC model: erf, dose to size and the line-end pull-back match the hand-worked values', () => {
  near(erf(0), 0, 1e-7);
  near(erf(1), 0.8427, 1e-4);
  near(erf(-0.5), -0.5205, 1e-4);
  // threshold = 0.5 · erf(w / (√2 σ)) = 0.5 · erf(1.4142) = 0.4772
  near(threshold(40, 20), 0.4772, 1e-4);
  // Semi-infinite line: 0.5 · erf(w / (2√2 σ)) · (1 − erf(u)) = t gives u = −0.369, end at −10.4 nm
  const plain = maskRects();
  near(pullback(plain), 10.4, 0.2);
  // The outer corner is rounded off, and a serif reduces the loss
  const loss = cornerLoss(plain);
  assert.ok(loss > 5, `corner loss ${loss}`);
  assert.ok(cornerLoss(maskRects({ s: 24 })) < loss);
  // A hammerhead pushes the end back out; the solver finds the length that zeroes it
  const e = hammerheadForZero();
  assert.ok(e > 0 && e < 40, `hammerhead ${e}`);
  near(pullback(maskRects({ e, h: e / 2 })), 0, 0.05);
  near(cornerLoss(maskRects({ s: serifForZero() })), 0, 0.05);
  // Filling the corner completely makes the print spill outside the edges; the preset is a compromise
  assert.ok(bulge(plain) < 0.5);
  assert.ok(bulge(maskRects({ s: serifForZero() })) > 4);
  assert.ok(bulge(maskRects({ s: SERIF_PRESET })) < 2);
  assert.ok(cornerLoss(maskRects({ s: SERIF_PRESET })) < loss / 2);
  // A long straight stretch of the vertical arm prints at its drawn 40 nm width
  const row = printedRuns(plain, OPC, 1).find((r) => r.y === 40);
  near(row.x1 - row.x0, 40, 0.3);
});
