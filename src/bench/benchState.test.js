import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBench, benchReducer, solveBench, meterReading, formatDigits } from './benchState.js';

const run = (config, ...actions) => actions.reduce(benchReducer, benchReducer(null, { type: 'reset', config }));

test('closing the switch makes current flow and records the event', () => {
  const b = run({ supply: 'battery9', ohms: 1000, meter: { mode: 'mA' } }, { type: 'toggleSwitch' });
  assert.equal(b.events.switchClosed, true);
  const reading = meterReading(b, solveBench(b));
  assert.equal(reading.text, '9.000');
  assert.equal(reading.unit, 'mA');
});

test('a wire in place of the resistor blows the LED, and it stays blown', () => {
  const b = run(
    { supply: 'usb5', ohms: 220, led: 'forward', switchClosed: true },
    { type: 'setOhms', ohms: 0 },
    { type: 'setOhms', ohms: 220 },
  );
  assert.equal(b.ledBlown, true);
  assert.equal(b.events.ledBlown, true);
  assert.equal(solveBench(b).current, 0);
  const fixed = benchReducer(b, { type: 'replaceLed' });
  assert.ok(solveBench(fixed).current > 0.013);
});

test('probing: red then black, and the voltmeter reads the difference', () => {
  const b = run(
    { supply: 'usb5', ohms: 220, led: 'forward', switchClosed: true, meter: { mode: 'V' } },
    { type: 'placeProbe', point: 'B' },
    { type: 'placeProbe', point: 'G' },
  );
  assert.equal(b.meter.red, 'B');
  assert.equal(b.meter.black, 'G');
  assert.equal(b.events['measured:B-G'], true);
  const v = meterReading(b, solveBench(b)).value;
  assert.ok(v > 1.9 && v < 2.0, `LED voltage ${v}`);
});

test('swapping probes gives a negative reading', () => {
  const b = run(
    { supply: 'battery9', ohms: 1000, switchClosed: true, meter: { mode: 'V', red: 'G', black: 'A' } },
  );
  assert.equal(meterReading(b, solveBench(b)).text, '-9.000');
});

test('flipping the LED twice records reverse then restore', () => {
  const b = run({ supply: 'battery9', ohms: 680, led: 'forward', switchClosed: true }, { type: 'flipLed' }, { type: 'flipLed' });
  assert.equal(b.events.ledReversed, true);
  assert.equal(b.events.ledRestored, true);
  assert.equal(b.led, 'forward');
});

test('fixed supplies ignore voltage changes; the bench supply clamps to 0–12 V', () => {
  assert.equal(run({ supply: 'battery9', ohms: 1000 }, { type: 'setVolts', volts: 3 }).supplyVolts, 9);
  assert.equal(run({ supply: 'bench', ohms: 1000 }, { type: 'setVolts', volts: 30 }).supplyVolts, 12);
});

test('meter display formatting', () => {
  assert.equal(formatDigits(13.9123), '13.91');
  assert.equal(formatDigits(1.9399), '1.940');
  assert.equal(formatDigits(0), '0.000');
  assert.equal(formatDigits(-0.0001), '0.000');
});

test('createBench applies the step config', () => {
  const b = createBench({ supply: 'bench', volts: 3, ohms: 2200 });
  assert.equal(b.supplyVolts, 3);
  assert.equal(b.ohms, 2200);
  assert.equal(b.switchClosed, false);
});
