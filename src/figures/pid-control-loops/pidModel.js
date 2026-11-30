// The maths behind every drawing in "Control loops: how PID keeps things steady".
//
// The plant is a small heater: a power resistor on a metal block, switched by PWM, with a TMP36
// temperature sensor on the block. It is modelled as the textbook "first order plus dead time" process
// (Åström and Murray, Feedback Systems, eq. 10.10):
//
//   rise' = (K × drive − rise − cooling) / T, seen by the sensor `DELAY` seconds later
//
// where rise is the temperature above the room, drive is the heater duty in percent (0 to 100) and
// cooling is an extra heat loss (a fan) in °C of rise it would cancel. The numbers are illustrative.
//
// The controller is the discrete PID of the chapter's sketch, run every DT seconds:
//   e = setpoint − measured
//   P = Kp × e
//   D = −Kd × (measured − lastMeasured) / dt   (derivative on measurement; equals Kd × Δe/dt while
//                                                the setpoint is constant)
//   want = P + I + D,  u = want limited to 0…100 %
//   then I = I + Ki × e × dt (the sum of past error, updated after the output, as in Åström and
//   Murray's pseudocode), with one of three windup rules:
//     'none'   always add
//     'limit'  add, then keep I inside 0…100 % (Arduino PID library, Wescott)
//     'stop'   do not add while the output is pinned at a limit and the error pushes further
//              ("clamping" or conditional integration)

export const PLANT = {
  K: 1, // °C of rise per % of drive: 100 % would hold the block 100 °C above the room
  T: 40, // s, time constant of the block
  DELAY: 5, // s, before the sensor sees a change
  ROOM: 25, // °C
};
export const DT = 0.5; // s, the sample time (500 ms)
export const SETPOINT = 50; // °C
export const DURATION = 300; // s shown on the plots
export const U_MIN = 0;
export const U_MAX = 100;

// One analogRead count of a TMP36 on a 5 V Arduino: 5000 mV / 1024 counts / 10 mV per °C.
export const ADC_STEP_C = 5000 / 1024 / 10; // 0.488 °C

const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A tiny seeded random generator (same noise every run, so the drawing does not flicker). */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** What the Arduino reads: the true temperature rounded to whole ADC counts, plus optional noise. */
export function quantize(tempC, noiseCounts = 0, rand = Math.random) {
  const mv = 500 + tempC * 10;
  const counts = Math.round((mv * 1024) / 5000 + noiseCounts * (rand() * 2 - 1));
  return ((counts * 5000) / 1024 - 500) / 10;
}

/**
 * Simulates the loop. Options:
 *   kp, ki, kd          gains (% per °C, % per °C·s, %·s per °C)
 *   setpoint            °C, or a function of time
 *   start               °C, the block's starting temperature (default: room)
 *   cooling             °C of rise a fan removes, or a function of time
 *   open                true: no feedback, drive fixed at `openDrive` %
 *   windup              'stop' | 'limit' | 'none', see above
 *   supplyOn            s; the heater's own supply is off before this time (the drive does nothing)
 *   sensor              'ideal' | 'adc' (rounded to ADC counts, with ±`noise` counts of random noise)
 *   filterTf            s; >0 low-pass filters the measurement used by the D term
 *   duration, dt, plant
 * Returns arrays sampled every dt: t, temp (true), meas (what the sensor gave), sp, u (applied drive),
 * want (what the controller asked for, before the limits), p, i, d.
 */
export function simulate({
  kp = 0,
  ki = 0,
  kd = 0,
  setpoint = SETPOINT,
  start,
  cooling = 0,
  open = false,
  openDrive = 50,
  windup = 'stop',
  supplyOn = 0,
  sensor = 'ideal',
  noise = 1,
  seed = 7,
  filterTf = 0,
  duration = DURATION,
  dt = DT,
  plant = PLANT,
} = {}) {
  const { K, T, DELAY, ROOM } = plant;
  const n = Math.round(duration / dt);
  const delaySteps = Math.round(DELAY / dt);
  const a = Math.exp(-dt / T); // exact step of a first-order lag with the drive held for dt
  const sp = typeof setpoint === 'function' ? setpoint : () => setpoint;
  const cool = typeof cooling === 'function' ? cooling : () => cooling;
  const rand = rng(seed);
  const read = (tc) => (sensor === 'adc' ? quantize(tc, noise, rand) : tc);

  let rise = (start ?? ROOM) - ROOM;
  const history = []; // true rise at past samples, for the sensor delay
  let iTerm = 0;
  let lastMeas = null;
  let filt = null;
  const out = { t: [], temp: [], meas: [], sp: [], u: [], want: [], p: [], i: [], d: [], e: [] };

  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    history.push(rise);
    const seen = history[Math.max(0, history.length - 1 - delaySteps)];
    const meas = read(ROOM + seen);
    const r = sp(t);
    const e = r - meas;

    let p = 0;
    let d = 0;
    let want;
    const iNow = iTerm; // the I term used for this output
    if (open) {
      want = openDrive;
    } else {
      const dIn = filterTf > 0 ? (filt = filt === null ? meas : filt + (dt / (filterTf + dt)) * (meas - filt)) : meas;
      d = lastMeas === null ? 0 : (-kd * (dIn - lastMeas)) / dt;
      lastMeas = dIn;
      p = kp * e;
      want = p + iTerm + d;
      const add = ki * e * dt;
      if (windup === 'limit') iTerm = clampTo(iTerm + add, U_MIN, U_MAX);
      else if (windup === 'stop') {
        const pinned = (want >= U_MAX && e > 0) || (want <= U_MIN && e < 0);
        if (!pinned) iTerm += add;
      } else iTerm += add;
    }
    const u = clampTo(want, U_MIN, U_MAX);

    out.t.push(t);
    out.temp.push(ROOM + rise);
    out.meas.push(meas);
    out.sp.push(r);
    out.u.push(u);
    out.want.push(want);
    out.p.push(p);
    out.i.push(open ? 0 : iNow);
    out.d.push(d);
    out.e.push(e);

    // the plant moves for one sample with this drive held
    const heat = t >= supplyOn ? u : 0;
    rise = a * rise + (1 - a) * (K * heat - cool(t));
  }
  return out;
}

/** P-only steady-state error for a plant with gain K: (setpoint − room) / (1 + Kp × K). */
export function pOnlyError(kp, rise = SETPOINT - PLANT.ROOM, K = PLANT.K) {
  return rise / (1 + kp * K);
}

/**
 * Step-response numbers from a simulation: overshoot (% of the step), settling time (last moment the
 * true temperature is outside ±band % of the step), final error (mean over the last 10 %), peak.
 */
export function stepMetrics(sim, { band = 2 } = {}) {
  const { t, temp, sp } = sim;
  const start = temp[0];
  const target = sp[sp.length - 1];
  const step = target - start;
  const peak = Math.max(...temp);
  const overshoot = Math.max(0, ((peak - target) / step) * 100);
  const tol = (Math.abs(step) * band) / 100;
  let settle = 0;
  for (let k = t.length - 1; k >= 0; k--) {
    if (Math.abs(temp[k] - target) > tol) {
      settle = k + 1 < t.length ? t[k + 1] : Infinity;
      break;
    }
  }
  const tail = Math.max(1, Math.round(t.length / 10));
  let sum = 0;
  for (let k = t.length - tail; k < t.length; k++) sum += target - temp[k];
  const finalError = sum / tail;
  const final = target - finalError;
  // overshoot measured from where the curve ends up (useful for P only, which ends short)
  const overshootFinal = Math.max(0, ((peak - final) / (final - start)) * 100);
  // does it still swing at the end? compare the last fifth's range with the band
  const last = temp.slice(-Math.round(t.length / 5));
  const swing = Math.max(...last) - Math.min(...last);
  return { overshoot, overshootFinal, settle, finalError, peak, swing, settled: settle < t[t.length - 1] && swing < 2 * tol };
}

/** A plain verdict on a P-only step response. */
export function pVerdict(m) {
  if (m.swing > 1) return { text: 'Too much: it keeps swinging', tone: 'bad', swinging: true };
  if (m.overshootFinal > 10) return { text: 'Overshoots, then stops short', tone: 'bad', swinging: false };
  if (m.finalError > 6) return { text: 'Too little: slow, and well short', tone: 'bad', swinging: false };
  return { text: 'Stops short of the setpoint', tone: undefined, swinging: false };
}

/** How jittery the heater drive is: the mean jump between samples, in % (from time `from` on). */
export function driveJitter(sim, from = 0) {
  const { u, t } = sim;
  const dt = t[1] - t[0];
  let s = 0;
  let n = 0;
  for (let k = Math.max(1, Math.round(from / dt)); k < u.length; k++) {
    s += Math.abs(u[k] - u[k - 1]);
    n++;
  }
  return n ? s / n : 0;
}

/**
 * The arithmetic of one pass of the sketch's loop at sample k, for the step-through drawing.
 * Returns the numbers the sketch computes, in the order it computes them.
 */
export function sampleBreakdown(sim, k, { kp, ki, kd }, dt = DT) {
  const temp = sim.meas[k];
  const last = k > 0 ? sim.meas[k - 1] : temp;
  const error = sim.sp[k] - temp;
  const p = kp * error;
  const d = (-kd * (temp - last)) / dt;
  const i = sim.i[k];
  const out = p + i + d;
  const pinned = (out >= U_MAX && error > 0) || (out <= U_MIN && error < 0);
  const iAdd = pinned ? 0 : ki * error * dt;
  const drive = clampTo(out, U_MIN, U_MAX);
  return { k, millis: Math.round(k * dt * 1000), temp, last, error, p, i, d, out, pinned, iAdd, drive, pwm: Math.trunc((drive * 255) / 100) };
}

/** Which step of the hand-tuning recipe the learner is on (P and D first, I last). */
export function tuningAdvice({ kp, ki, kd }, m) {
  if (kp === 0) return { step: 1, text: 'Step 1: raise Kp until the curve overshoots a little.' };
  if (m.swing > 1) return { step: 0, text: 'It keeps swinging: lower the gain you raised last.', tone: 'bad' };
  if (ki === 0 && kd === 0) {
    if (m.overshootFinal < 5) return { step: 1, text: 'Step 1: raise Kp until the curve overshoots a little.' };
    return { step: 2, text: 'Step 2: now raise Kd until the overshoot calms down.' };
  }
  if (ki === 0) {
    if (m.overshootFinal > 3) return { step: 2, text: 'Step 2: a bit more Kd to calm the overshoot.' };
    return { step: 3, text: 'Step 3: add Ki until the left-over error disappears quickly.' };
  }
  if (m.overshoot > 10) return { step: 3, text: 'Too much overshoot: lower Ki (or add a little Kd).', tone: 'bad' };
  if (!m.settled) return { step: 3, text: 'Step 3: more Ki, the error is still closing slowly.' };
  return { step: 4, text: `Done: settled in ${Math.round(m.settle)} s. Stop tweaking.`, tone: 'good' };
}

// The gains each drawing starts with.
export const PRESETS = {
  good: { kp: 6, ki: 0.2, kd: 10 },
};
