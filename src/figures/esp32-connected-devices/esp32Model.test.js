import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chipsWith,
  topicMatches,
  deliveries,
  explainMatch,
  encodeTemperature,
  decodeTemperature,
  rawFromBytes,
  dutyCycle,
  batteryHours,
  formatHours,
  formatCurrent,
  formatInterval,
  periodFromFraction,
  fractionFromPeriod,
  stepPeriod,
  publishedFiles,
  eavesdropperSees,
  WIFI_STEPS,
} from './esp32Model.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('only the original ESP32 has Bluetooth Classic; S2 has no Bluetooth; H2 has no Wi-Fi', () => {
  assert.deepEqual(chipsWith('btClassic'), ['esp32']);
  assert.ok(!chipsWith('ble').includes('s2'));
  assert.ok(!chipsWith('wifi24').includes('h2'));
  assert.deepEqual(chipsWith('wifi5'), ['c5']);
});

test('MQTT topic filters follow the examples in MQTT 3.1.1 section 4.7', () => {
  assert.ok(topicMatches('sport/tennis/player1/#', 'sport/tennis/player1'));
  assert.ok(topicMatches('sport/tennis/player1/#', 'sport/tennis/player1/score/wimbledon'));
  assert.ok(topicMatches('sport/#', 'sport'));
  assert.ok(topicMatches('#', 'anything/at/all'));
  assert.ok(topicMatches('sport/tennis/+', 'sport/tennis/player2'));
  assert.ok(!topicMatches('sport/tennis/+', 'sport/tennis/player1/ranking'));
  assert.ok(!topicMatches('sport/+', 'sport'));
  assert.ok(topicMatches('sport/+', 'sport/'));
  assert.ok(topicMatches('+/+', '/finance'));
  assert.ok(topicMatches('/+', '/finance'));
  assert.ok(!topicMatches('+', '/finance'));
  assert.ok(!topicMatches('#', '$SYS/broker/load'));
  assert.ok(!topicMatches('a/b', 'a/b/c'));
  assert.ok(!topicMatches('a/b/c', 'a/b'));
});

test('who receives each message in the drawing', () => {
  assert.deepEqual(deliveries('home/kitchen/temp'), ['phone', 'display', 'logger']);
  assert.deepEqual(deliveries('home/garage/temp'), ['phone', 'logger']);
  assert.deepEqual(deliveries('home/door'), ['phone']);
});

test('why each subscriber does or does not get a message', () => {
  assert.equal(explainMatch('home/kitchen/temp', 'home/kitchen/temp'), 'exact match');
  assert.equal(explainMatch('home/#', 'home/door'), '# covers everything below home');
  assert.equal(explainMatch('home/+/temp', 'home/garage/temp'), '+ stands for the one level "garage"');
  assert.equal(explainMatch('home/+/temp', 'home/door'), 'needs 3 levels; home/door has 2');
  assert.equal(explainMatch('home/kitchen/temp', 'home/garage/temp'), 'a different topic');
});

test('BLE temperature: units of 0.01 °C, low byte first', () => {
  assert.deepEqual(encodeTemperature(21.5), { raw: 2150, bytes: [0x66, 0x08] });
  assert.deepEqual(encodeTemperature(23.45), { raw: 2345, bytes: [0x29, 0x09] });
  assert.deepEqual(encodeTemperature(-5.25), { raw: -525, bytes: [0xf3, 0xfd] });
  near(decodeTemperature([0x66, 0x08]), 21.5);
  near(decodeTemperature([0xf3, 0xfd]), -5.25);
  assert.equal(rawFromBytes([0x66, 0x08]), 2150);
  assert.equal(rawFromBytes([0xf3, 0xfd]), -525);
  assert.throws(() => encodeTemperature(400));
});

test('average current over a wake-send-sleep cycle, checked by hand', () => {
  // (2 s × 100 mA + 598 s × 0.010 mA) / 600 s = 205.98 / 600 = 0.3433 mA
  near(dutyCycle({ awakeS: 2, periodS: 600 }).avgMa, 0.3433);
  // (2 × 100 + 58 × 0.01) / 60 = 3.343 mA
  near(dutyCycle({ awakeS: 2, periodS: 60 }).avgMa, 3.343);
  // (1 × 100 + 99 × 0.01) / 100 = 1.0099 mA
  near(dutyCycle({ awakeS: 1, periodS: 100 }).avgMa, 1.0099);
  // (2 × 100 + 3598 × 0.01) / 3600 = 0.06555 mA
  near(dutyCycle({ awakeS: 2, periodS: 3600 }).avgMa, 0.06555);
  assert.throws(() => dutyCycle({ awakeS: 5, periodS: 5 }));
});

test('battery life: 2000 mAh', () => {
  near(batteryHours(2000, 0.3433), 5825.808330905913, 1e-6); // about 243 days
  near(batteryHours(2000, 100), 20); // radio never sleeps
  near(batteryHours(2000, 0.01), 200000); // sleep current alone sets the ceiling
  assert.equal(formatHours(20), '20 h');
  assert.equal(formatHours(5825.8), '243 days');
  assert.equal(formatHours(598.27), '24.9 days');
  assert.equal(formatHours(30511), '3.5 years');
});

test('formatting and the log-scale interval drag', () => {
  assert.equal(formatCurrent(0.3433), '343 µA');
  assert.equal(formatCurrent(3.343), '3.34 mA');
  assert.equal(formatInterval(600), '10 min');
  assert.equal(formatInterval(30), '30 s');
  assert.equal(formatInterval(86400), '24 h');
  assert.equal(periodFromFraction(0), 10);
  assert.equal(periodFromFraction(1), 86400);
  assert.equal(periodFromFraction(fractionFromPeriod(600)), 600);
  assert.equal(stepPeriod(600, 1), 900);
  assert.equal(stepPeriod(10, -1), 10);
});

test('security drawing', () => {
  assert.deepEqual(publishedFiles(true), ['sensor.ino', '.gitignore']);
  assert.ok(publishedFiles(false).includes('secrets.h'));
  assert.ok(eavesdropperSees(false).readable);
  assert.ok(!eavesdropperSees(true).lines.join(' ').includes('tomato42'));
  assert.ok(eavesdropperSees(false).lines.join(' ').includes('tomato42'));
});

test('Wi-Fi steps alternate sensibly and each has code and a caption', () => {
  assert.equal(WIFI_STEPS.length, 5);
  for (const s of WIFI_STEPS) assert.ok(s.code && s.caption && s.from !== s.to);
});
