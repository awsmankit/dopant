import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARDS, LINEUP, formatBytes, logPos, ratio, unoStartMs, INPUTS, UNO_INPUT, dividerOut, classify,
  E12_RANGE, formatOhms, PIN_LIMITS, ledCurrent, loadCurrent, pinVerdict, NEEDS, PICK_BOARDS, FIT, fitFor,
} from './boardModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('board data matches the datasheets', () => {
  assert.equal(BOARDS.uno.clockMHz, 16);
  assert.equal(formatBytes(BOARDS.uno.ram), '2 KB');
  assert.equal(formatBytes(BOARDS.uno.flash), '32 KB');
  assert.equal(formatBytes(BOARDS.esp32.ram), '520 KB');
  assert.equal(formatBytes(BOARDS.esp32.flash), '4 MB');
  assert.equal(formatBytes(BOARDS.pico.ram), '264 KB');
  assert.equal(formatBytes(BOARDS.pico2.ram), '520 KB');
  assert.equal(formatBytes(BOARDS.pi5.ram), '1 GB');
  assert.equal(BOARDS.pi5.clockMHz, 2400);
  assert.equal(BOARDS.uno.logicV, 5);
  for (const id of ['esp32', 'pico', 'pico2', 'pi4', 'pi5']) assert.equal(BOARDS[id].logicV, 3.3);
  for (const l of LINEUP) for (const v of l.variants) assert.ok(BOARDS[v], v);
});

test('ratios used in the chapter', () => {
  // the smallest Pi 5 has 1 GB = 1,073,741,824 bytes; the Uno has 2048 bytes of RAM
  assert.equal(ratio(BOARDS.pi5.ram, BOARDS.uno.ram), 524288);
  // 2400 MHz against 16 MHz
  assert.equal(ratio(BOARDS.pi5.clockMHz, BOARDS.uno.clockMHz), 150);
  near(logPos(10, 1, 1000), 1 / 3, 1e-12);
  near(logPos(1000, 1, 1000), 1, 1e-12);
});

test('the Uno starts its sketch about 66 ms after power-up', () => {
  // 65 ms + (16,384 + 14) cycles / 16 MHz = 65 + 1.024875 ms
  near(unoStartMs(), 66.024875, 1e-9);
});

test('logic levels from the datasheets', () => {
  near(INPUTS.esp32.vih, 2.475, 1e-12);
  near(INPUTS.esp32.vmax, 3.6, 1e-12);
  near(INPUTS.pico.vmax, 3.6, 1e-12);
  assert.equal(INPUTS.pico2.vmax, 5.5);
  assert.equal(INPUTS.pi5.vmax, 3.3);
  near(UNO_INPUT.vih, 3.0, 1e-12);
  near(UNO_INPUT.vil, 1.5, 1e-12);
  // 5 V straight into each 3.3 V input
  assert.equal(classify(5, INPUTS.esp32), 'over');
  assert.equal(classify(5, INPUTS.pico), 'over');
  assert.equal(classify(5, INPUTS.pi5), 'over');
  assert.equal(classify(5, INPUTS.pico2), 'high');
  // 3.3 V into the Uno: above 3.0 V, so HIGH, with 0.3 V to spare
  assert.equal(classify(3.3, UNO_INPUT), 'high');
  assert.equal(classify(2.0, UNO_INPUT), 'unsure');
  assert.equal(classify(0.2, INPUTS.pi5), 'low');
});

test('the divider: Vout = Vin × R2 / (R1 + R2)', () => {
  near(dividerOut(5, 1000, 2000), 3.3333, 1e-4); // SparkFun's 1 kΩ and 2 kΩ
  near(dividerOut(5, 1000, 2200), 3.4375, 1e-12); // nearest E12 pair
  near(dividerOut(5, 4700, 10000), 3.4014, 1e-4);
  near(dividerOut(5, 10000, 10000), 2.5, 1e-12);
  assert.equal(classify(dividerOut(5, 1000, 2200), INPUTS.esp32), 'high');
  assert.equal(classify(dividerOut(5, 1000, 2200), INPUTS.pi5), 'over'); // 3.44 V > 3.3 V
  assert.equal(classify(dividerOut(5, 2200, 3300), INPUTS.pi5), 'high'); // 3.0 V
  assert.equal(classify(dividerOut(5, 10000, 10000), INPUTS.esp32), 'high'); // 2.5 V, just above 2.475 V
  assert.equal(classify(dividerOut(5, 10000, 6800), INPUTS.esp32), 'unsure'); // 2.02 V
  // the same divider on a 3.3 V signal going the other way drops it below the Uno's 3.0 V
  near(dividerOut(3.3, 1000, 2200), 2.26875, 1e-12);
  assert.equal(classify(dividerOut(3.3, 1000, 2200), UNO_INPUT), 'unsure');
  assert.equal(E12_RANGE[0], 1000);
  assert.equal(E12_RANGE[E12_RANGE.length - 1], 82000);
  assert.equal(E12_RANGE.length, 24);
  assert.equal(formatOhms(2200), '2.2 kΩ');
  assert.equal(formatOhms(10000), '10 kΩ');
});

test('pin currents', () => {
  near(ledCurrent(5), 9.0909, 1e-3); // (5 − 2) / 330
  near(ledCurrent(3.3), 3.9394, 1e-3); // (3.3 − 2) / 330
  near(loadCurrent('led', 'uno'), 9.0909, 1e-3);
  near(loadCurrent('led', 'pico'), 3.9394, 1e-3);
  assert.equal(pinVerdict(loadCurrent('led', 'uno'), 'uno'), 'ok');
  for (const b of Object.keys(PIN_LIMITS)) {
    assert.equal(pinVerdict(loadCurrent('led', b), b), 'ok', b);
    assert.equal(pinVerdict(loadCurrent('motorStart', b), b), 'bad', b);
    assert.equal(pinVerdict(loadCurrent('motorRun', b), b), 'bad', b);
    assert.equal(pinVerdict(loadCurrent('driver', b), b), 'ok', b);
  }
  // the starting motor needs 55 times the Uno's 20 mA
  assert.equal(loadCurrent('motorStart', 'uno') / PIN_LIMITS.uno.pin, 55);
});

test('the board picker', () => {
  for (const b of PICK_BOARDS) for (const n of NEEDS) assert.ok(FIT[b][n.id], `${b} ${n.id}`);
  assert.equal(fitFor('uno', []).verdict, 'yes');
  assert.equal(fitFor('uno', ['radio']).verdict, 'no');
  assert.equal(fitFor('esp32', ['radio', 'battery']).verdict, 'yes');
  assert.equal(fitFor('pico', ['radio']).verdict, 'maybe');
  assert.equal(fitFor('pi5', ['linux']).verdict, 'yes');
  assert.equal(fitFor('pi5', ['linux', 'battery']).verdict, 'no');
  assert.equal(fitFor('esp32', ['radio', 'five']).verdict, 'maybe');
  // only the Pi passes "camera, screen or Linux"
  assert.deepEqual(PICK_BOARDS.filter((b) => fitFor(b, ['linux']).verdict === 'yes'), ['pi5']);
  // Wi-Fi + months on a battery: the ESP32 is the clean fit
  assert.deepEqual(PICK_BOARDS.filter((b) => fitFor(b, ['radio', 'battery']).verdict === 'yes'), ['esp32']);
});
