// Maths for "Project: a line-following robot car". Pure functions, unit-tested in
// lineFollowerModel.test.js against hand-worked values.
//
// Sourced facts used here: the weighted-average line position and the 0 to 1000 calibration follow
// Pololu's QTRSensors library (readLineBlack, readCalibrated, its noise threshold of 50); the
// differential-drive equations follow the Columbia CS W4733 notes (after Dudek and Jenkin). The car's
// sizes, speeds and motor lag are illustrative choices, flagged as such on every figure.

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------------------------------------------
// The illustrative car

export const CAR = {
  sensors: 5, // sensor 0 is on the car's left, sensor 4 on its right
  pitch: 15, // mm between neighbouring sensors
  spot: 4, // mm: half-width of the patch of floor one sensor sees
  lineWidth: 19, // mm: a strip of black electrical tape
  track: 0.13, // m between the two wheels
  barAhead: 0.08, // m from the wheel axle forward to the sensor bar
  vMax: 0.5, // m/s of wheel rim at analogWrite 255 (assumed linear)
  lag: 0.05, // s: each of the two lag stages a wheel's speed goes through on its way to a new command
  dt: 0.005, // s: one pass of loop()
};

export const CENTRE = ((CAR.sensors - 1) * 1000) / 2; // 2000 for five sensors

/** Sideways position of sensor i from the middle of the bar, mm (negative = left). */
export const sensorOffset = (i, car = CAR) => (i - (car.sensors - 1) / 2) * car.pitch;

/**
 * Share (0 to 1) of a sensor's patch of floor that is black. `d` is the distance in mm from the
 * patch's centre to the line's centre; the patch and the line are treated as strips across each other.
 */
export function blackShare(d, car = CAR) {
  const lo = Math.max(d - car.spot, -car.lineWidth / 2);
  const hi = Math.min(d + car.spot, car.lineWidth / 2);
  return clamp((hi - lo) / (2 * car.spot), 0, 1);
}

// ---------------------------------------------------------------------------------------------------
// One sensor: raw analogRead counts and calibration

// Illustrative raw readings for this sensor's circuit: the phototransistor pulls its output down when
// light comes back, so bright floor reads low and the black line reads high.
export const RAW = { floor: 80, line: 900 };

/** analogRead counts for a patch that is `share` black (blends the two illustrative extremes). */
export const rawReading = (share, raw = RAW) => Math.round(raw.floor + (raw.line - raw.floor) * share);

/** Pin voltage behind an analogRead count on a 5 V Uno: 5 V / 1024 = 4.9 mV per count. */
export const countsToVolts = (raw) => (raw * 5) / 1024;

/** Scale a raw count to 0 (lightest seen) … 1000 (darkest seen), as QTRSensors::readCalibrated does. */
export function calibrated(raw, lo, hi) {
  if (hi <= lo) return 0;
  return clamp(Math.trunc(((raw - lo) * 1000) / (hi - lo)), 0, 1000);
}

// ---------------------------------------------------------------------------------------------------
// Five readings to one position and one error

/** Calibrated readings (0 to 1000) of every sensor when the line's centre is `lineMm` right of the bar's middle. */
export function readingsFor(lineMm, car = CAR) {
  return Array.from({ length: car.sensors }, (_, i) => Math.round(1000 * blackShare(sensorOffset(i, car) - lineMm, car)));
}

/**
 * Weighted average of sensor index × 1000, as in QTRSensors::readLineBlack:
 * (0 × v0 + 1000 × v1 + 2000 × v2 + …) ÷ (v0 + v1 + v2 + …). Readings of 50 or less count as noise.
 * Returns { position, seen }; position is null when no sensor sees the line.
 */
export function linePosition(values) {
  let weighted = 0;
  let sum = 0;
  values.forEach((v, i) => {
    if (v > 50) {
      weighted += v * i * 1000;
      sum += v;
    }
  });
  if (sum === 0) return { position: null, seen: false };
  return { position: Math.trunc(weighted / sum), seen: true };
}

/** Position in sensor units back to mm right of the bar's middle. */
export const positionToMm = (position, car = CAR) => ((position - CENTRE) / 1000) * car.pitch;

// ---------------------------------------------------------------------------------------------------
// Controllers. Speeds are analogWrite values (0 to 255). Error > 0 means the line is to the right.

/** Proportional: turn = Kp × error; left = base + turn, right = base − turn, each kept within 0 … 255. */
export function proportional(error, { base = 120, kp = 0.05 } = {}) {
  const turn = Math.trunc(kp * error);
  return { turn, left: clamp(base + turn, 0, 255), right: clamp(base - turn, 0, 255) };
}

/** Bang-bang, as in the QTRSensors usage notes: past the threshold, stop the wheel on the line's side. */
export function bangBang(error, { base = 120, threshold = 500 } = {}) {
  if (error < -threshold) return { left: 0, right: base }; // line on the left: turn left
  if (error > threshold) return { left: base, right: 0 }; // line on the right: turn right
  return { left: base, right: base };
}

// ---------------------------------------------------------------------------------------------------
// Differential drive (Columbia CS W4733 notes, equations 1 to 5)

/** Wheel rim speed, m/s, for a signed analogWrite value (−255 … 255), assuming speed ∝ duty cycle. */
export const wheelSpeed = (pwm, car = CAR) => (pwm / 255) * car.vMax;

/**
 * Forward speed v = (vR + vL) / 2, turn rate ω = (vR − vL) / l (rad/s, positive = left) and the
 * signed turning radius R = (l / 2)(vL + vR)/(vR − vL) (Infinity when driving straight).
 */
export function motion(vL, vR, l = CAR.track) {
  const v = (vR + vL) / 2;
  const omega = (vR - vL) / l;
  const R = vR === vL ? Infinity : (l / 2) * ((vL + vR) / (vR - vL));
  return { v, omega, R };
}

/**
 * Exact pose after dt for constant wheel speeds: rotate about the instantaneous centre of curvature
 * ICC = (x − R sin θ, y + R cos θ) by ω dt. θ is measured anticlockwise from the x axis.
 */
export function step(pose, vL, vR, dt, l = CAR.track) {
  const { x, y, theta } = pose;
  const { v, omega, R } = motion(vL, vR, l);
  if (Math.abs(vR - vL) < 1e-12) return { x: x + v * dt * Math.cos(theta), y: y + v * dt * Math.sin(theta), theta };
  const cx = x - R * Math.sin(theta);
  const cy = y + R * Math.cos(theta);
  const a = omega * dt;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: c * (x - cx) - s * (y - cy) + cx, y: s * (x - cx) + c * (y - cy) + cy, theta: theta + a };
}

/** Points along the path the car would follow for `seconds` at fixed wheel speeds. */
export function pathAhead(pose, vL, vR, seconds, n = 60, l = CAR.track) {
  const pts = [pose];
  let p = pose;
  for (let k = 0; k < n; k++) {
    p = step(p, vL, vR, seconds / n, l);
    pts.push(p);
  }
  return pts;
}

// ---------------------------------------------------------------------------------------------------
// A whole run: the car on a straight black line along the x axis (y = 0)

/** Where each sensor is on the floor (m), for a car at `pose`. */
export function sensorPoints(pose, car = CAR) {
  const bx = pose.x + car.barAhead * Math.cos(pose.theta);
  const by = pose.y + car.barAhead * Math.sin(pose.theta);
  return Array.from({ length: car.sensors }, (_, i) => {
    const s = sensorOffset(i, car) / 1000; // to the right of the heading
    return { x: bx + s * Math.sin(pose.theta), y: by - s * Math.cos(pose.theta) };
  });
}

/**
 * Simulate `seconds` of driving with controller `ctrl(error) → { left, right }` (analogWrite values).
 * Each wheel reaches its commanded speed through two first-order lag stages (motor, then wheel and
 * chassis), so it responds smoothly and late. When the line is lost the last error is kept,
 * as in the chapter's sketch. Starts at x = 0, `y0` metres left of the line, pointing along it.
 */
export function simulate(ctrl, { y0 = 0.02, theta0 = 0, seconds = 4, car = CAR } = {}) {
  let pose = { x: 0, y: y0, theta: theta0 };
  let vL = 0;
  let vR = 0;
  let mL = 0; // first lag stage (motor), then vL/vR (wheel on the floor)
  let mR = 0;
  let error = 0;
  const pts = [pose];
  const k = Math.min(1, car.dt / car.lag);
  const n = Math.round(seconds / car.dt);
  for (let t = 0; t < n; t++) {
    const values = sensorPoints(pose, car).map((p) => Math.round(1000 * blackShare(p.y * 1000, car)));
    const { position, seen } = linePosition(values);
    if (seen) error = position - CENTRE;
    const cmd = ctrl(error);
    mL += (wheelSpeed(cmd.left, car) - mL) * k;
    mR += (wheelSpeed(cmd.right, car) - mR) * k;
    vL += (mL - vL) * k;
    vR += (mR - vR) * k;
    pose = step(pose, vL, vR, car.dt, car.track);
    pts.push(pose);
  }
  return pts;
}

/** The path of the sensor bar's middle (the car's nose) for a list of poses. */
export const nosePath = (pts, car = CAR) =>
  pts.map((p) => ({ x: p.x + car.barAhead * Math.cos(p.theta), y: p.y + car.barAhead * Math.sin(p.theta) }));

/** Summary of a run's sideways error over its second half: largest |y| and how many times it crossed the line. */
export function wobble(pts) {
  const tail = pts.slice(Math.floor(pts.length / 2));
  let crossings = 0;
  for (let i = 1; i < tail.length; i++) if (Math.sign(tail[i].y) !== Math.sign(tail[i - 1].y) && tail[i].y !== 0) crossings++;
  return { maxOff: Math.max(...tail.map((p) => Math.abs(p.y))), crossings };
}
