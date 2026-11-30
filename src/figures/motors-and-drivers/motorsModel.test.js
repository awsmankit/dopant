import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PIN, TT_MOTOR, motorCurrent, overPin, drainAfterTurnOff, hBridge, H_PRESETS, dutyFromValue, averageVolts,
  idealRpm, DRIVERS, driverAt, l298MinSupply, SERVO, servoAngle, servoPulse, stepperAngle, stepsPerRev,
  MICROSTEP_PINS, stepperCoils, a4988Vref, SIX_STEP, bldcField, bldcFloating,
} from './motorsModel.js';

const r = (v, d) => Number(v.toFixed(d));

test('a pin cannot drive the TT motor: 160 mA running, 1.5 A stalled at 6 V', () => {
  assert.equal(motorCurrent(6, 0), 0.16);
  assert.equal(motorCurrent(6, 1), 1.5);
  assert.equal(r(motorCurrent(6, 0.5), 3), 0.83);
  assert.equal(motorCurrent(3, 1), 1.1);
  // 160 mA is 8 times the recommended 20 mA and 4 times the 40 mA absolute maximum
  assert.equal(r(overPin(0.16).recommended, 6), 8);
  assert.equal(r(overPin(0.16).absMax, 6), 4);
  // stalled: 75 times the recommended current
  assert.equal(r(overPin(1.5).recommended, 6), 75);
  assert.equal(PIN.absMax, 0.04);
  assert.equal(TT_MOTOR[6].rpm, 250);
});

test('a flyback diode clamps the switch one diode drop above the supply; none means no limit', () => {
  assert.equal(drainAfterTurnOff(6, true, 1), 7);
  assert.equal(drainAfterTurnOff(6, false, 1), null);
});

test('H-bridge: the four useful states and the two shorts (AN905 Table 1)', () => {
  assert.equal(hBridge(H_PRESETS.forward).mode, 'forward');
  assert.equal(hBridge(H_PRESETS.reverse).mode, 'reverse');
  assert.equal(hBridge(H_PRESETS.brake).mode, 'brake');
  assert.equal(hBridge(H_PRESETS.coast).mode, 'coast');
  assert.equal(hBridge({ q1: true, q2: false, q3: true, q4: false }).mode, 'brake');
  assert.equal(hBridge({ q1: true, q2: false, q3: false, q4: false }).mode, 'coast');
  assert.deepEqual(hBridge({ q1: true, q2: true, q3: false, q4: false }).shorts, ['left']);
  assert.deepEqual(hBridge({ q1: false, q2: false, q3: true, q4: true }).shorts, ['right']);
  // a short wins even if a forward path also exists
  assert.equal(hBridge({ q1: true, q2: true, q3: false, q4: true }).mode, 'short');
  assert.deepEqual(hBridge({ q1: true, q2: true, q3: true, q4: true }).shorts, ['left', 'right']);
});

test('PWM: analogWrite 128 is 50.2 % duty, 3.01 V average from 6 V, 125.5 rpm ideal', () => {
  const d = dutyFromValue(128);
  assert.equal(r(d * 100, 1), 50.2);
  assert.equal(r(averageVolts(d, 6), 2), 3.01);
  assert.equal(r(idealRpm(d, 250), 1), 125.5);
  assert.equal(averageVolts(dutyFromValue(255), 6), 6);
  assert.equal(idealRpm(0, 250), 0);
});

test('driver chips at 1 A from 6 V: what reaches the motor and what heats the chip', () => {
  const tb = driverAt('tb6612', 6);
  assert.deepEqual(tb.motorVolts.map((v) => r(v, 2)), [5.3, 5.5]);
  assert.deepEqual(tb.heatWatts, [0.5, 0.7]);
  assert.equal(tb.problem, null);
  const drv = driverAt('drv8833', 6);
  assert.deepEqual(drv.motorVolts.map((v) => r(v, 2)), [5.4, 5.64]);
  const l = driverAt('l298', 9);
  assert.deepEqual(l.motorVolts.map((v) => r(v, 2)), [5.8, 7.2]);
  assert.deepEqual(l.heatWatts, [1.8, 3.2]);
  // limits
  assert.equal(l298MinSupply(5), 7.5);
  assert.match(driverAt('l298', 6).problem, /7.5 V minimum/);
  assert.match(driverAt('drv8833', 12).problem, /10.8 V maximum/);
  assert.equal(driverAt('drv8833', 10.8).problem, null);
  assert.equal(DRIVERS.tb6612.vMax, 13.5);
});

test('servo: a straight line from 544 µs (0°) to 2400 µs (180°), 50 Hz frame', () => {
  assert.equal(servoAngle(544), 0);
  assert.equal(servoAngle(2400), 180);
  assert.equal(servoAngle(1472), 90);
  assert.equal(r(servoAngle(1500), 1), 92.7);
  assert.equal(r(servoAngle(1000), 1), 44.2);
  assert.equal(servoAngle(100), 0); // clamped
  assert.equal(servoPulse(90), 1472);
  assert.equal(servoPulse(0), 544);
  assert.equal(1e6 / SERVO.frameUs, 50);
});

test('stepper: 1.8° steps, 200 per turn, microsteps divide the step', () => {
  assert.equal(stepsPerRev(1.8, 1), 200);
  assert.equal(stepsPerRev(1.8, 16), 3200);
  assert.equal(stepsPerRev(1.8, 4), 800);
  assert.equal(r(stepperAngle(200, 1.8, 1), 9), 360);
  assert.equal(r(stepperAngle(3200, 1.8, 16), 9), 360);
  assert.equal(r(stepperAngle(1, 1.8, 16), 6), 0.1125);
  assert.equal(r(stepperAngle(50, 1.8, 1), 9), 90);
  assert.deepEqual(MICROSTEP_PINS[16], ['H', 'H', 'H']);
  assert.deepEqual(MICROSTEP_PINS[1], ['L', 'L', 'L']);
});

test('stepper coil currents match the A4988 Table 2', () => {
  assert.deepEqual(stepperCoils(0, 1), { electrical: 45, coil1: 70.71, coil2: 70.71 });
  assert.deepEqual(stepperCoils(1, 1), { electrical: 135, coil1: -70.71, coil2: 70.71 });
  assert.deepEqual(stepperCoils(1, 2), { electrical: 90, coil1: 0, coil2: 100 });
  assert.deepEqual(stepperCoils(1, 16), { electrical: 50.625, coil1: 63.44, coil2: 77.3 });
  assert.deepEqual(stepperCoils(-1, 16), { electrical: 39.375, coil1: 77.3, coil2: 63.44 });
  assert.deepEqual(stepperCoils(4, 1), { electrical: 45, coil1: 70.71, coil2: 70.71 });
});

test('A4988 current limit: VREF = 8 × R_sense × I_max', () => {
  assert.equal(r(a4988Vref(1, 0.068), 3), 0.544); // Pololu: about 540 mV for 1 A
  assert.equal(r(a4988Vref(0.35, 0.068), 3), 0.19);
});

test('BLDC six-step: two phases driven, one floating, field turns 60° a step', () => {
  assert.equal(SIX_STEP.length, 6);
  const fields = [0, 1, 2, 3, 4, 5].map(bldcField);
  assert.deepEqual(fields, [60, 0, 300, 240, 180, 120]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(bldcFloating), ['C', 'A', 'B', 'C', 'A', 'B']);
  assert.equal(bldcField(6), 60);
});
