import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pullUpCurrent, pullUpPower, ledCurrent, NETS, NET_ORDER, pinEntryCount, netAt, netVoltage, netOfPin, WIRES, PIN_POS } from './ledButtonModel.js';

test('currents match the chapter worked example', () => {
  assert.equal(pullUpCurrent(true), 0.0005); // 0.5 mA
  assert.equal(pullUpCurrent(false), 0);
  assert.equal(Number((pullUpPower(true) * 1000).toFixed(1)), 2.5); // 2.5 mW
  assert.equal(Number((ledCurrent() * 1000).toFixed(1)), 9.1); // 9.1 mA
});

test('netlist matches the chapter: 5 nets, 12 pin entries, U1 four times', () => {
  assert.equal(NET_ORDER.length, 5);
  assert.deepEqual(NET_ORDER.map((n) => NETS[n].pins.length), [2, 3, 3, 2, 2]);
  assert.equal(pinEntryCount(), 12);
  const all = NET_ORDER.flatMap((n) => NETS[n].pins);
  assert.equal(all.filter((p) => p.startsWith('U1.')).length, 4);
  for (const part of ['R1', 'R2', 'SW1', 'D1']) assert.equal(all.filter((p) => p.startsWith(`${part}.`)).length, 2);
  assert.equal(netOfPin('D1.K'), 'GND');
});

test('every pin sits on a wire of its own net', () => {
  for (const [pin, [x, y]] of Object.entries(PIN_POS)) {
    assert.equal(netAt(x, y, WIRES, 1), netOfPin(pin), pin);
  }
});

test('probe finds the net under it, and only near a wire', () => {
  assert.equal(netAt(200, 224), 'BTN');
  assert.equal(netAt(455, 220), 'LED_DRV');
  assert.equal(netAt(300, 385), 'GND');
  assert.equal(netAt(480, 320), null);
  assert.equal(netVoltage('BTN', { pressed: true }), 0);
  assert.equal(netVoltage('BTN', { pressed: false }), 5);
});
