import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmp117Read, timeline, clockPulses, sdaEdgesWhileSclHigh, temperatureC, addressByte, levelAt, PERIOD_S } from './i2cModel.js';

test('address bytes and temperature match worked example 2', () => {
  assert.equal(addressByte(0x48, false), 0x90);
  assert.equal(addressByte(0x48, true), 0x91);
  assert.equal(temperatureC(0x0c, 0x80), 25);
  assert.equal(((0x0c << 8) | 0x80), 3200);
  assert.equal(temperatureC(0xff, 0x80), -1);
});

test('the read has 45 clock pulses (5 bytes × 9), plus SCL rising for the Sr and the STOP', () => {
  const tl = timeline(tmp117Read());
  const bytes = tl.parts.filter((p) => p.type === 'byte');
  assert.equal(bytes.length, 5);
  assert.equal(bytes.reduce((n, b) => n + b.bits.length, 0), 45);
  assert.equal(clockPulses(tl), 47); // plus SCL rising once for the Sr and once for the STOP
  assert.equal(Math.round(45 * PERIOD_S * 1e6), 450);
});

test('SDA only changes while SCL is high at START, Sr and STOP', () => {
  const tl = timeline(tmp117Read());
  const ex = sdaEdgesWhileSclHigh(tl);
  assert.deepEqual(ex.map(([, v]) => v), [0, 0, 1]); // START falls, Sr falls, STOP rises
  const s = tl.parts.find((p) => p.type === 'start');
  assert.equal(ex[0][0], s.mark);
});

test('bits are read MSB first while SCL is high, with ACK low and the final NACK high', () => {
  const tl = timeline(tmp117Read());
  for (const p of tl.parts.filter((x) => x.type === 'byte')) {
    const byte = p.bits.slice(0, 8).reduce((acc, b) => (acc << 1) | levelAt(tl.sda, b.sampleT), 0);
    assert.equal(byte, p.value);
    assert.equal(levelAt(tl.scl, p.bits[0].sampleT), 1);
    assert.equal(levelAt(tl.sda, p.bits[8].sampleT), p.ack ? 0 : 1);
  }
});

test('with no device present, the address is NACKed and the controller stops', () => {
  const tl = timeline(tmp117Read({ present: false }));
  assert.deepEqual(tl.parts.map((p) => p.type), ['start', 'byte', 'stop']);
  assert.equal(levelAt(tl.sda, tl.parts[1].bits[8].sampleT), 1);
});
