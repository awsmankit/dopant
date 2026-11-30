import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  UNO, cycleNs, bootloaderBytes, cyclesIn, millisWrapDays, elapsed32, BOARD_PARTS,
  ledCurrent, pinCurrentZone, LED_RESISTORS, buttonReading, pullupCurrentRange,
  blinkSteps, blinkLevel, stepAtTime, BLINK_CODE, noticePress, fmtMa,
} from './mcuModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('Uno numbers printed in the chapter', () => {
  assert.equal(UNO.clockHz, 16e6);
  assert.equal(UNO.flashBytes, 32768);
  assert.equal(UNO.sramBytes, 2048);
  assert.equal(cycleNs(), 62.5); // 1 / 16 MHz
  assert.equal(bootloaderBytes(), 512); // 32768 − 32256
  assert.equal(cyclesIn(500), 8_000_000); // delay(500) at 16 MHz
  near(millisWrapDays(), 49.7, 0.05); // 2^32 ms
  assert.equal(UNO.pinRecommendedA, 0.02);
  assert.equal(UNO.pinAbsMaxA, 0.04);
});

test('check question 6: unsigned subtraction survives the millis() wrap', () => {
  assert.equal(elapsed32(204, 4_294_967_000), 500);
  assert.equal(elapsed32(1500, 1000), 500);
});

test('LED current: 330 Ω gives 9.1 mA, 150 Ω is the 20 mA edge', () => {
  near(ledCurrent(330), 0.00909, 0.00001);
  near(ledCurrent(300), 0.010, 1e-9);
  assert.equal(fmtMa(ledCurrent(330)), '9.1 mA');
  assert.equal(pinCurrentZone(ledCurrent(150)), 'ok'); // exactly 20 mA
  assert.equal(pinCurrentZone(ledCurrent(100)), 'over'); // 30 mA
  assert.equal(pinCurrentZone(ledCurrent(68)), 'damage'); // 44 mA
  near(ledCurrent(330) * 3, 0.027, 0.0005); // 27 mW in the resistor
  for (let i = 1; i < LED_RESISTORS.length; i++) assert.ok(LED_RESISTORS[i] > LED_RESISTORS[i - 1]);
});

test('pull-up current when pressed: 0.10 to 0.25 mA', () => {
  const r = pullupCurrentRange();
  near(r.minA, 0.0001, 1e-12);
  near(r.maxA, 0.00025, 1e-12);
});

test('button wiring readings', () => {
  const r = (a, b, pullup, pressed) => buttonReading({ a, b, pullup, pressed }).read;
  assert.equal(r('D2', 'GND', true, false), 'HIGH');
  assert.equal(r('GND', 'D2', true, true), 'LOW');
  assert.equal(r('D2', 'GND', false, false), 'random');
  assert.equal(r('D2', 'GND', false, true), 'LOW');
  assert.equal(r('D2', '5V', true, true), 'HIGH');
  assert.equal(r('D2', '5V', true, false), 'HIGH');
  assert.equal(r('5V', 'GND', true, true), 'short');
  assert.equal(r(null, 'GND', false, true), 'random');
  assert.equal(r('D2', 'D2', true, true), 'HIGH');
});

test('blink: setup once, then HIGH 500 ms, LOW 500 ms, forever', () => {
  const s = blinkSteps(3);
  assert.equal(s.length, 1 + 3 * 4);
  assert.equal(s.filter((x) => x.line === 1).length, 1); // pinMode runs once
  assert.equal(BLINK_CODE[s[0].line].trim(), 'pinMode(13, OUTPUT);');
  assert.equal(BLINK_CODE[s[1].line].trim(), 'digitalWrite(13, HIGH);');
  assert.equal(BLINK_CODE[s[2].line].trim(), 'delay(500);');
  assert.equal(blinkLevel(0), 1);
  assert.equal(blinkLevel(499), 1);
  assert.equal(blinkLevel(500), 0);
  assert.equal(blinkLevel(1000), 1);
  assert.equal(s[stepAtTime(s, 250)].line, 6);
  assert.equal(s[stepAtTime(s, 750)].line, 8);
  assert.equal(s[stepAtTime(s, 1010)].line, 5);
  assert.equal(s[stepAtTime(s, 1010)].pass, 2);
  assert.equal(s[stepAtTime(s, 3000)].t1, 3000);
});

test('delay() sketch reads the button once a second; millis() sketch at once', () => {
  const miss = noticePress(1150, 300);
  assert.equal(miss.blocking.noticed, false);
  assert.equal(miss.millis.noticed, true);
  const late = noticePress(1150, 900);
  assert.equal(late.blocking.at, 2000);
  assert.equal(late.blocking.waitMs, 850);
});

test('board parts fit the 68.6 × 53.4 mm outline (connectors may overhang the left edge)', () => {
  for (const p of BOARD_PARTS) {
    assert.ok(p.areas.length > 0, p.id);
    for (const a of p.areas) assert.ok(a.x >= -6.5 && a.x + a.w <= 68.6 && a.y >= 0 && a.y + a.h <= 53.4, p.id);
    assert.ok(p.does.length > 20, p.id);
  }
});
