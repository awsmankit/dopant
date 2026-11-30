// Data and maths for "Motors and motor drivers". Every number is from a source in the chapter's front
// matter; the components only draw what these functions return.

// ---- A pin against a motor ----

// ATmega328P (Arduino Uno): 20 mA recommended per pin (Arduino tech specs), 40 mA absolute maximum
// (datasheet section 29.1).
export const PIN = { recommended: 0.02, absMax: 0.04 };

// Adafruit's measurements of its TT gearbox motor (product 3777): no-load current and speed, and
// stall current, at three supply voltages.
export const TT_MOTOR = {
  3: { noLoad: 0.15, stall: 1.1, rpm: 120 },
  4.5: { noLoad: 0.155, stall: 1.2, rpm: 185 },
  6: { noLoad: 0.16, stall: 1.5, rpm: 250 },
};

/**
 * Motor current for a load from 0 (spinning freely) to 1 (held still, stalled). A DC motor's current
 * rises in step with the torque it must give, so the model runs a straight line from the measured
 * no-load current to the measured stall current.
 */
export function motorCurrent(volts, load) {
  const m = TT_MOTOR[volts];
  const l = Math.min(1, Math.max(0, load));
  return m.noLoad + (m.stall - m.noLoad) * l;
}

/** How many times over the pin's limits a current is. */
export function overPin(current) {
  return { recommended: current / PIN.recommended, absMax: current / PIN.absMax };
}

/**
 * Voltage at the low-side switch (the MOSFET's drain) just after it turns off. With a flyback diode
 * the coil's current flows round through the diode, so the drain sits one diode drop above the supply.
 * Without one there is nothing to limit it: null means "climbs until something breaks down".
 */
export function drainAfterTurnOff(supply, diode, diodeDrop) {
  return diode ? supply + diodeDrop : null;
}

// ---- The H-bridge ----
// Switch names follow Microchip AN905, Figure 8: Q1 top left, Q2 bottom left, Q3 top right, Q4 bottom right.

/**
 * What an H-bridge does for a set of closed switches. Returns
 *   { mode, shorts: ['left'|'right'], current: 'forward'|'reverse'|null }
 * mode is 'short' (a supply-to-ground path through one side), 'forward', 'reverse', 'brake' (both motor
 * leads tied to the same rail) or 'coast' (the motor's leads float).
 */
export function hBridge({ q1, q2, q3, q4 }) {
  const shorts = [];
  if (q1 && q2) shorts.push('left');
  if (q3 && q4) shorts.push('right');
  if (shorts.length) return { mode: 'short', shorts, current: null };
  if (q1 && q4) return { mode: 'forward', shorts, current: 'forward' };
  if (q3 && q2) return { mode: 'reverse', shorts, current: 'reverse' };
  if (q2 && q4) return { mode: 'brake', shorts, current: null, rail: 'ground' };
  if (q1 && q3) return { mode: 'brake', shorts, current: null, rail: 'supply' };
  return { mode: 'coast', shorts, current: null };
}

export const H_PRESETS = {
  forward: { q1: true, q2: false, q3: false, q4: true },
  reverse: { q1: false, q2: true, q3: true, q4: false },
  brake: { q1: false, q2: true, q3: false, q4: true },
  coast: { q1: false, q2: false, q3: false, q4: false },
};

// ---- PWM ----

/** analogWrite value (0-255) to duty cycle (0-1). */
export const dutyFromValue = (value) => value / 255;

/** Average of a PWM wave that switches between 0 and `supply`: V_average = D × V_supply (AN905 Eq. 1). */
export const averageVolts = (duty, supply) => duty * supply;

/** Ideal speed: proportional to duty cycle (AN905). A real motor needs some duty before it starts. */
export const idealRpm = (duty, fullRpm) => duty * fullRpm;

// The Arduino Uno's analogWrite on pin 9 runs at 490 Hz (Arduino reference).
export const UNO_PWM_HZ = 490;

// ---- Driver chips ----
// drop: the voltage the chip loses at 1 A, upper plus lower switch, as [low, high] from the datasheet.

export const DRIVERS = {
  tb6612: {
    name: 'TB6612FNG',
    kind: 'MOSFET',
    vMin: 4.5,
    vMax: 13.5,
    amps: '1 A per motor (3.2 A for a single 10 ms pulse)',
    drop: [0.5, 0.7],
    dropNote: '0.5 V typical, 0.7 V maximum at 1 A',
    pins: 'AIN1 and AIN2 set the direction, PWMA sets the speed, STBY must be HIGH.',
    diodes: 'built in.',
  },
  drv8833: {
    name: 'DRV8833',
    kind: 'MOSFET',
    vMin: 2.7,
    vMax: 10.8,
    amps: '1.5 A RMS per motor, 2 A peak',
    drop: [0.36, 0.6],
    dropNote: '0.36 Ω typical at 25 °C, up to 0.6 Ω at 85 °C, so 0.36 to 0.6 V at 1 A',
    pins: 'AIN1 and AIN2 set both direction and speed: PWM one of them. nSLEEP must be HIGH.',
    diodes: 'built in (the MOSFETs’ body diodes).',
  },
  l298: {
    name: 'L298N',
    kind: 'bipolar',
    vMin: null, // logic-high voltage + 2.5 V; see l298MinSupply
    vMax: 46,
    amps: '2 A per motor',
    drop: [1.8, 3.2],
    dropNote: '1.8 V minimum, 3.2 V maximum at 1 A (no typical given)',
    pins: 'IN1 and IN2 set the direction, ENA (enable) takes the PWM for speed.',
    diodes: 'not built in: add four fast diodes per motor.',
  },
};

/** The L298's supply must be at least the input-high voltage plus 2.5 V (ST datasheet, VS row). */
export const l298MinSupply = (logicHigh) => logicHigh + 2.5;

/**
 * One chip driving a motor that draws `amps` from a `supply`. Returns the motor's share and the chip's
 * heat as [best, worst] pairs, and whether the supply is inside the chip's working range.
 */
export function driverAt(id, supply, amps = 1, logicHigh = 5) {
  const d = DRIVERS[id];
  const [lo, hi] = d.drop.map((v) => (id === 'drv8833' ? v * amps : v)); // DRV8833 is a resistance
  const vMin = id === 'l298' ? l298MinSupply(logicHigh) : d.vMin;
  let problem = null;
  if (supply > d.vMax) problem = `over its ${d.vMax} V maximum`;
  else if (supply < vMin) problem = `under its ${vMin} V minimum`;
  return {
    drop: [lo, hi],
    motorVolts: [supply - hi, supply - lo],
    heatWatts: [lo * amps, hi * amps],
    vMin,
    problem,
  };
}

// ---- Hobby servo ----
// The Arduino Servo library: attach() maps 0° to 544 µs and 180° to 2400 µs by default, and refreshes
// every 20 000 µs (50 Hz). Its writeMicroseconds() page: on standard servos 1000 µs is fully
// counter-clockwise, 2000 µs fully clockwise, 1500 µs the middle, and many respond from 700 to 2300 µs.
export const SERVO = { minUs: 544, maxUs: 2400, frameUs: 20000, standard: [1000, 1500, 2000] };

/** Shaft angle for a pulse width, as a straight-line map over the library's 544-2400 µs range. */
export function servoAngle(us, { minUs, maxUs } = SERVO) {
  const c = Math.min(maxUs, Math.max(minUs, us));
  return ((c - minUs) / (maxUs - minUs)) * 180;
}

/** Pulse width for an angle, the same straight line the other way (what Servo.write sends). */
export function servoPulse(deg, { minUs, maxUs } = SERVO) {
  return minUs + (Math.min(180, Math.max(0, deg)) / 180) * (maxUs - minUs);
}

// ---- Stepper ----

/** Shaft angle after a number of (micro)steps: steps × step angle ÷ microsteps. */
export const stepperAngle = (steps, stepDeg = 1.8, micro = 1) => (steps * stepDeg) / micro;

/** Steps for one turn of the shaft. */
export const stepsPerRev = (stepDeg = 1.8, micro = 1) => Math.round((360 / stepDeg) * micro);

// A4988 MS1, MS2, MS3 for each resolution (Allegro datasheet, Table 1).
export const MICROSTEP_PINS = {
  1: ['L', 'L', 'L'],
  2: ['H', 'L', 'L'],
  4: ['L', 'H', 'L'],
  8: ['H', 'H', 'L'],
  16: ['H', 'H', 'H'],
};

/**
 * Electrical angle and coil currents after `k` microsteps from the A4988's home position (45°).
 * Each microstep moves 90° ÷ micro electrical degrees; DIR HIGH counts up. Currents are a percentage
 * of the current limit: coil 1 = cos(angle), coil 2 = sin(angle) (Allegro datasheet, Table 2).
 */
export function stepperCoils(k, micro) {
  const deg = 45 + (k * 90) / micro;
  const rad = (deg * Math.PI) / 180;
  const round = (v) => Math.round(v * 10000) / 100 + 0; // two decimals, no -0
  return { electrical: ((deg % 360) + 360) % 360, coil1: round(Math.cos(rad)), coil2: round(Math.sin(rad)) };
}

/** A4988 current limit: I_max = VREF ÷ (8 × R_sense), so VREF = 8 × R_sense × I_max. */
export const a4988Vref = (iMax, rSense) => 8 * rSense * iMax;

// ---- Brushless (BLDC) six-step ----
// Three coils joined at a star point. Each step drives current into one phase and out of another;
// the third floats. The order follows Microchip AN857 (path 1 A to B, path 2 C to B, ...).
export const SIX_STEP = [
  ['A', 'B'],
  ['C', 'B'],
  ['C', 'A'],
  ['B', 'A'],
  ['B', 'C'],
  ['A', 'C'],
];

// Direction each coil points (degrees, maths convention, y up): A at the top, then B and C.
export const PHASE_DEG = { A: 90, B: 210, C: 330 };

/** The magnetic field direction (degrees, 0-360) for a step: the sum of "into high" and "out of low". */
export function bldcField(step) {
  const [hi, lo] = SIX_STEP[((step % 6) + 6) % 6];
  const u = (p) => [Math.cos((PHASE_DEG[p] * Math.PI) / 180), Math.sin((PHASE_DEG[p] * Math.PI) / 180)];
  const [ax, ay] = u(hi);
  const [bx, by] = u(lo);
  const deg = (Math.atan2(ay - by, ax - bx) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360 * 1e6) / 1e6;
}

/** The phase left floating in a step. */
export function bldcFloating(step) {
  const [hi, lo] = SIX_STEP[((step % 6) + 6) % 6];
  return ['A', 'B', 'C'].find((p) => p !== hi && p !== lo);
}

// ArduPilot: PWM ESCs take a pulse of typically 1000 µs (zero) to 2000 µs (full power), 50 to 490 Hz.
export const ESC_PWM = { zeroUs: 1000, fullUs: 2000 };
