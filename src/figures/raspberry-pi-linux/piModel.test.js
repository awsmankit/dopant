import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PI_SPECS, usbLimitA, clockVsUno, partsFor, SETUP_STEPS, unplugVerdict,
  HEADER, pinAt, pinForGpio, pinsInGroup, pinPos, gpiozeroNames, describePin,
  ledCurrent, ledWiring, codeLines, LED_PIN, BUTTON_PIN, LED_GND_PIN, BUTTON_GND_PIN, PIN_MAX_A,
  piLateness, mcuLateness, edgeTimes, worstLate, JOBS, placementOk, score, fmtMa,
} from './piModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('board numbers from the product briefs and power-supply docs', () => {
  assert.equal(PI_SPECS.pi5.clockGHz, 2.4);
  assert.equal(PI_SPECS.pi4.clockGHz, 1.8);
  assert.deepEqual(PI_SPECS.pi5.ramGB, [1, 2, 4, 8, 16]);
  assert.deepEqual(PI_SPECS.pi4.ramGB, [1, 2, 3, 4, 8]);
  assert.equal(clockVsUno('pi5'), 150); // 2.4 GHz / 16 MHz
  assert.equal(clockVsUno('pi4'), 113); // 1.8 GHz / 16 MHz = 112.5
  assert.equal(usbLimitA('pi5', 5), 1.6);
  assert.equal(usbLimitA('pi5', 3), 0.6);
  assert.equal(usbLimitA('pi4', 3), 1.2);
  assert.ok(partsFor('pi5').some((p) => p.id === 'rp1'));
  assert.ok(!partsFor('pi4').some((p) => p.id === 'rp1' || p.id === 'button'));
  for (const m of ['pi4', 'pi5']) for (const p of partsFor(m)) assert.ok(p.text(m).length > 20, p.id);
});

test('setup: unplugging is safe only before boot and after poweroff', () => {
  const safe = SETUP_STEPS.map((_, i) => unplugVerdict(i).safe);
  assert.deepEqual(safe, [true, true, true, false, false, false, false, true]);
  assert.equal(SETUP_STEPS.at(-1).lines[0][1], 'sudo poweroff');
});

// The official table, "Pin names, types, and typical functions" (Raspberry Pi documentation).
const OFFICIAL = {
  1: '3V3', 2: '5V', 3: 2, 4: '5V', 5: 3, 6: 'GND', 7: 4, 8: 14, 9: 'GND', 10: 15,
  11: 17, 12: 18, 13: 27, 14: 'GND', 15: 22, 16: 23, 17: '3V3', 18: 24, 19: 10, 20: 'GND',
  21: 9, 22: 25, 23: 11, 24: 8, 25: 'GND', 26: 7, 27: 0, 28: 1, 29: 5, 30: 'GND',
  31: 6, 32: 12, 33: 13, 34: 'GND', 35: 19, 36: 16, 37: 26, 38: 20, 39: 'GND', 40: 21,
};

test('header matches the official pinout pin by pin', () => {
  assert.equal(HEADER.length, 40);
  for (const [pin, want] of Object.entries(OFFICIAL)) {
    const p = pinAt(Number(pin));
    if (want === '3V3') assert.equal(p.kind, '3v3', `pin ${pin}`);
    else if (want === '5V') assert.equal(p.kind, '5v', `pin ${pin}`);
    else if (want === 'GND') assert.equal(p.kind, 'gnd', `pin ${pin}`);
    else assert.equal(p.gpio, want, `pin ${pin}`);
  }
});

test('header counts from the pin-type table: 4 power, 8 ground, GPIO 2-27, ID on 0 and 1', () => {
  assert.equal(pinsInGroup('power').length, 4);
  assert.equal(pinsInGroup('ground').length, 8);
  const gpios = HEADER.filter((p) => p.kind === 'gpio').map((p) => p.gpio).sort((a, b) => a - b);
  assert.deepEqual(gpios, Array.from({ length: 26 }, (_, i) => i + 2));
  assert.deepEqual(HEADER.filter((p) => p.kind === 'id').map((p) => p.pin), [27, 28]);
});

test('the alternative functions on the official diagram', () => {
  assert.deepEqual(pinsInGroup('i2c'), [3, 5]);
  assert.deepEqual(pinsInGroup('uart'), [8, 10]);
  assert.deepEqual(pinsInGroup('spi'), [19, 21, 23, 24, 26]);
  assert.deepEqual(pinsInGroup('pwm'), [32, 33]);
  assert.equal(pinAt(8).name, 'GPIO 14 (TXD)');
  assert.equal(pinAt(12).name, 'GPIO 18 (PCM_CLK)');
  assert.equal(pinAt(27).name, 'GPIO 0 (ID_SD)');
});

test('physical against GPIO numbers, and the names gpiozero accepts', () => {
  assert.equal(pinForGpio(17), 11); // the docs' own example
  assert.equal(pinForGpio(27), 13);
  assert.equal(pinForGpio(99), null);
  assert.deepEqual(gpiozeroNames(11), ['17', '"GPIO17"', '"BOARD11"']);
  assert.deepEqual(gpiozeroNames(6), []);
  assert.deepEqual(pinPos(1), { row: 0, col: 0 });
  assert.deepEqual(pinPos(2), { row: 0, col: 1 });
  assert.deepEqual(pinPos(40), { row: 19, col: 1 });
  assert.match(describePin(2), /Never connect it to a GPIO pin/);
  assert.match(describePin(11), /not 5 V tolerant/);
});

test('LED current at 3.3 V: 330 Ω gives 3.9 mA, inside the 16 mA pin limit', () => {
  near(ledCurrent(330), 0.00394, 0.00001); // (3.3 - 2.0) / 330
  near(ledCurrent(150), 0.00867, 0.00001); // check question
  near(ledCurrent(330, 5), 0.00909, 0.00001); // from the 5 V pin
  assert.ok(ledCurrent(330) < PIN_MAX_A);
  assert.equal(fmtMa(ledCurrent(330)), '3.9 mA');
  assert.equal(ledCurrent(330, 1.5), 0);
});

test('LED wiring: the drawing\'s pins and what each choice does', () => {
  assert.equal(pinAt(LED_PIN).gpio, 17);
  assert.equal(pinAt(BUTTON_PIN).gpio, 27);
  assert.equal(pinAt(LED_GND_PIN).kind, 'gnd');
  assert.equal(pinAt(BUTTON_GND_PIN).kind, 'gnd');
  const on = ledWiring(11, true);
  assert.equal(on.lit, true);
  assert.equal(on.code, 17);
  assert.equal(on.tone, 'ok');
  assert.equal(ledWiring(11, false).lit, false);
  assert.equal(ledWiring(16, true).code, 23);
  assert.equal(ledWiring(2, false).lit, true); // 5 V pin: always on
  assert.equal(ledWiring(2, false).code, null);
  assert.equal(ledWiring(6, true).lit, false); // ground
  assert.equal(ledWiring(13, true).tone, 'bad'); // the button's own pin
  assert.match(ledWiring(3, true).text, /I²C/);
  assert.equal(codeLines(17)[3], 'led = LED(17)');
});

test('jitter model: the microcontroller is exact, the Pi is late and gets later when busy', () => {
  assert.equal(worstLate(mcuLateness(40)), 0);
  const calm = piLateness(40, 0);
  const busy = piLateness(40, 1);
  assert.deepEqual(piLateness(40, 0.5), piLateness(40, 0.5)); // repeatable
  calm.forEach((l, k) => {
    assert.ok(l > 0 && l < 1);
    assert.ok(busy[k] >= l); // same random draws, so never earlier when busier
  });
  assert.ok(worstLate(busy) > worstLate(calm));
  const t = edgeTimes(busy);
  for (let k = 1; k < t.length; k++) assert.ok(t[k] > t[k - 1]); // edges stay in order
});

test('jobs: big jobs to the Pi, timing jobs to the microcontroller', () => {
  assert.equal(JOBS.filter((j) => j.best === 'pi').length, 4);
  assert.equal(JOBS.filter((j) => j.best === 'mcu').length, 4);
  assert.ok(placementOk('servo', 'mcu'));
  assert.ok(!placementOk('servo', 'pi'));
  assert.ok(placementOk('led', 'pi') && placementOk('led', 'mcu'));
  assert.deepEqual(score({ camera: 'pi', servo: 'pi', led: 'mcu', web: null }), { placed: 3, right: 2 });
});
