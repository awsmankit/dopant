import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PINS, pinByNumber, pinByArduino, pinByPort, dipPosition, groupPins, REGISTERS, dataAddress, maskOf, hex2, bin8 } from './atmega328pPins.js';

test('pins named in the chapters', () => {
  assert.equal(PINS.length, 28);
  assert.equal(pinByNumber(1).name, 'PC6');
  assert.ok(pinByNumber(1).alt.includes('RESET'));
  assert.deepEqual([7, 8, 20, 21, 22].map((n) => pinByNumber(n).name), ['VCC', 'GND', 'AVCC', 'AREF', 'GND']);
  assert.ok(pinByNumber(9).alt.includes('XTAL1'));
  assert.ok(pinByNumber(10).alt.includes('XTAL2'));
  assert.equal(pinByArduino('D13').n, 19);
  assert.equal(pinByPort('B', 5).n, 19);
});

test('Arduino mapping from the chapter table', () => {
  for (let i = 0; i <= 7; i++) assert.equal(pinByArduino(`D${i}`).name, `PD${i}`);
  for (let i = 8; i <= 13; i++) assert.equal(pinByArduino(`D${i}`).name, `PB${i - 8}`);
  for (let i = 0; i <= 5; i++) assert.equal(pinByArduino(`A${i}`).name, `PC${i}`);
  assert.deepEqual(groupPins('pwm').map((n) => pinByNumber(n).arduino), ['D3', 'D5', 'D6', 'D9', 'D10', 'D11']);
  assert.deepEqual(groupPins('spi').map((n) => pinByNumber(n).arduino), ['D10', 'D11', 'D12', 'D13']);
  assert.deepEqual(groupPins('i2c').map((n) => pinByNumber(n).arduino), ['A4', 'A5']);
  assert.deepEqual(groupPins('uart').map((n) => pinByNumber(n).arduino), ['D0', 'D1']);
});

test('DIP numbering runs down the left and up the right', () => {
  assert.deepEqual(dipPosition(1), { side: 'L', row: 0 });
  assert.deepEqual(dipPosition(14), { side: 'L', row: 13 });
  assert.deepEqual(dipPosition(15), { side: 'R', row: 13 });
  assert.deepEqual(dipPosition(28), { side: 'R', row: 0 });
});

test('register arithmetic from the worked example', () => {
  assert.equal(hex2(REGISTERS.DDRB.io), '0x04');
  assert.equal(hex2(dataAddress(REGISTERS.DDRB.io)), '0x24');
  assert.equal(hex2(dataAddress(REGISTERS.PORTB.io)), '0x25');
  assert.equal(hex2(maskOf([5])), '0x20');
  assert.equal(bin8(maskOf([5])), '0010 0000');
  assert.equal(hex2(maskOf([5, 3])), '0x28');
});
