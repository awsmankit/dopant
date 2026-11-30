// Numbers and small models for "Microcontrollers: programming a real chip (Arduino)".
// Every constant comes from the chapter's sources (Uno tech-specs.yml, boards.txt, wiring.c and the
// ATmega328P datasheet DS40002061B); the tests check them against the values printed in the chapter.

export const UNO = {
  clockHz: 16e6, // tech-specs.yml, boards.txt f_cpu=16000000L
  vcc: 5, // I/O voltage
  flashBytes: 32 * 1024,
  sketchMaxBytes: 32256, // boards.txt upload.maximum_size
  sramBytes: 2 * 1024,
  eepromBytes: 1024,
  pinRecommendedA: 0.02, // tech-specs.yml "DC Current per I/O Pin: 20 mA"
  pinAbsMaxA: 0.04, // datasheet absolute maximum rating: a stress limit, not a design value
  pullupMinOhm: 20e3, // datasheet RPU
  pullupMaxOhm: 50e3,
  inputVoltage: '7 to 12 V', // tech-specs.yml, nominal
  boardMm: { length: 68.6, width: 53.4 },
};

export const cycleNs = (hz = UNO.clockHz) => 1e9 / hz;
export const bootloaderBytes = () => UNO.flashBytes - UNO.sketchMaxBytes;
export const cyclesIn = (ms, hz = UNO.clockHz) => Math.round((ms / 1000) * hz);
/** millis() is an unsigned 32-bit count of milliseconds: it wraps after 2^32 ms. */
export const millisWrapDays = () => 2 ** 32 / 1000 / 86400;
/** Elapsed time the way the sketch computes it: unsigned 32-bit subtraction. */
export const elapsed32 = (now, last) => (now - last + 2 ** 32) % 2 ** 32;

// ---------------------------------------------------------------- the board, part by part

// Positions are in millimetres from the board's top-left corner (USB at the left), matching the Fritzing
// artwork the figure draws. Centres agree with Arduino's own board file (UNO-TH_Rev3e.brd, A000066 CAD
// files); boxes cover each part as drawn. A part can have several areas (the two regulators sit apart).
// The USB socket and power jack overhang the left edge, so their x is negative.
export const BOARD_PARTS = [
  { id: 'usb', name: 'USB-B connector', areas: [{ x: -6.3, y: 9.5, w: 15.7, h: 11.5 }], does: 'Power (5 V) from the computer, and the link that uploads sketches and carries Serial messages.' },
  { id: 'jack', name: 'Power jack', areas: [{ x: -1.7, y: 41.0, w: 13.6, h: 8.7 }], does: `Barrel plug for an external supply, ${UNO.inputVoltage} nominal. Use it when there is no USB.` },
  { id: 'reg', name: 'Voltage regulators', areas: [{ x: 4.0, y: 32.5, w: 7.2, h: 6.9 }, { x: 20.6, y: 36.6, w: 2.8, h: 3.0 }], does: 'Turn the jack supply into the 5 V rail (the larger one, NCP1117), and 5 V into the 3.3 V rail (the small LP2985).' },
  { id: 'u2', name: 'USB-serial chip (ATmega16U2)', areas: [{ x: 17.4, y: 16.2, w: 5.0, h: 5.0 }], does: 'A second small microcontroller that turns USB into a serial link to the main chip on pins 0 and 1.' },
  { id: 'reset', name: 'Reset button', areas: [{ x: 1.4, y: 0.3, w: 9.2, h: 5.7 }], does: 'Restarts the main chip: the bootloader runs, then setup() runs again from the top.' },
  { id: 'led', name: 'Pin 13 LED ("L")', areas: [{ x: 24.6, y: 10.6, w: 4.8, h: 2.8 }], does: 'An LED wired to pin 13 (PB5), so a sketch can blink something with no wiring at all.' },
  { id: 'clock', name: '16 MHz resonator', areas: [{ x: 39.7, y: 27.8, w: 3.2, h: 1.3 }], does: 'Sets the main chip\'s clock: 16 million cycles a second, 62.5 ns per cycle.' },
  { id: 'mcu', name: 'ATmega328P', areas: [{ x: 27.8, y: 33.0, w: 37.1, h: 7.9 }], does: 'The microcontroller that runs your sketch: 16 MHz, 32 KB flash, 2 KB SRAM, 1 KB EEPROM.' },
  { id: 'icsp', name: 'ICSP header', areas: [{ x: 60.3, y: 21.5, w: 7.2, h: 7.8 }], does: 'The chip\'s own programming port. A programmer here writes flash directly, without the bootloader.' },
  { id: 'digital', name: 'Digital pins 0 to 13', areas: [{ x: 27.9, y: 0.9, w: 37.0, h: 8.6 }], does: '14 digital inputs and outputs. Pins 3, 5, 6, 9, 10 and 11 can also do PWM. Keep each under 20 mA.' },
  { id: 'power', name: 'Power pins', areas: [{ x: 29.1, y: 44.8, w: 18.0, h: 7.5 }], does: 'Outputs of 5 V and 3.3 V, the GND pins, and VIN (the jack voltage) for wiring circuits to the board.' },
  { id: 'analog', name: 'Analog inputs A0 to A5', areas: [{ x: 49.3, y: 44.8, w: 15.7, h: 7.5 }], does: 'Six inputs to the 10-bit ADC. They also work as ordinary digital pins.' },
];

// ---------------------------------------------------------------- LED on a pin

export const LED_VF = 2.0; // the chapter's assumed red LED forward voltage, about 2 V at 10 mA
export const LED_RESISTORS = [68, 82, 100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000]; // E12

/** Current through a series resistor and LED from a 5 V pin, ignoring the pin's own small resistance. */
export function ledCurrent(rOhm, vf = LED_VF, v = UNO.vcc) {
  return (v - vf) / rOhm;
}

/** 'ok' at or under the recommended 20 mA, 'over' up to the 40 mA absolute maximum, 'damage' above. */
export function pinCurrentZone(amps) {
  if (amps <= UNO.pinRecommendedA + 1e-12) return 'ok';
  if (amps <= UNO.pinAbsMaxA + 1e-12) return 'over';
  return 'damage';
}

// ---------------------------------------------------------------- button wiring

export const SOCKETS = ['5V', 'GND', 'D2'];

/**
 * What digitalRead(2) returns for a button whose two legs are wired to sockets a and b.
 * Returns { read: 'HIGH' | 'LOW' | 'random' | 'short', tone: 'ok' | 'bad' | 'warn', text }.
 */
export function buttonReading({ a, b, pullup, pressed }) {
  const legs = [a, b];
  const complete = a && b;
  const idle = pullup ? 'HIGH' : 'random';
  if (complete && legs.includes('5V') && legs.includes('GND')) {
    return pressed
      ? { read: 'short', tone: 'bad', text: 'Pressing the button joins 5 V straight to GND: a short circuit across the supply. Never wire a button like this.' }
      : { read: idle, tone: 'bad', text: 'Nothing reaches pin 2, and pressing the button will short 5 V to GND.' };
  }
  if (!complete || !legs.includes('D2') || a === b) {
    return { read: idle, tone: 'warn', text: pullup ? 'The button is not in a complete circuit with pin 2 yet. The pull-up holds the pin HIGH.' : 'The button is not in a complete circuit with pin 2, so the pin connects to nothing: it floats and reads at random.' };
  }
  const other = a === 'D2' ? b : a;
  if (other === 'GND') {
    if (pressed) return { read: 'LOW', tone: 'ok', text: pullup ? 'Pressed: the button pulls pin 2 to ground. About 0.10 to 0.25 mA flows through the pull-up.' : 'Pressed: the button pulls pin 2 to ground.' };
    return pullup
      ? { read: 'HIGH', tone: 'ok', text: 'Released: the internal pull-up (20 to 50 kΩ) holds pin 2 at 5 V. Pressed will read LOW: active low.' }
      : { read: 'random', tone: 'bad', text: 'Released, the pin is connected to nothing: it floats and picks up noise. Turn on the pull-up.' };
  }
  // other === '5V'
  if (pressed) return { read: 'HIGH', tone: 'warn', text: 'Pressed: the button connects pin 2 to 5 V.' };
  return pullup
    ? { read: 'HIGH', tone: 'bad', text: 'The pull-up already holds the pin HIGH, so pressing changes nothing. Wire the button to GND instead.' }
    : { read: 'random', tone: 'bad', text: 'Released, the pin floats. A button to 5 V needs a pull-down resistor to GND.' };
}

/** Pull-up current when the button shorts the pin to ground, for the two datasheet limits. */
export function pullupCurrentRange(v = UNO.vcc) {
  return { minA: v / UNO.pullupMaxOhm, maxA: v / UNO.pullupMinOhm };
}

// ---------------------------------------------------------------- the blink sketch, step by step

export const BLINK_CODE = [
  'void setup() {',
  '  pinMode(13, OUTPUT);',
  '}',
  '',
  'void loop() {',
  '  digitalWrite(13, HIGH);',
  '  delay(500);',
  '  digitalWrite(13, LOW);',
  '  delay(500);',
  '}',
];
export const BLINK_HALF_MS = 500;

/**
 * The steps of the blink sketch from reset, for `passes` passes of loop(). Each step is the code line
 * running, the time span it covers (writes take microseconds, so they are instants here) and the pin
 * level after it.
 */
export function blinkSteps(passes = 3) {
  const steps = [{ line: 1, t0: 0, t1: 0, level: 0, pass: 0, caption: 'Reset. setup() runs once: pin 13 becomes an output (still LOW).' }];
  for (let p = 0; p < passes; p++) {
    const t = p * 2 * BLINK_HALF_MS;
    const n = p + 1;
    steps.push(
      { line: 5, t0: t, t1: t, level: 1, pass: n, caption: `loop() pass ${n}: digitalWrite sets pin 13 HIGH (5 V) at ${t} ms.` },
      { line: 6, t0: t, t1: t + BLINK_HALF_MS, level: 1, pass: n, caption: `delay(500): the CPU waits 500 ms. The pin stays HIGH.` },
      { line: 7, t0: t + BLINK_HALF_MS, t1: t + BLINK_HALF_MS, level: 0, pass: n, caption: `digitalWrite sets pin 13 LOW (0 V) at ${t + BLINK_HALF_MS} ms.` },
      { line: 8, t0: t + BLINK_HALF_MS, t1: t + 2 * BLINK_HALF_MS, level: 0, pass: n, caption: `delay(500) again. At the closing brace, loop() ends and is called again.` },
    );
  }
  return steps;
}

/** Pin 13 level at time t (ms) once loop() is running: HIGH for the first half of every 1000 ms. */
export function blinkLevel(tMs) {
  return tMs >= 0 && tMs % (2 * BLINK_HALF_MS) < BLINK_HALF_MS ? 1 : 0;
}

/**
 * The step to show when the learner drags the time cursor to tMs. Close to an edge (within snapMs)
 * it snaps to the digitalWrite that makes the edge; otherwise it is the delay that is running.
 */
export function stepAtTime(steps, tMs, snapMs = 40) {
  for (let i = steps.length - 1; i >= 1; i--) {
    const s = steps[i];
    if (s.t0 === s.t1 && Math.abs(tMs - s.t0) <= snapMs) return i;
  }
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i];
    if (s.t1 > s.t0 && tMs >= s.t0 && tMs < s.t1) return i;
  }
  return steps.length - 1;
}

// ---------------------------------------------------------------- delay() against millis()

export const TIMELINE_MS = 3000;
export const DELAY_READS = [0, 1000, 2000, 3000]; // digitalRead(2) at the top of each loop() pass

/**
 * When does each sketch notice a press that starts at `start` ms and lasts `len` ms?
 * The delay() sketch reads the button once per 1000 ms pass; the millis() sketch reads it on every
 * pass of loop(), which is assumed to take well under 1 ms.
 */
export function noticePress(start, len) {
  const end = start + len;
  const r = DELAY_READS.find((t) => t >= start && t <= end);
  const blocking = r === undefined ? { noticed: false } : { noticed: true, at: r, waitMs: r - start };
  return { blocking, millis: { noticed: true, at: start, waitMs: 0 } };
}

// ---------------------------------------------------------------- formatting

export const fmtMa = (a) => `${(a * 1000).toFixed(1)} mA`;
export const fmtOhm = (r) => (r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`);
