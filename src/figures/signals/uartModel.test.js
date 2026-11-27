import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bitTime, frameLevels, edgeTimes, receive, SIMPLE_ERROR_LIMIT, sampleTimes, hex, printable } from './uartModel.js';

test('9600 baud: 104.2 µs per bit and 1.04 ms per 8N1 frame', () => {
  assert.equal(Number((bitTime() * 1e6).toFixed(1)), 104.2);
  assert.equal(Number((10 * bitTime() * 1e3).toFixed(2)), 1.04);
});

test("0x4B ('K') goes out LSB first as 1,1,0,1,0,0,1,0 with the chapter's edge times", () => {
  assert.deepEqual(frameLevels(0x4b), [0, 1, 1, 0, 1, 0, 0, 1, 0, 1]);
  assert.deepEqual(edgeTimes(0x4b).map((t) => Number((t * 1e6).toFixed(1))), [0, 104.2, 312.5, 416.7, 520.8, 729.2, 833.3, 937.5]);
  assert.equal(hex(0x4b), '0x4B');
  assert.equal(printable(0x4b), "'K'");
});

test('a matched receiver samples mid-bit and decodes the byte', () => {
  assert.equal(Number((sampleTimes()[9] / bitTime()).toFixed(2)), 9.5);
  for (const b of [0x00, 0x4b, 0x55, 0xff]) assert.deepEqual(receive(b), { bits: frameLevels(b), byte: b, framingError: false, startOk: true });
});

test('clock error beyond about 5.3 % breaks the frame', () => {
  assert.equal(Number((SIMPLE_ERROR_LIMIT * 100).toFixed(1)), 5.3);
  assert.equal(receive(0x4b, 0.05).byte, 0x4b);
  assert.equal(receive(0x4b, -0.05).byte, 0x4b);
  // receiver 6 % slow: the stop-bit sample lands in the idle time after the frame, still high, but
  // the D7 sample has slid into the stop bit: data corrupt
  assert.notEqual(receive(0x4b, -0.06).byte, 0x4b);
  // receiver 6 % fast: the stop-bit sample lands in D7 = 0 -> framing error
  assert.equal(receive(0x4b, 0.06).framingError, true);
});
