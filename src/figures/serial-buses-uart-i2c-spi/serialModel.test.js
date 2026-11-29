import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addressBits,
  addressByte,
  avrBaud,
  BUSES,
  controllerPins,
  frameLevels,
  isReserved,
  receiveStream,
  streamLevels,
  USABLE_ADDRESSES,
  whoAnswers,
} from './serialModel.js';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('board map: pins the controller spends on each bus', () => {
  assert.equal(controllerPins('uart', 1), 2);
  assert.equal(controllerPins('i2c', 1), 2);
  assert.equal(controllerPins('i2c', 4), 2); // more devices, no more wires
  assert.equal(controllerPins('spi', 1), 4);
  assert.equal(controllerPins('spi', 3), 6); // one more chip select per device
  assert.equal(BUSES.uart.pointToPoint, true);
});

test('UART frame of 0x4B (K): start, LSB first, stop', () => {
  assert.deepEqual(frameLevels(0x4b), [0, 1, 1, 0, 1, 0, 0, 1, 0, 1]);
  assert.equal(streamLevels('HH').length, 21); // two 10-bit frames and one idle bit
  close(1e6 / 9600, 104.2, 0.05); // bit time in µs
});

test('a matched receiver reads what was sent', () => {
  const frames = receiveStream(streamLevels('Hi'), 9600);
  assert.deepEqual(frames.map((f) => f.byte), [0x48, 0x69]);
  assert.ok(frames.every((f) => !f.framingError && !f.falseStart));
});

test('a receiver at twice the rate turns one H into two wrong bytes', () => {
  // 'H' = 0x48: wire slots 0..9 are 0 | 0 0 0 1 0 0 1 0 | 1.
  // Frame 1 samples at 0.25, 0.75 ... 4.75 bit times -> slots 0,0,1,1,2,2,3,3,4,4:
  // start 0, data 0,0,0,0,0,0,0,1 (LSB first) = 0x80, stop (slot 4) = 1.
  // It then waits for the next falling edge, at slot 5, and samples 5.25 ... 9.75:
  // start 0, data 0,0,0,1,1,0,0,1 = 0x98, stop (slot 9) = 1.
  const frames = receiveStream(streamLevels('H'), 19200);
  assert.deepEqual(frames.map((f) => f.byte), [0x80, 0x98]);
  assert.deepEqual(frames.map((f) => f.start), [0, 5]);
  assert.ok(frames.every((f) => !f.framingError));
});

test('a receiver at half the rate reads 0xFC for H', () => {
  // Samples at 1, 3, 5 ... 19 bit times: start (slot 1) 0, data slots 3,5,7,9 = 0,0,1,1 then idle 1s.
  const frames = receiveStream(streamLevels('H'), 4800);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].byte, 0xfc);
  assert.equal(frames[0].framingError, false);
});

test('ATmega328P at 16 MHz: the chapter table', () => {
  const a = avrBaud(9600);
  assert.equal(a.ubrr, 103);
  close(a.actual, 9615.4, 0.05);
  close(a.error, 0.16, 0.005);
  const b = avrBaud(115200);
  assert.equal(b.ubrr, 8);
  close(b.actual, 111111.1, 0.1);
  close(b.error, -3.55, 0.005);
  const c = avrBaud(115200, 16e6, true);
  assert.equal(c.ubrr, 16);
  close(c.actual, 117647.1, 0.1);
  close(c.error, 2.12, 0.005);
  const d = avrBaud(250000);
  assert.equal(d.ubrr, 3);
  close(d.error, 0, 1e-9);
});

test('I²C address byte and reserved addresses', () => {
  assert.equal(addressByte(0x48, 0), 0x90);
  assert.equal(addressByte(0x48, 1), 0x91);
  assert.deepEqual(addressBits(0x48, 0), [1, 0, 0, 1, 0, 0, 0, 0]);
  assert.equal(USABLE_ADDRESSES, 112);
  for (const a of [0x00, 0x07, 0x78, 0x7f]) assert.ok(isReserved(a), `0x${a.toString(16)} is reserved`);
  for (const a of [0x08, 0x48, 0x77]) assert.ok(!isReserved(a));
});

test('only the addressed target pulls SDA low on the 9th clock', () => {
  assert.deepEqual(whoAnswers(0x48), { answering: ['tmp-a'], sda: 0, ack: true });
  assert.deepEqual(whoAnswers(0x49).answering, ['tmp-b']);
  assert.deepEqual(whoAnswers(0x4a), { answering: [], sda: 1, ack: false });
});

test('time axis and the match check', async () => {
  const { bitsToMs, receivedOk } = await import('./serialModel.js');
  close(bitsToMs(10), 1.0417, 0.0001); // one frame = 1.04 ms
  assert.equal(receivedOk('Hi', receiveStream(streamLevels('Hi'), 9600)), true);
  assert.equal(receivedOk('Hi', receiveStream(streamLevels('Hi'), 9600 * 1.03)), true); // 3 % off still reads
  assert.equal(receivedOk('Hi', receiveStream(streamLevels('Hi'), 19200)), false);
});
