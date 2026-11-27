// DC solver for the Chapter 1 bench circuit.
//
//   supply+ ──[switch]── A ──[resistor]── B ──[LED or wire link]── G (0 V) ── supply−
//      P
//
// Test points the learner can probe: P (supply +), A, B, G (ground, 0 V).
// The supply is ideal: it holds its voltage no matter how much current is drawn.
//
// LED model: Shockley diode plus a small series resistance, fitted to the
// Kingbright WP7113ID datasheet (5 mm high-efficiency red): VF = 1.9 V typical at 10 mA.
// See src/course/facts.js for sources and for which numbers are measured
// datasheet values and which are modelling assumptions.

export const THERMAL_VOLTAGE = 0.025693; // kT/q at 25 °C, in volts

export const LED_MODEL = {
  idealityFactor: 2, // assumption: typical for GaAsP LEDs (between 1.5 and 2.5)
  seriesResistance: 6, // ohms, assumption: gives ≈2.0 V at 20 mA, matching the datasheet curve
  vfAtTestCurrent: 1.9, // volts, datasheet typical
  testCurrent: 0.01, // amps, datasheet test condition
};

export const LIMITS = {
  ledMaxCurrent: 0.03, // A, datasheet absolute maximum DC forward current
  ledMaxPower: 0.075, // W, datasheet absolute maximum power dissipation
  ledMaxReverse: 5, // V, datasheet absolute maximum reverse voltage
  ledDestroyCurrent: 0.1, // A, simulation rule: above this, the LED fails within seconds
  resistorRating: 0.25, // W, standard 1/4 W through-hole resistor
  resistorBurn: 1.0, // W, simulation rule: 4× its rating and it scorches and fails open
};

const nVt = LED_MODEL.idealityFactor * THERMAL_VOLTAGE;

// Saturation current chosen so the model passes exactly through the datasheet point.
export const LED_SATURATION_CURRENT = (() => {
  const vJunction = LED_MODEL.vfAtTestCurrent - LED_MODEL.testCurrent * LED_MODEL.seriesResistance;
  return LED_MODEL.testCurrent / Math.expm1(vJunction / nVt);
})();

/** Voltage across a forward-biased LED when `current` amps flow through it. */
export function ledForwardVoltage(current) {
  if (current <= 0) return 0;
  return nVt * Math.log1p(current / LED_SATURATION_CURRENT) + current * LED_MODEL.seriesResistance;
}

/** Current in a series resistor + forward LED loop, found by bisection (the loop equation is monotonic). */
function solveLedLoop(supplyVolts, ohms) {
  if (supplyVolts <= 0) return 0;
  let lo = 0;
  let hi = supplyVolts / (ohms + LED_MODEL.seriesResistance);
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const error = mid * ohms + ledForwardVoltage(mid) - supplyVolts;
    if (error > 0) hi = mid;
    else lo = mid;
    if (hi - lo < 1e-15) break;
  }
  return (lo + hi) / 2;
}

/**
 * @param {object} circuit
 * @param {number} circuit.supplyVolts
 * @param {number} circuit.ohms             resistor value; 0 means a plain wire
 * @param {boolean} circuit.switchClosed
 * @param {'none'|'forward'|'reverse'} circuit.led   'none' = a wire link instead of an LED
 * @param {boolean} [circuit.ledBlown]
 * @param {boolean} [circuit.resistorBurnt]
 */
export function solveCircuit({
  supplyVolts,
  ohms,
  switchClosed,
  led,
  ledBlown = false,
  resistorBurnt = false,
}) {
  const hasLed = led !== 'none';
  const V = Math.max(0, supplyVolts);

  if (!hasLed && ohms <= 0 && switchClosed) {
    return shortCircuit(V);
  }

  const loopOpen =
    !switchClosed || resistorBurnt || (hasLed && (ledBlown || led === 'reverse'));

  let current = 0;
  if (!loopOpen) {
    current = hasLed ? solveLedLoop(V, ohms) : V / ohms;
  }

  // Node voltages relative to ground (what a voltmeter with its black probe on G reads).
  let A;
  let B;
  if (!switchClosed) {
    A = 0;
    B = 0;
  } else if (resistorBurnt) {
    A = V;
    B = 0;
  } else if (hasLed && (ledBlown || led === 'reverse')) {
    A = V;
    B = V; // no current, so no drop across the resistor: the whole supply sits across the LED
  } else {
    A = V;
    B = hasLed ? ledForwardVoltage(current) : 0;
  }

  const vResistor = A - B;
  const vLed = hasLed ? (led === 'reverse' ? -B : B) : 0; // anode minus cathode
  const pResistor = current * vResistor;
  const pLed = hasLed ? current * B : 0;

  const warnings = [];
  const destroys = { led: false, resistor: false };

  if (hasLed && !ledBlown) {
    if (current > LIMITS.ledDestroyCurrent) {
      destroys.led = true;
    } else if (current > LIMITS.ledMaxCurrent || pLed > LIMITS.ledMaxPower) {
      warnings.push('led-over-rating');
    }
    if (led === 'reverse' && switchClosed && B > LIMITS.ledMaxReverse) {
      warnings.push('led-reverse-over-rating');
    }
  }
  if (!resistorBurnt && ohms > 0) {
    if (pResistor > LIMITS.resistorBurn) destroys.resistor = true;
    else if (pResistor > LIMITS.resistorRating) warnings.push('resistor-hot');
  }

  return {
    current,
    nodes: { P: V, A, B, G: 0 },
    vResistor,
    vLed,
    pResistor,
    pLed,
    warnings,
    destroys,
    ledState: ledStateFor({ hasLed, led, ledBlown, current }),
    brightness: hasLed && !ledBlown ? Math.min(1, current / 0.02) : 0,
    shortCircuit: false,
  };
}

function ledStateFor({ hasLed, led, ledBlown, current }) {
  if (!hasLed) return 'none';
  if (ledBlown) return 'blown';
  if (led === 'reverse') return 'reverse';
  if (current < 0.00005) return 'off';
  if (current < 0.002) return 'dim';
  if (current > LIMITS.ledMaxCurrent) return 'over';
  return 'on';
}

function shortCircuit(V) {
  return {
    current: Infinity,
    nodes: { P: V, A: 0, B: 0, G: 0 },
    vResistor: 0,
    vLed: 0,
    pResistor: 0,
    pLed: 0,
    warnings: ['short-circuit'],
    destroys: { led: false, resistor: false },
    ledState: 'none',
    brightness: 0,
    shortCircuit: true,
  };
}

/** Voltage between two test points, as a meter with red on `red` and black on `black` reads it. */
export function probeVoltage(result, red, black) {
  if (!red || !black) return null;
  return result.nodes[red] - result.nodes[black];
}
