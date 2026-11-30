// The maths behind the "How a drone flies" figures. Every figure reads its numbers from here, and
// droneModel.test.js checks them against hand-worked values.
//
// Axes, seen from above: x to the right, y forward (towards the nose), z up. A positive angle about z
// is anticlockwise seen from above (right-hand rule).

// ---- The quad and its motors ------------------------------------------------------------------

/**
 * Betaflight's quad-X motor order with its default "props in" spin directions (Betaflight docs,
 * "Running with Reversed Motors" and the mixerQuadX table in src/main/flight/mixer_init.c).
 * spin: +1 = anticlockwise (CCW) seen from above, -1 = clockwise (CW).
 */
export const MOTORS = [
  { n: 1, name: 'rear right', x: 1, y: -1, spin: -1 },
  { n: 2, name: 'front right', x: 1, y: 1, spin: 1 },
  { n: 3, name: 'rear left', x: -1, y: -1, spin: 1 },
  { n: 4, name: 'front left', x: -1, y: 1, spin: -1 },
];

export const spinName = (spin) => (spin > 0 ? 'anticlockwise' : 'clockwise');

/**
 * The mixer table: how much each command adds to each motor.
 *   roll  > 0: roll right (right side drops)  -> left motors faster, right motors slower
 *   pitch > 0: nose down (fly forward)         -> rear motors faster, front motors slower
 *   yaw   > 0: nose turns right (clockwise)    -> the anticlockwise pair faster, the clockwise pair slower
 * Roll and pitch signs equal Betaflight's mixerQuadX table. Betaflight counts yaw the other way round
 * and flips the sign in code, so the yaw pairing (the two diagonals) is the same.
 */
export function mixRow(m) {
  return { throttle: 1, roll: -m.x, pitch: -m.y, yaw: m.spin };
}

export const MIX_TABLE = MOTORS.map((m) => ({ ...m, ...mixRow(m) }));

/**
 * Four motor commands (0 = stopped, 1 = full) from throttle (0..1) and roll, pitch, yaw (-1..1 each,
 * already scaled by the flight controller). Commands outside 0..1 are clipped, as a real ESC would.
 */
export function mix({ throttle = 0, roll = 0, pitch = 0, yaw = 0 }) {
  const out = MIX_TABLE.map((m) => {
    const raw = throttle + roll * m.roll + pitch * m.pitch + yaw * m.yaw;
    return { n: m.n, name: m.name, raw, cmd: Math.min(1, Math.max(0, raw)) };
  });
  return { motors: out, clipped: out.some((o) => o.raw !== o.cmd) };
}

/** What the four commands do to the drone, read back through the same table (the inverse mix). */
export function unmix(cmds) {
  const s = (k) => MIX_TABLE.reduce((a, m, i) => a + m[k] * cmds[i], 0) / 4;
  return { throttle: s('throttle'), roll: s('roll'), pitch: s('pitch'), yaw: s('yaw') };
}

// ---- Thrust and reaction torque ---------------------------------------------------------------

/**
 * A propeller's thrust and drag torque both grow with the square of its speed: T = kT·ω², Q = kQ·ω².
 * The motor must push the prop round against Q, so the frame feels -Q in the opposite direction.
 * speeds: rev/s for motors 1..4 (or any unit; only ratios matter). spins: +1 CCW, -1 CW.
 * Returns the total thrust and the yaw torque on the FRAME (+ = turns the frame anticlockwise).
 */
export function forces(speeds, spins = MOTORS.map((m) => m.spin), { kT = 1, kQ = 1 } = {}) {
  let thrust = 0;
  let yawTorque = 0;
  speeds.forEach((w, i) => {
    thrust += kT * w * w;
    yawTorque += -spins[i] * kQ * w * w;
  });
  return { thrust, yawTorque };
}

/** Plain words for which way the frame turns, seen from above. */
export function turnWords(yawTorque, eps = 1e-9) {
  if (Math.abs(yawTorque) < eps) return 'does not turn';
  return yawTorque > 0 ? 'turns anticlockwise (nose left)' : 'turns clockwise (nose right)';
}

// ---- Sensing the tilt: the complementary filter -------------------------------------------------

/** Tilt (degrees) from the accelerometer's gravity reading: roll = atan2(ay, az). */
export function accelAngle(ay, az) {
  return (Math.atan2(ay, az) * 180) / Math.PI;
}

/** One step of the filter: angle = α·(angle + rate·dt) + (1 − α)·accelAngle. */
export function complementaryStep(angle, rate, accel, alpha, dt) {
  return alpha * (angle + rate * dt) + (1 - alpha) * accel;
}

/** Time constant of the filter (Colton, "The Balance Filter"): τ = α·dt / (1 − α). */
export function filterTau(alpha, dt) {
  return (alpha * dt) / (1 - alpha);
}

/** A constant gyro bias b (deg/s) leaves a fixed angle error of α·b·dt / (1 − α) = b·τ. */
export function biasOffset(bias, alpha, dt) {
  return bias * filterTau(alpha, dt);
}

/** Small deterministic pseudo-random generator (mulberry32), so the noise is the same every render. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The true tilt in the attitude plot: level, a smooth 20° tilt from 1 s to 3 s, then level again. */
export function trueTilt(t) {
  const ramp = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.cos(Math.PI * u)) / 2);
  return 20 * (ramp((t - 1) / 0.4) - ramp((t - 3) / 0.4));
}

export const ATTITUDE_DEFAULTS = { dt: 0.01, seconds: 6, gyroBias: 2, gyroNoise: 0.5, accelNoise: 6 };

/**
 * Runs the three estimates side by side on the same sensor data.
 * gyroBias in deg/s (Colton uses 2 °/s as a worst-case drift), accelNoise in degrees (peak, uniform).
 */
export function simulateAttitude(alpha, opts = {}) {
  const { dt, seconds, gyroBias, gyroNoise, accelNoise } = { ...ATTITUDE_DEFAULTS, ...opts };
  const rand = rng(7);
  const n = Math.round(seconds / dt);
  const rows = [];
  let gyroOnly = 0;
  let blended = 0;
  let sq = 0;
  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    const truth = trueTilt(t);
    const trueRate = (trueTilt(t + dt / 2) - trueTilt(t - dt / 2)) / dt;
    const gyro = trueRate + gyroBias + gyroNoise * (2 * rand() - 1);
    const accel = truth + accelNoise * (2 * rand() - 1);
    if (k > 0) {
      gyroOnly += gyro * dt;
      blended = complementaryStep(blended, gyro, accel, alpha, dt);
    } else {
      blended = accel;
    }
    sq += (blended - truth) ** 2;
    rows.push({ t, truth, gyroOnly, accel, blended });
  }
  return { rows, rmsError: Math.sqrt(sq / rows.length), tau: filterTau(alpha, dt) };
}

// ---- Cascaded control: an angle loop feeding a rate loop ----------------------------------------

export const CASCADE_DEFAULTS = {
  angleP: 6, // (deg/s) of rate asked for per degree of angle error
  rateP: 120, // (deg/s²) of angular acceleration per deg/s of rate error
  rateI: 400,
  maxRate: 200, // deg/s
  seconds: 1.2,
};

/**
 * One axis (roll) of a drone: the frame's angular acceleration equals the rate loop's output.
 * The controller runs at loopHz: it samples, computes, and holds its output until the next sample
 * (zero-order hold); the physics runs on a finer 0.25 ms step. Returns samples every 5 ms.
 */
export function simulateCascade({ setpoint = 20, loopHz = 400, ...opts } = {}) {
  const p = { ...CASCADE_DEFAULTS, ...opts };
  const h = 0.00025;
  const per = Math.max(1, Math.round(1 / loopHz / h));
  const T = per * h;
  const steps = Math.round(p.seconds / h);
  let angle = 0;
  let rate = 0;
  let integ = 0;
  let u = 0;
  let rateSet = 0;
  let diverged = false;
  const rows = [];
  for (let k = 0; k <= steps; k++) {
    if (k % per === 0) {
      rateSet = Math.max(-p.maxRate, Math.min(p.maxRate, p.angleP * (setpoint - angle)));
      const e = rateSet - rate;
      integ += e * T;
      u = p.rateP * e + p.rateI * integ;
    }
    if (k % 20 === 0) rows.push({ t: k * h, setpoint, angle, rate, rateSet });
    angle += rate * h;
    rate += u * h;
    if (Math.abs(angle) > 360) {
      diverged = true;
      break;
    }
  }
  const tail = rows.filter((r) => r.t > p.seconds - 0.3);
  const settled = !diverged && tail.every((r) => Math.abs(r.angle - setpoint) < 0.05 * Math.abs(setpoint) + 0.2);
  return { rows, diverged, settled, period: T };
}

/** The α knob is drawn on a log scale of (1 − α): u = 0 is α = 0, u = 1 is α = 0.999. */
export function alphaFromKnob(u) {
  const a = 1 - 10 ** (-3 * Math.min(1, Math.max(0, u)));
  return Math.round(a * 1000) / 1000;
}
export function knobFromAlpha(alpha) {
  return -Math.log10(1 - Math.min(0.999, Math.max(0, alpha))) / 3;
}

// ---- LiPo cell limits (Gens Ace / Tattu lithium polymer operating instructions) -----------------

export const LIPO = { max: 4.2, storeLow: 3.6, storeHigh: 3.9, cutoff: 3.5, floor: 3.0 };

/** Which zone a single cell's voltage is in, in plain words, and whether it is safe. */
export function cellZone(v) {
  if (v > LIPO.max) return { text: 'over 4.2 V: overcharged, never charge this high', short: 'overcharged', ok: false };
  if (v < LIPO.floor) return { text: 'under 3.0 V: over-discharged, never go this low', short: 'over-discharged', ok: false };
  if (v < LIPO.cutoff) return { text: 'under 3.5 V: below the recommended cut-off, land sooner', short: 'land sooner', ok: false };
  if (v >= LIPO.storeLow && v <= LIPO.storeHigh) return { text: 'storage range (3.6 to 3.9 V), fine to fly too', short: 'storage range', ok: true };
  return { text: 'inside the flying range', short: 'flying range', ok: true };
}

/** A pack of n cells in series: n times the cell voltage. */
export const packVoltage = (cell, cells = 4) => cell * cells;
