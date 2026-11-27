import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sclkAt, sampleTimes, sampleIsRising, dataCells, receive, bitsToByte, SCK_HZ } from './spiModel.js';

test('mode 0 idles low and samples on rising edges; mode 3 idles high and also samples on rising edges', () => {
  assert.equal(sclkAt(0, 0), 0);
  assert.equal(sclkAt(3, 0), 1);
  assert.equal(sampleIsRising(0), true);
  assert.equal(sampleIsRising(1), false);
  assert.equal(sampleIsRising(2), false);
  assert.equal(sampleIsRising(3), true);
});

test('0xA5 out and 0x3C back, both read correctly in mode 0', () => {
  assert.deepEqual(dataCells(0xa5, 0).map((c) => c.level), [1, 0, 1, 0, 0, 1, 0, 1]);
  assert.deepEqual(dataCells(0x3c, 0).map((c) => c.level), [0, 0, 1, 1, 1, 1, 0, 0]);
  for (const m of [0, 1, 2, 3]) {
    assert.equal(bitsToByte(receive(0xa5, m, m)), 0xa5);
    assert.equal(bitsToByte(receive(0x3c, m, m)), 0x3c);
  }
  assert.equal(8 / SCK_HZ, 1e-6);
});

test('data has half a clock to settle: samples sit midway between changes', () => {
  const cells = dataCells(0xa5, 0);
  sampleTimes(0).forEach((t, i) => assert.equal(t - cells[i].t0, 1));
});

test('a mode 1 peripheral on a mode 0 controller samples just as the data changes', () => {
  const r = receive(0xa5, 0, 1, 0);
  assert.ok(r.every((b) => b === null));
  assert.equal(bitsToByte(r), null);
  // and the controller cannot read what that peripheral sends either
  assert.equal(bitsToByte(receive(0x3c, 1, 0, 0)), null);
});

test('a mode 3 receiver reads a mode 0 clock correctly (both sample on rising edges)', () => {
  assert.equal(bitsToByte(receive(0xa5, 0, 3, 0)), 0xa5);
});
