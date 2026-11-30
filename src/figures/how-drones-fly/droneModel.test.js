import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTORS, MIX_TABLE, mix, unmix, forces, turnWords, accelAngle, complementaryStep, filterTau, biasOffset,
  simulateAttitude, trueTilt, simulateCascade,
} from './droneModel.js';

const r = (v, d = 6) => Number(v.toFixed(d));

test('Betaflight quad-X order, props in: diagonals spin the same way', () => {
  assert.deepEqual(MOTORS.map((m) => m.name), ['rear right', 'front right', 'rear left', 'front left']);
  // front left and rear right clockwise; front right and rear left anticlockwise
  assert.deepEqual(MOTORS.map((m) => m.spin), [-1, 1, 1, -1]);
  // each motor's diagonal partner (x and y both flipped) spins the same way
  for (const m of MOTORS) {
    const d = MOTORS.find((o) => o.x === -m.x && o.y === -m.y);
    assert.equal(d.spin, m.spin);
  }
});

test('the mixer table matches Betaflight mixerQuadX for roll and pitch', () => {
  // mixer_init.c: REAR_R {1,-1,1,-1}, FRONT_R {1,-1,-1,1}, REAR_L {1,1,1,1}, FRONT_L {1,1,-1,-1}
  const bf = [[1, -1, 1, -1], [1, -1, -1, 1], [1, 1, 1, 1], [1, 1, -1, -1]];
  MIX_TABLE.forEach((m, i) => {
    assert.equal(m.throttle, bf[i][0]);
    assert.equal(m.roll, bf[i][1]);
    assert.equal(m.pitch, bf[i][2]);
    // Betaflight negates its yaw sum in code (yaw_motors_reversed off) and also negates the yaw stick,
    // so a right yaw stick changes the motors by exactly this column.
    assert.equal(m.yaw, bf[i][3]);
  });
  // yaw right: anticlockwise motors (2 and 3) +1, clockwise motors (1 and 4) -1
  assert.deepEqual(MIX_TABLE.map((m) => m.yaw), [-1, 1, 1, -1]);
});

test('hand-worked mixes', () => {
  const cmd = (o) => mix(o).motors.map((m) => r(m.cmd, 6));
  // hover: all four equal
  assert.deepEqual(cmd({ throttle: 0.5 }), [0.5, 0.5, 0.5, 0.5]);
  // roll right 0.1: left motors (3, 4) 0.6, right motors (1, 2) 0.4
  assert.deepEqual(cmd({ throttle: 0.5, roll: 0.1 }), [0.4, 0.4, 0.6, 0.6]);
  // nose down 0.1: rear motors (1, 3) 0.6, front motors (2, 4) 0.4
  assert.deepEqual(cmd({ throttle: 0.5, pitch: 0.1 }), [0.6, 0.4, 0.6, 0.4]);
  // yaw right 0.1: anticlockwise pair (2, 3) 0.6, clockwise pair (1, 4) 0.4
  assert.deepEqual(cmd({ throttle: 0.5, yaw: 0.1 }), [0.4, 0.6, 0.6, 0.4]);
  // all at once: m1 = 0.5 - 0.1 + 0.05 - 0.02 = 0.43, m2 = 0.5 - 0.1 - 0.05 + 0.02 = 0.37,
  // m3 = 0.5 + 0.1 + 0.05 + 0.02 = 0.67, m4 = 0.5 + 0.1 - 0.05 - 0.02 = 0.53
  assert.deepEqual(cmd({ throttle: 0.5, roll: 0.1, pitch: 0.05, yaw: 0.02 }), [0.43, 0.37, 0.67, 0.53]);
  // too much: clipped at 0 and 1
  const c = mix({ throttle: 0.95, roll: 0.2 });
  assert.equal(c.clipped, true);
  assert.deepEqual(c.motors.map((m) => r(m.cmd)), [0.75, 0.75, 1, 1]);
});

test('unmix recovers the commands when nothing clips, and yaw leaves total thrust alone', () => {
  const inp = { throttle: 0.5, roll: 0.1, pitch: -0.07, yaw: 0.05 };
  const back = unmix(mix(inp).motors.map((m) => m.cmd));
  for (const k of Object.keys(inp)) assert.equal(r(back[k], 9), inp[k]);
  const sum = (o) => mix(o).motors.reduce((a, m) => a + m.cmd, 0);
  assert.equal(r(sum({ throttle: 0.5, yaw: 0.2 })), r(sum({ throttle: 0.5 })));
});

test('reaction torques cancel when two props spin each way at the same speed', () => {
  const f = forces([10, 10, 10, 10]);
  assert.equal(f.thrust, 400);
  assert.equal(f.yawTorque, 0);
  assert.equal(turnWords(f.yawTorque), 'does not turn');
});

test('all four the same way: the frame spins the other way', () => {
  // four anticlockwise props: each pushes the frame clockwise by kQ·ω² = 100
  const f = forces([10, 10, 10, 10], [1, 1, 1, 1]);
  assert.equal(f.yawTorque, -400);
  assert.equal(turnWords(f.yawTorque), 'turns clockwise (nose right)');
});

test('speeding up the anticlockwise pair by 10 % turns the nose right', () => {
  // motors 2 and 3 spin anticlockwise: -2·(11²) + 2·(10²) = -242 + 200 = -42
  const f = forces([10, 11, 11, 10]);
  assert.equal(r(f.yawTorque), -42);
  assert.equal(r(f.thrust), 442);
  assert.equal(turnWords(f.yawTorque), 'turns clockwise (nose right)');
  // the yaw mix does the same thing: anticlockwise motors up, clockwise motors down
  const m = mix({ throttle: 0.5, yaw: 0.05 }).motors.map((o) => o.cmd);
  assert.ok(forces(m).yawTorque < 0);
});

test('accelerometer angle: level, 30° and on its side', () => {
  assert.equal(accelAngle(0, 1), 0);
  assert.equal(r(accelAngle(0.5, Math.sqrt(3) / 2), 9), 30);
  assert.equal(r(accelAngle(1, 0), 9), 90);
});

test('complementary filter: one step by hand, and the time constant', () => {
  // 0.98·(0 + 10·0.01) + 0.02·1 = 0.098 + 0.02 = 0.118
  assert.equal(r(complementaryStep(0, 10, 1, 0.98, 0.01)), 0.118);
  // α = 0 is accelerometer only, α = 1 is gyro only
  assert.equal(complementaryStep(5, 10, 1, 0, 0.01), 1);
  assert.equal(r(complementaryStep(5, 10, 1, 1, 0.01)), 5.1);
  // Colton: 0.98 at 100 Hz gives 0.49 s; 0.966 at 26.2 ms gives about 0.75 s
  assert.equal(r(filterTau(0.98, 0.01), 6), 0.49);
  assert.equal(r(filterTau(0.966, 0.0262), 2), 0.74);
  // Colton: a 5 °/s bias with a 0.75 s time constant leaves a steady 3.75° offset
  assert.equal(r(5 * 0.75, 6), 3.75);
  assert.equal(r(biasOffset(5, 0.98, 0.01), 6), 2.45);
});

test('a constant gyro bias settles to bias × τ instead of drifting', () => {
  let a = 0;
  for (let k = 0; k < 3000; k++) a = complementaryStep(a, 5, 0, 0.98, 0.01);
  assert.equal(r(a, 6), 2.45);
});

test('the attitude plot: gyro alone drifts by bias × time, the blend stays close', () => {
  assert.equal(trueTilt(0), 0);
  assert.equal(r(trueTilt(2), 9), 20);
  assert.equal(r(trueTilt(5), 9), 0);
  const s = simulateAttitude(0.98);
  const last = s.rows.at(-1);
  // 2 °/s for 6 s is 12° of drift (the gyro noise averages out to about zero)
  assert.ok(Math.abs(last.gyroOnly - 12) < 0.5, `drift ${last.gyroOnly}`);
  assert.ok(s.rmsError < 2, `blend error ${s.rmsError}`);
  // the blend beats either sensor alone
  assert.ok(simulateAttitude(0).rmsError > s.rmsError);
  assert.ok(simulateAttitude(1).rmsError > s.rmsError);
});

test('cascade: settles at the setpoint at 400 Hz, flips at 50 Hz with the same gains', () => {
  const fast = simulateCascade({ loopHz: 400 });
  assert.equal(fast.period, 0.0025);
  assert.equal(fast.settled, true);
  assert.ok(Math.abs(fast.rows.at(-1).angle - 20) < 0.2);
  // the outer loop asks for 6 °/s per degree of error: 20° error -> 120 °/s
  assert.equal(fast.rows[0].rateSet, 120);
  const slow = simulateCascade({ loopHz: 50 });
  assert.equal(slow.diverged, true);
});

test('the α knob: log scale of 1 − α', async () => {
  const { alphaFromKnob, knobFromAlpha } = await import('./droneModel.js');
  assert.equal(alphaFromKnob(0), 0);
  assert.equal(alphaFromKnob(1 / 3), 0.9);
  assert.equal(alphaFromKnob(1), 0.999);
  assert.equal(alphaFromKnob(knobFromAlpha(0.98)), 0.98);
  assert.equal(r(knobFromAlpha(0.99), 6), r(2 / 3, 6));
});

test('LiPo zones and pack voltage', async () => {
  const { cellZone, packVoltage } = await import('./droneModel.js');
  assert.equal(cellZone(4.25).ok, false);
  assert.equal(cellZone(4.2).ok, true);
  assert.equal(cellZone(3.8).text.startsWith('storage'), true);
  assert.equal(cellZone(3.4).ok, false);
  assert.equal(cellZone(2.9).text.startsWith('under 3.0'), true);
  // check question 7: 13.6 V on a 4S pack is 3.4 V a cell
  assert.equal(r(13.6 / 4, 6), 3.4);
  assert.equal(r(packVoltage(4.2), 6), 16.8);
  assert.equal(cellZone(13.6 / 4).text.startsWith('under 3.5'), true);
});
