import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addressable,
  busWidth,
  DESIGNATOR_LETTERS,
  isAsserted,
  NOTATIONS,
  parseDesignator,
  peakOps,
  shareOfPeak,
  toBytes,
  TPU,
  TPU_MEAN_TOPS,
  TPU_PEAK_TOPS,
  WORKLOADS,
} from './drawingsModel.js';

test('active low: asserted at 0 V, active high: asserted at the supply', () => {
  for (const n of NOTATIONS.filter((x) => x.activeLow)) {
    assert.equal(isAsserted(false, n.activeLow), true, n.id);
    assert.equal(isAsserted(true, n.activeLow), false, n.id);
  }
  const plain = NOTATIONS.find((x) => x.id === 'plain');
  assert.equal(isAsserted(true, plain.activeLow), true);
  // Check question 1: WE_n held at 3.3 V does not write.
  assert.equal(isAsserted(true, true), false);
});

test('bus ranges and address counts from the chapter', () => {
  assert.equal(busWidth(7, 0), 8); // D[7:0]
  assert.equal(addressable(busWidth(11, 0)), 4096); // A[11:0]
  assert.equal(addressable(busWidth(15, 0)), 65_536); // A[15:0]
  assert.equal(busWidth(31, 0) / 8, 4); // D[31:0] is 4 bytes
});

test('reference designators decode', () => {
  assert.deepEqual(parseDesignator('R12'), { letters: 'R', number: 12, part: 'resistor' });
  assert.equal(parseDesignator('U3').part, 'integrated circuit');
  assert.equal(parseDesignator('TP1').part, 'test point');
  assert.equal(parseDesignator('R'), null);
  for (const k of ['R', 'C', 'L', 'D', 'Q', 'U', 'J', 'SW', 'F', 'TP']) assert.ok(DESIGNATOR_LETTERS[k], k);
});

test('units: the chapter\'s conversions', () => {
  assert.equal(toBytes({ n: 24, prefix: 'M', binary: true, unit: 'B' }), 25_165_824);
  assert.equal(toBytes({ n: 25, prefix: 'M', binary: false, unit: 'B' }), 25_000_000);
  const mib28 = toBytes({ n: 28, prefix: 'M', binary: true, unit: 'B' });
  assert.equal(mib28, 29_360_128); // 29.36 million bytes
  assert.ok(Math.abs(mib28 / 28e6 - 1 - 0.049) < 0.001); // 4.9 % more than 28 MB
  assert.equal(toBytes({ n: 8, prefix: 'M', binary: false, unit: 'b' }), 1e6); // 8 Mb = 1 MB
  assert.equal(toBytes({ n: 1, prefix: 'M', binary: true, unit: 'B' }), 1_048_576);
  // 24 MiB is about 0.7 % more than 25 MB.
  assert.ok(Math.abs(25_165_824 / 25e6 - 1.0066) < 0.0001);
});

test('TPU: peak is units × 2 × clock, measured is far lower', () => {
  assert.equal(TPU.macs, 65_536);
  assert.equal(TPU_PEAK_TOPS, 91.7504); // the chapter prints 91.75
  assert.equal(peakOps(128 * 128, 2, 1e9), 32_768_000_000_000); // check question 3
  const mean = WORKLOADS.reduce((s, w) => s + w.tops, 0) / WORKLOADS.length;
  assert.ok(Math.abs(mean - TPU_MEAN_TOPS) < 0.05);
  assert.equal(Math.round(shareOfPeak(TPU_MEAN_TOPS) * 100), 23);
  assert.equal(Math.round(shareOfPeak(86) * 1000) / 10, 93.5);
  assert.equal(Math.round(shareOfPeak(2.8) * 1000) / 10, 3.0);
});
