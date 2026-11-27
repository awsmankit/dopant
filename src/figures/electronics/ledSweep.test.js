import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEDS, ledCurrent, currentSpread, currentShift } from './ledSweep.js';

const mA = (i) => Number((i * 1e3).toFixed(1));

test('case A: red LED, 5 V, 330 Ω gives 9.1 mA typical and 6.1 mA at max V_F', () => {
  const s = currentSpread(5, 330, LEDS.red);
  assert.equal(mA(s.iTyp), 9.1);
  assert.equal(mA(s.iMax), 6.1);
  assert.equal(Number(s.ratio.toFixed(1)), 1.5);
  assert.equal(Number((s.iTyp ** 2 * 330 * 1e3).toFixed(0)), 27); // 27 mW in the resistor
});

test('case B: blue LED, 3.3 V, 10 Ω swings 0 to 20 mA over ±0.1 V and is dark at max V_F', () => {
  assert.equal(mA(ledCurrent(3.3, 3.2, 10)), 10);
  assert.equal(mA(ledCurrent(3.3, 3.1, 10)), 20);
  assert.equal(mA(ledCurrent(3.3, 3.3, 10)), 0);
  assert.equal(currentSpread(3.3, 10, LEDS.blue).iMax, 0);
});

test('the fix: blue LED, 5 V, 180 Ω gives 10 mA typical and 5.6 mA at 4 V', () => {
  const s = currentSpread(5, 180, LEDS.blue);
  assert.equal(mA(s.iTyp), 10);
  assert.equal(mA(s.iMax), 5.6);
});

test('case C: 0.15 V of V_F drift through 180 Ω moves the current by 0.83 mA', () => {
  assert.equal(Number((currentShift(0.15, 180) * 1e3).toFixed(2)), 0.83);
});
