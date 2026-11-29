// Maths for the transistors chapter's new drawings. Pure, so it is unit-tested (switchModel.test.js).
// Every number restates the chapter (src/content/transistors-bjt-mosfet.md) and its datasheet sources:
// onsemi 2N3904 (Rev 9), Infineon IRLZ44N (PD-94831), Microchip ATmega328P (DS40002061B, Table 30-1).

// ---------------------------------------------------------------------------------------------------
// BJT relay driver: a 5 V pin drives a 2N3904 through a base resistor; the load is a 12 V, 240 Ω coil.
export const RELAY = {
  vcc: 12,
  coil: 240, // Ω
  pinMin: 4.2, // V, ATmega328P VOH minimum at 20 mA, 5 V, 85 °C
  pinMax: 5, // V, a perfect pin
  pinLimit: 0.02, // A, recommended current per pin
  vbeMax: 0.95, // V, 2N3904 VBE(sat) maximum at IC 50 mA, IB 5 mA
  vbeMin: 0.65, // V, 2N3904 VBE(sat) minimum at IC 10 mA, IB 1 mA
  vceSat: 0.3, // V, 2N3904 VCE(sat) maximum at IC 50 mA, IB 5 mA
  forcedGain: 10,
};

/** Collector current the design asks for: the coil across the full supply. */
export const relayTarget = (r = RELAY) => r.vcc / r.coil;

/** Base current the forced-gain rule asks for. */
export const baseNeeded = (r = RELAY) => relayTarget(r) / r.forcedGain;

/** Largest base resistor that still delivers the needed base current with the worst pin and VBE. */
export const rbMax = (r = RELAY) => (r.pinMin - r.vbeMax) / baseNeeded(r);

/** Smallest base resistor that keeps the pin under its recommended current with a perfect pin. */
export const rbMin = (r = RELAY) => (r.pinMax - r.vbeMin) / r.pinLimit;

/**
 * Everything the base-resistor figure shows for one resistor value.
 * status: 'saturated' (forced gain ≤ 10 even in the worst case), 'weak' (saturation then depends on the
 * individual part's gain), or 'overload' (a good pin would be asked for more than 20 mA).
 */
export function baseDrive(rb, r = RELAY) {
  const ibMin = (r.pinMin - r.vbeMax) / rb;
  const ibMax = (r.pinMax - r.vbeMin) / rb;
  const target = relayTarget(r);
  const forcedGain = target / ibMin;
  let status = 'saturated';
  if (ibMax > r.pinLimit) status = 'overload';
  else if (ibMin < baseNeeded(r) * (1 - 1e-9)) status = 'weak';
  return {
    ibMin,
    ibMax,
    forcedGain,
    status,
    coilCurrent: status === 'saturated' ? (r.vcc - r.vceSat) / r.coil : null,
    transistorHeat: r.vceSat * target, // worst case once saturated
    resistorHeat: ibMax * ibMax * rb,
  };
}

// ---------------------------------------------------------------------------------------------------
// MOSFET gate drive: an IRLZ44N switches a 12 V, 5 A (2.4 Ω) load. R_DS(on) is only guaranteed at the
// gate voltages the datasheet lists (maximum values, 25 °C).
export const IRLZ44N = {
  vthMin: 1.0, // V, at ID = 250 µA
  vthMax: 2.0,
  rdsSpec: [
    { vgs: 4, rds: 0.035, id: 21 },
    { vgs: 5, rds: 0.025, id: 25 },
    { vgs: 10, rds: 0.022, id: 25 },
  ],
  thetaJA: 62, // °C/W, junction to ambient, no heatsink
  qg: 48e-9, // C, total gate charge (maximum, VGS 5 V, ID 25 A, VDS 44 V)
  gateLeak: 100e-9, // A, maximum gate leakage
};
export const LOAD = { vcc: 12, amps: 5 };

/**
 * What the datasheet promises at a gate-source voltage.
 * state: 'off' (below the lowest threshold: every part is off), 'edge' (inside the threshold range:
 * some parts just begin to conduct), 'unspecified' (past threshold, but no resistance is guaranteed),
 * 'on' (R_DS(on) guaranteed by the highest listed test voltage at or below vgs).
 */
export function gateDrive(vgs, part = IRLZ44N, load = LOAD) {
  if (vgs < part.vthMin) return { state: 'off' };
  if (vgs < part.vthMax) return { state: 'edge' };
  const spec = [...part.rdsSpec].reverse().find((s) => vgs >= s.vgs - 1e-9);
  if (!spec) return { state: 'unspecified', lowestSpec: part.rdsSpec[0].vgs };
  const drop = load.amps * spec.rds;
  const loss = load.amps * load.amps * spec.rds;
  return { state: 'on', rds: spec.rds, specAt: spec.vgs, drop, loss, rise: loss * part.thetaJA };
}

// ---------------------------------------------------------------------------------------------------
// The gate is a capacitor: time to deliver the gate charge from a driver of a given current.
export const switchTime = (current, qg = IRLZ44N.qg) => qg / current;
export const currentFor = (time, qg = IRLZ44N.qg) => qg / time;
export const DRIVERS = [
  { name: 'microcontroller pin', amps: 0.02 },
  { name: 'gate-driver chip', amps: 0.48 },
];

// ---------------------------------------------------------------------------------------------------
// Low-side and high-side switching of the same 12 V, 240 Ω relay coil from a 5 V pin.
export const SIDE = { vcc: 12, pin: 5, coil: 240 };

/**
 * Gate-source voltage and whether the load is on.
 * low side: n-channel, source at ground, gate = pin.
 * high side: p-channel, source at +12 V, a pull-up resistor holds the gate at +12 V. With the level
 * shifter, an NPN pulls the gate to ground when the pin is high (its small VCE(sat) is ignored).
 * Without it, the pin drives the gate directly and can only reach 0 V or 5 V.
 * `on` uses a plain rule: the switch conducts once |VGS| is past a few volts; only 0 V, 5 V, 7 V and
 * 12 V magnitudes ever occur here, so no threshold value is needed.
 */
export function sideSwitch({ side, pinHigh, shifter = true }, s = SIDE) {
  if (side === 'low') {
    const vgs = pinHigh ? s.pin : 0;
    return { vgs, on: vgs > 0, current: vgs > 0 ? s.vcc / s.coil : 0 };
  }
  let gate;
  if (shifter) gate = pinHigh ? 0 : s.vcc;
  else gate = pinHigh ? s.pin : 0;
  const vgs = gate - s.vcc;
  return { vgs, gate, on: vgs < 0, current: vgs < 0 ? s.vcc / s.coil : 0 };
}

// ---------------------------------------------------------------------------------------------------
// Switching energy of a CMOS node: C V² per full cycle, half of it lost in each transistor.
export const energyPerCycle = (c, v) => c * v * v;

/** Where the energy goes on one transition of the output. */
export function transition(rising, c, v) {
  const e = c * v * v;
  return rising
    ? { fromSupply: e, stored: e / 2, heatP: e / 2, heatN: 0 }
    : { fromSupply: 0, stored: -e / 2, heatP: 0, heatN: e / 2 };
}

/** Dynamic power α C V² f summed over n identical nodes. */
export const dynamicPower = ({ alpha, n = 1, c, v, f }) => alpha * n * c * v * v * f;

/** The chapter's illustration: 1 fF nodes, 10⁹ of them, activity 0.1, 1 GHz (assumed values). */
export const CHIP = { c: 1e-15, n: 1e9, alpha: 0.1, f: 1e9, vRef: 0.8 };
