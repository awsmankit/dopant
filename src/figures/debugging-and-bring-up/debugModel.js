// Data and maths for the "Debugging hardware and bringing up a new board" figures.
// Every number here comes from the chapter text (src/content/debugging-and-bring-up.md) or is marked
// illustrative in the figure that uses it. Tested in debugModel.test.js.

/* ---------------------------------------------------------------- half-splitting a signal chain */

// The chapter's example chain: a microcontroller pin, a series resistor, a connector, a cable, another
// connector and a level shifter, ending at a sensor's input. The output at the sensor is known to be bad.
export const CHAIN = [
  { id: 'pin', name: 'MCU pin', fault: 'The pin driver is damaged: the pin is stuck low.', sig: 'flat' },
  { id: 'res', name: 'Series resistor', fault: 'A far larger resistor than the drawing asks for was fitted, so the edges crawl.', sig: 'slow' },
  { id: 'conA', name: 'Connector', fault: 'One pin of the connector is not seated.', sig: 'flat' },
  { id: 'cable', name: 'Cable', fault: 'A wire inside the cable is broken.', sig: 'flat' },
  { id: 'conB', name: 'Connector', fault: 'A bent pin in the second connector misses its socket.', sig: 'flat' },
  { id: 'shift', name: 'Level shifter', fault: 'The level shifter has no supply on its output side.', sig: 'flat' },
];

/** Expected signal level after stage k (0-based): 3.3 V logic until the level shifter, 1.8 V after it. */
export const expectedHigh = (k) => (k >= CHAIN.length - 1 ? 1.8 : 3.3);

/** Is the signal right at the test point after stage k, when stage `fault` is broken? */
export const isGood = (k, fault) => k < fault;

/**
 * The stages that can still hold the fault after some measurements. `measured` maps a test point k
 * (after stage k) to true (good) or false (bad). The output, after the last stage, is known bad.
 */
export function suspects(n, measured) {
  let lo = 0;
  let hi = n - 1;
  for (const [key, good] of Object.entries(measured)) {
    const k = Number(key);
    if (good) lo = Math.max(lo, k + 1);
    else hi = Math.min(hi, k);
  }
  return { lo, hi, count: hi - lo + 1 };
}

/** The test point that halves the suspects: after stage floor((lo + hi) / 2). */
export const halfwayPoint = ({ lo, hi }) => Math.floor((lo + hi) / 2);

/** At most this many measurements find one fault among n stages when you always measure halfway. */
export const worstCaseMeasurements = (n) => Math.ceil(Math.log2(n));

/** How many halfway measurements a given fault actually takes (used to check the bound). */
export function halvingMeasurements(n, fault) {
  const measured = {};
  let count = 0;
  for (let s = suspects(n, measured); s.count > 1; s = suspects(n, measured)) {
    const k = halfwayPoint(s);
    measured[k] = isGood(k, fault);
    count++;
  }
  return count;
}

/* ---------------------------------------------------------------- a bench supply with a current limit */

/**
 * A bench supply set to vSet volts with a current limit iLimit, driving a load that behaves like rLoad
 * ohms. Below the limit it holds the voltage (constant voltage, CV); at the limit it holds the current
 * and the voltage falls to iLimit × rLoad (constant current, CC).
 */
export function benchSupply(vSet, iLimit, rLoad) {
  const iFree = vSet / rLoad;
  if (iFree <= iLimit) return { v: vSet, i: iFree, mode: 'CV', p: vSet * iFree, rSeen: rLoad };
  const v = iLimit * rLoad;
  return { v, i: iLimit, mode: 'CC', p: v * iLimit, rSeen: v / iLimit };
}

/** The largest load resistance that still pulls the supply into its current limit. */
export const limitThreshold = (vSet, iLimit) => vSet / iLimit;

export const SUPPLY = {
  vSet: 5,
  suggestedLimit: 0.05, // the chapter's 50 mA for an ATmega328P board
  healthyDraw: 0.003, // the worked example's board: 5.00 V and 3 mA
  faultOhms: 18, // the chapter's fault: 0.9 V at 50 mA
};

/** Load resistance that draws the worked example's 3 mA at 5 V (a simplification: a chip is not a resistor). */
export const healthyOhms = SUPPLY.vSet / SUPPLY.healthyDraw;

/** Current-limit settings on the drawn knob, in amps. */
export const LIMITS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 1];

/* ---------------------------------------------------------------- the power-up capture (illustrative) */

// Times in seconds. The chapter's illustrative capture: 5 V input rises in 1 ms; the 3.3 V LDO output
// starts rising 2 ms later; the crystal starts 4 ms after the 3.3 V rail is valid and grows over about
// 2 ms; reset stays low until 20 ms after the 3.3 V rail is valid.
export const POWER_UP = {
  window: 50e-3,
  inRise: [0, 1e-3],
  railRise: [2e-3, 3e-3],
  clockStart: 7e-3,
  clockFull: 9e-3,
  resetDelay: 20e-3,
  faultPeak: 1.2, // faulty board: the 3.3 V rail reaches 1.2 V, then collapses
};

export const railValidAt = POWER_UP.railRise[1];
export const defaultReset = railValidAt + POWER_UP.resetDelay;

const ramp = (t, [t0, t1], v) => (t <= t0 ? 0 : t >= t1 ? v : (v * (t - t0)) / (t1 - t0));

/** Points [[t, v], ...] for each channel. `fault` draws the shorted 3.3 V rail case. */
export function powerUpTraces(resetAt = defaultReset, fault = false, n = 500) {
  const ts = Array.from({ length: n + 1 }, (_, i) => (POWER_UP.window * i) / n);
  if (fault) {
    const rail = (t) => {
      if (t <= 2e-3) return 0;
      if (t <= 2.6e-3) return (POWER_UP.faultPeak * (t - 2e-3)) / 0.6e-3;
      return POWER_UP.faultPeak * Math.exp(-(t - 2.6e-3) / 0.5e-3);
    };
    const vin = (t) => (t <= 1e-3 ? ramp(t, POWER_UP.inRise, 5) : t <= 2.4e-3 ? 5 : 5 - 1.2 * (1 - Math.exp(-(t - 2.4e-3) / 0.4e-3)));
    return {
      vin: ts.map((t) => [t, vin(t)]),
      rail: ts.map((t) => [t, rail(t)]),
      reset: ts.map((t) => [t, 0]),
      clockAmp: ts.map((t) => [t, 0]),
    };
  }
  const clockAmp = (t) => (t <= POWER_UP.clockStart ? 0 : t >= POWER_UP.clockFull ? 1 : (t - POWER_UP.clockStart) / (POWER_UP.clockFull - POWER_UP.clockStart));
  return {
    vin: ts.map((t) => [t, ramp(t, POWER_UP.inRise, 5)]),
    rail: ts.map((t) => [t, ramp(t, POWER_UP.railRise, 3.3)]),
    reset: [[0, 0], [resetAt, 0], [resetAt, 3.3], [POWER_UP.window, 3.3]],
    clockAmp: ts.map((t) => [t, clockAmp(t)]),
  };
}

/** Is releasing reset at time t safe? It must wait for a valid rail and a running clock. */
export function resetVerdict(t) {
  if (t < railValidAt) return { ok: false, why: 'rail', margin: t - railValidAt };
  if (t < POWER_UP.clockFull) return { ok: false, why: 'clock', margin: t - POWER_UP.clockFull };
  return { ok: true, why: 'ok', margin: t - POWER_UP.clockFull };
}

/* ---------------------------------------------------------------- ISP: first contact with an ATmega328P */

export const SIGNATURE = [0x1e, 0x95, 0x0f];
export const PROG_ENABLE = [0xac, 0x53, 0x00, 0x00];

// The chip's CPU clock for each fuse setting the figure offers. 0 means no clock at all.
export const CHIP_CLOCKS = [
  { id: 'factory', label: 'Factory default, 1 MHz', fck: 1e6, note: 'Internal 8 MHz RC divided by 8 (CKDIV8 programmed).' },
  { id: 'rc8', label: 'Internal 8 MHz', fck: 8e6, note: 'Internal RC with CKDIV8 unprogrammed.' },
  { id: 'xtal16', label: '16 MHz crystal', fck: 16e6, note: 'Fuses set for the crystal, and it oscillates.' },
  { id: 'dead', label: 'Crystal fuses, no crystal', fck: 0, note: 'Fuses set for a crystal that is not running: there is no CPU clock.' },
];

// Programmer SCK settings on the drawn dial, in hertz.
export const SCK_OPTIONS = [50e3, 100e3, 200e3, 250e3, 500e3, 1e6, 2e6, 2.5e6, 4e6];

/** Datasheet rule: SCK high and low must each last more than 2 CPU cycles below 12 MHz, 3 at or above. */
export const minPhaseCycles = (fck) => (fck < 12e6 ? 2 : 3);

/** SCK must stay strictly below this frequency. */
export const maxSck = (fck) => (fck > 0 ? fck / (2 * minPhaseCycles(fck)) : 0);

/** CPU cycles in each SCK half-period. */
export const phaseCycles = (fck, fsck) => fck / (2 * fsck);

/** Does the chip answer the Programming Enable instruction (echo 0x53) at this SCK? */
export function ispAnswers(fck, fsck) {
  if (!(fck > 0)) return false;
  return phaseCycles(fck, fsck) > minPhaseCycles(fck) + 1e-9;
}

export const hex = (b) => `0x${b.toString(16).toUpperCase().padStart(2, '0')}`;

/* ---------------------------------------------------------------- the bring-up ladder on a drawn board */

// Parts on the illustrative ATmega328P board. `rail` marks parts on the 5 V rail.
export const PARTS = {
  J1: { name: 'J1, 5 V power header' },
  C1: { name: 'C1, decoupling capacitor' },
  U1: { name: 'U1, ATmega328P' },
  Y1: { name: 'Y1, 16 MHz crystal' },
  C2: { name: 'C2, crystal load capacitor' },
  C3: { name: 'C3, crystal load capacitor' },
  R1: { name: 'R1, reset pull-up' },
  SW1: { name: 'SW1, reset button' },
  J2: { name: 'J2, ISP header' },
  D1: { name: 'D1, LED' },
  R2: { name: 'R2, LED resistor' },
};

export const STEPS = [
  {
    name: 'Look',
    long: 'Visual inspection',
    parts: Object.keys(PARTS),
    ok: 'Every part is fitted and the right way round, pin 1 of U1 is at the notch, joints look shiny.',
  },
  {
    name: 'Ohms, power off',
    long: 'Resistance from the 5 V rail to ground, unpowered',
    parts: ['J1', 'C1', 'U1'],
    ok: '5 V rail to ground reads high, not near 0 Ω. No short.',
  },
  {
    name: 'Power, 50 mA limit',
    long: 'First power from a bench supply at 5 V with a 50 mA limit',
    parts: ['J1'],
    ok: '5.00 V at 3 mA: far below the 50 mA limit, and nothing gets warm.',
  },
  {
    name: 'Rail at the pins',
    long: 'The rail measured at the chip pins',
    parts: ['U1'],
    ok: 'VCC (pin 7) and AVCC (pin 20) read 5.0 V; GND (pins 8 and 22) read 0 V.',
  },
  {
    name: 'Reset and clock',
    long: 'Reset level and crystal oscillation',
    parts: ['R1', 'SW1', 'Y1', 'C2', 'C3'],
    ok: 'RESET idles high and goes low when SW1 is pressed. A low-capacitance probe shows 16 MHz on the crystal.',
  },
  {
    name: 'Read the ID',
    long: 'Read the device signature over the ISP header',
    parts: ['J2', 'U1'],
    ok: 'Programming Enable echoes 0x53, and the signature reads 0x1E 0x95 0x0F: an ATmega328P.',
  },
  {
    name: 'Hello world',
    long: 'Load a blink sketch',
    parts: ['D1', 'R2', 'U1'],
    ok: 'D1 blinks with a measured period of 1.000 s and the serial port prints "alive". The board is up.',
  },
];

export const SCENARIOS = [
  { id: 'healthy', culprit: null, failsAt: null },
  {
    id: 'led',
    culprit: 'D1',
    failsAt: 0,
    bad: 'D1 is the wrong way round: its cathode mark is at the wrong end of the silkscreen outline.',
    found: 'D1 was fitted backwards. Turn it round before anything is powered.',
  },
  {
    id: 'cap',
    culprit: 'C1',
    failsAt: 1,
    bad: '5 V rail to ground reads near 0 Ω. Stop: something shorts the rail. Nothing looked wrong in step 1.',
    found: 'C1 has failed short inside, so it looks normal. Lifting one end clears the short. Replace it.',
  },
  {
    id: 'xtal',
    culprit: 'Y1',
    failsAt: 4,
    bad: 'RESET is fine, but the crystal pins show a flat line: no oscillation.',
    found: 'One pin of Y1 is a cold joint: dull, and it never wetted the pad. Reflow it and the 16 MHz sine appears.',
  },
  {
    id: 'isp',
    culprit: 'J2',
    failsAt: 5,
    bad: 'The programmer gets no 0x53 echo: the chip is not answering. Power, reset and clock all passed.',
    found: 'J2 was laid out with MOSI and MISO swapped. Two cut traces and two wires fix this board; fix the layout for the next one.',
  },
];

/** Result of running step s on a scenario. */
export function runStep(scenario, s) {
  if (scenario.failsAt === s) return { ok: false, reading: scenario.bad };
  return { ok: true, reading: STEPS[s].ok };
}

/** The first step that fails, or null for a healthy board. */
export function firstFailure(scenario) {
  for (let s = 0; s < STEPS.length; s++) if (!runStep(scenario, s).ok) return s;
  return null;
}

/* ---------------------------------------------------------------- common assembly faults */

export const FAULTS = [
  {
    id: 'cold',
    name: 'Cold joint',
    what: 'Solder that never wetted the pad: dull, lumpy or cracked instead of shiny with a smooth, concave fillet.',
    sign: 'Intermittent: it changes when the board is tapped, flexed or warmed. A pin can read open on a continuity test.',
    caught: 'Step 1 under magnification, or a continuity check. Otherwise it can pass every step and fail later.',
  },
  {
    id: 'bridge',
    name: 'Solder bridge',
    what: 'Extra solder joining two neighbouring pins or pads.',
    sign: 'Two nets behave as one. Between a rail and ground it is a short: near 0 Ω.',
    caught: 'Step 1 if you can see it; step 2 (rail-to-ground resistance) if it shorts a rail.',
  },
  {
    id: 'tomb',
    name: 'Tombstoning',
    what: 'A small chip part stands up on one pad because the solder on its two pads did not melt and pull equally.',
    sign: 'One end is open: the resistor or capacitor is simply missing from the circuit.',
    caught: 'Step 1. It is easy to see from the side.',
  },
  {
    id: 'reversed',
    name: 'Reversed part',
    what: 'A diode, LED, electrolytic capacitor or IC fitted the wrong way round.',
    sign: 'No function, a hot part or a collapsing rail at power-up. Capacitors can fail violently.',
    caught: 'Step 1: compare every polarity mark and pin 1 with the silkscreen. This is the most destructive one to miss.',
  },
  {
    id: 'footprint',
    name: 'Wrong footprint',
    what: 'The copper pads do not match the part: wrong spacing, size or pin order.',
    sign: 'Pins that barely touch their pads, or a part that fits but has its pins on the wrong nets.',
    caught: 'Before ordering, by checking the land pattern against the datasheet; on the board, at step 1.',
  },
  {
    id: 'pullup',
    name: 'Missing pull-up',
    what: 'An open-drain line such as I²C needs a resistor to pull it high. Without one, nothing drives it high.',
    sign: 'The line never makes a clean high; the device does not respond. With a value too large, edges are slow.',
    caught: 'When each bus is brought up with a scope or logic analyzer on it, after hello world.',
  },
];
