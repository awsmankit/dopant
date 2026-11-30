import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR,
  CENTRE,
  bangBang,
  blackShare,
  calibrated,
  countsToVolts,
  linePosition,
  motion,
  nosePath,
  pathAhead,
  positionToMm,
  proportional,
  rawReading,
  readingsFor,
  sensorPoints,
  simulate,
  step,
  wheelSpeed,
  wobble,
} from './lineFollowerModel.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('a sensor sees the share of its patch that is black', () => {
  // patch ±4 mm, line ±9.5 mm
  assert.equal(blackShare(0), 1); // patch wholly on the line
  assert.equal(blackShare(15), 0); // patch 11 to 19 mm: past the line's edge at 9.5 mm
  near(blackShare(7.5), 0.75); // 3.5 to 11.5 mm: 6 of its 8 mm are black
  near(blackShare(-9.5), 0.5); // centred on the edge
});

test('calibration maps the lightest and darkest readings to 0 and 1000', () => {
  assert.equal(rawReading(0), 80);
  assert.equal(rawReading(1), 900);
  assert.equal(calibrated(80, 80, 900), 0);
  assert.equal(calibrated(900, 80, 900), 1000);
  assert.equal(calibrated(490, 80, 900), 500); // 410 × 1000 / 820
  assert.equal(calibrated(1000, 80, 900), 1000); // clipped
  assert.equal(calibrated(50, 80, 900), 0); // clipped
  assert.equal(calibrated(500, 300, 300), 0); // never calibrated: no divide by zero
  near(countsToVolts(1024), 5);
  near(countsToVolts(80), 0.390625); // 80 × 4.9 mV
});

test('weighted average: (0·v0 + 1000·v1 + …) ÷ (v0 + v1 + …)', () => {
  assert.deepEqual(linePosition([0, 0, 1000, 0, 0]), { position: 2000, seen: true });
  // (2000 × 500 + 3000 × 1000) / 1500 = 2666.7
  assert.equal(linePosition([0, 0, 500, 1000, 0]).position, 2666);
  // (3000 × 1000 + 4000 × 1000) / 2000 = 3500
  assert.equal(linePosition([0, 0, 0, 1000, 1000]).position, 3500);
  // readings of 50 or less are noise and are ignored
  assert.equal(linePosition([40, 0, 1000, 0, 0]).position, 2000);
  assert.deepEqual(linePosition([0, 30, 0, 0, 0]), { position: null, seen: false });
});

test('line under the bar to readings, position and error', () => {
  assert.equal(CENTRE, 2000);
  assert.deepEqual(readingsFor(0), [0, 0, 1000, 0, 0]);
  // line 7.5 mm right: sensors 2 and 3 are each 7.5 mm from it, so both read 750
  assert.deepEqual(readingsFor(7.5), [0, 0, 750, 750, 0]);
  assert.equal(linePosition(readingsFor(7.5)).position, 2500);
  near(positionToMm(2500), 7.5);
  // line exactly under sensor 4 (30 mm right)
  assert.equal(linePosition(readingsFor(30)).position, 4000);
  // position never goes backwards as the line moves right
  let last = -1;
  for (let mm = -30; mm <= 30; mm += 0.5) {
    const p = linePosition(readingsFor(mm)).position;
    assert.ok(p >= last, `position fell at ${mm} mm`);
    last = p;
  }
});

test('controllers', () => {
  assert.deepEqual(proportional(0), { turn: 0, left: 120, right: 120 });
  assert.deepEqual(proportional(500), { turn: 25, left: 145, right: 95 }); // 0.05 × 500
  assert.deepEqual(proportional(-500), { turn: -25, left: 95, right: 145 });
  assert.deepEqual(proportional(2000, { kp: 0.1 }), { turn: 200, left: 255, right: 0 }); // 320 and −80 clipped
  assert.deepEqual(bangBang(-600), { left: 0, right: 120 });
  assert.deepEqual(bangBang(600), { left: 120, right: 0 });
  assert.deepEqual(bangBang(300), { left: 120, right: 120 });
  assert.deepEqual(bangBang(1, { threshold: 0 }), { left: 120, right: 0 });
  assert.deepEqual(bangBang(0, { threshold: 0 }), { left: 120, right: 120 });
});

test('differential drive: speed, turn rate and radius', () => {
  near(wheelSpeed(255), 0.5);
  near(wheelSpeed(-127.5), -0.25);
  const straight = motion(0.2, 0.2, 0.1);
  near(straight.v, 0.2);
  near(straight.omega, 0);
  assert.equal(straight.R, Infinity);
  const spin = motion(-0.1, 0.1, 0.1); // wheels opposite: turn on the spot
  near(spin.v, 0);
  near(spin.omega, 2);
  near(spin.R, 0);
  const pivot = motion(0, 0.1, 0.1); // left wheel stopped: pivot about it, R = l / 2
  near(pivot.omega, 1);
  near(pivot.R, 0.05);
  near(motion(0.1, 0, 0.1).omega, -1); // left faster: turns right (clockwise)
});

test('one step of the pose update, against hand values', () => {
  const s = step({ x: 0, y: 0, theta: 0 }, 0.2, 0.2, 0.5, 0.1);
  near(s.x, 0.1);
  near(s.y, 0);
  near(s.theta, 0);
  // left wheel stopped, right at 0.1 m/s, l = 0.1 m: a quarter circle of radius 0.05 m in π/2 s
  const q = step({ x: 0, y: 0, theta: 0 }, 0, 0.1, Math.PI / 2, 0.1);
  near(q.x, 0.05, 1e-12);
  near(q.y, 0.05, 1e-12);
  near(q.theta, Math.PI / 2);
  // spin on the spot
  const r = step({ x: 1, y: 2, theta: 0 }, -0.1, 0.1, 0.25, 0.1);
  near(r.x, 1, 1e-12);
  near(r.y, 2, 1e-12);
  near(r.theta, 0.5);
  // the exact update does not depend on how finely time is cut
  const fine = pathAhead({ x: 0, y: 0, theta: 0.3 }, 0.12, 0.2, 2, 200, 0.13).at(-1);
  const coarse = step({ x: 0, y: 0, theta: 0.3 }, 0.12, 0.2, 2, 0.13);
  near(fine.x, coarse.x, 1e-9);
  near(fine.y, coarse.y, 1e-9);
});

test('sensor points sit across the bar, sensor 0 on the left', () => {
  const pts = sensorPoints({ x: 0, y: 0, theta: 0 });
  near(pts[0].x, CAR.barAhead);
  near(pts[0].y, 0.03); // 30 mm to the left (+y) of a car heading along +x
  near(pts[4].y, -0.03);
  const up = sensorPoints({ x: 0, y: 0, theta: Math.PI / 2 });
  near(up[0].x, -0.03, 1e-12); // heading +y, left is −x
  near(up[0].y, CAR.barAhead, 1e-12);
});

test('the runs show what the chapter says', () => {
  const nose = (p) => p.y + CAR.barAhead * Math.sin(p.theta);
  near(nosePath([{ x: 0, y: 0, theta: Math.PI / 2 }])[0].y, CAR.barAhead);
  // proportional with the chapter's Kp settles onto the line
  const p = simulate((e) => proportional(e, { kp: 0.05 }), { y0: 0.03 });
  const tail = p.slice(p.length / 2);
  assert.ok(Math.max(...tail.map((q) => Math.abs(nose(q)))) < 0.003);
  // bang-bang keeps crossing the line
  const bb = simulate((e) => bangBang(e, { threshold: 0 }), { y0: 0.03 });
  assert.ok(wobble(bb.map((q) => ({ y: nose(q) }))).crossings >= 8);
  // a far too large Kp wobbles like bang-bang
  const hot = simulate((e) => proportional(e, { kp: 0.5 }), { y0: 0.03 });
  assert.ok(wobble(hot.map((q) => ({ y: nose(q) }))).maxOff > 0.008);
  // both cars move forward about base speed × time: 120/255 × 0.5 m/s × 4 s ≈ 0.94 m
  assert.ok(p.at(-1).x > 0.85 && p.at(-1).x < 0.95);
});
