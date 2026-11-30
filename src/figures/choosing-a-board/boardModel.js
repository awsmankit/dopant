// Data and maths for "Choosing a board". Every number comes from the source named beside it (all are
// listed in the chapter's front matter); boardModel.test.js checks the derived values by hand.

const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

// ---- The boards ------------------------------------------------------------------------------------
// size: board outline in mm (w across, h along the long side); extra: the ESP32 module's antenna
// overhang beyond the board edge.
export const BOARDS = {
  uno: {
    name: 'Arduino Uno R3',
    short: 'Uno',
    kind: 'mcu',
    chip: 'ATmega328P (Microchip)',
    cpu: '1 core, 8-bit AVR',
    clockMHz: 16,
    ram: 2 * KB,
    flash: 32 * KB,
    storage: '32 KB flash on the chip',
    logicV: 5,
    radio: 'none',
    languages: 'Arduino C++',
    extra: 'Most tutorials and shields are written for it.',
    size: { w: 53.4, h: 68.6 }, // Arduino tech-specs.yml
  },
  esp32: {
    name: 'ESP32-DevKitC V4',
    short: 'ESP32',
    kind: 'mcu',
    chip: 'ESP32 on an ESP32-WROOM-32E module (Espressif)',
    cpu: '2 cores, 32-bit Xtensa LX6',
    clockMHz: 240,
    ram: 520 * KB,
    flash: 4 * MB,
    storage: '4 MB flash in the module',
    logicV: 3.3,
    radio: 'Wi-Fi 802.11 b/g/n (2.4 GHz), Bluetooth 4.2 and Bluetooth LE',
    languages: 'Arduino C++, MicroPython, ESP-IDF (C)',
    extra: 'Built-in radio; deep sleep at 10 µA (chip only).',
    size: { w: 27.94, h: 48.26, extra: 6.04 }, // Espressif DevKitC V4 dimensions drawing
  },
  pico: {
    name: 'Raspberry Pi Pico',
    short: 'Pico',
    kind: 'mcu',
    chip: 'RP2040 (Raspberry Pi)',
    cpu: '2 cores, 32-bit Arm Cortex-M0+',
    clockMHz: 133,
    ram: 264 * KB,
    flash: 2 * MB,
    storage: '2 MB flash on the board',
    logicV: 3.3,
    radio: 'none (Pico W: Wi-Fi 802.11n 2.4 GHz, Bluetooth 5.2)',
    languages: 'MicroPython, C/C++ SDK, Arduino C++',
    extra: '8 PIO state machines: tiny processors that only move pins, timed to the clock.',
    size: { w: 21, h: 51 }, // Pico datasheet
  },
  pico2: {
    name: 'Raspberry Pi Pico 2',
    short: 'Pico 2',
    kind: 'mcu',
    chip: 'RP2350 (Raspberry Pi)',
    cpu: '2 cores, Arm Cortex-M33 or Hazard3 RISC-V',
    clockMHz: 150,
    ram: 520 * KB,
    flash: 4 * MB,
    storage: '4 MB flash on the board',
    logicV: 3.3,
    radio: 'none (Pico 2 W: Wi-Fi 802.11n 2.4 GHz, Bluetooth 5.2)',
    languages: 'MicroPython, C/C++ SDK, Arduino C++',
    extra: '12 PIO state machines. Digital pins take 5 V while the board is powered.',
    size: { w: 21, h: 51 }, // Pico 2 datasheet
  },
  pi4: {
    name: 'Raspberry Pi 4 Model B',
    short: 'Pi 4',
    kind: 'sbc',
    chip: 'BCM2711 (Broadcom)',
    cpu: '4 cores, 64-bit Arm Cortex-A72',
    clockMHz: 1800,
    ram: 1 * GB,
    ramText: '1 GB to 8 GB',
    flash: null,
    storage: 'microSD card (the operating system lives here)',
    logicV: 3.3,
    radio: 'Wi-Fi 802.11ac (2.4 and 5 GHz), Bluetooth 5.0',
    languages: 'Python and anything else Linux runs',
    extra: 'Runs Linux; about 0.6 A at idle.',
    size: { w: 56, h: 85 }, // Raspberry Pi 4 mechanical drawing
  },
  pi5: {
    name: 'Raspberry Pi 5',
    short: 'Pi 5',
    kind: 'sbc',
    chip: 'BCM2712 (Broadcom)',
    cpu: '4 cores, 64-bit Arm Cortex-A76',
    clockMHz: 2400,
    ram: 1 * GB,
    ramText: '1 GB to 16 GB',
    flash: null,
    storage: 'microSD card (the operating system lives here)',
    logicV: 3.3,
    radio: 'Wi-Fi 802.11ac (2.4 and 5 GHz), Bluetooth 5.0',
    languages: 'Python and anything else Linux runs',
    extra: 'Runs Linux; two camera or display connectors.',
    size: { w: 56, h: 85 }, // Raspberry Pi 5 mechanical drawing
  },
};

/** The four outlines in the line-up, each with the variant that shares its outline. */
export const LINEUP = [
  { id: 'uno', variants: ['uno'] },
  { id: 'esp32', variants: ['esp32'] },
  { id: 'pico', variants: ['pico', 'pico2'] },
  { id: 'pi', variants: ['pi4', 'pi5'] },
];

export function formatBytes(b) {
  if (b >= GB) return `${b / GB} GB`;
  if (b >= MB) return `${b / MB} MB`;
  return `${b / KB} KB`;
}

/** Position of a value on a log axis between lo and hi, as 0..1. */
export function logPos(v, lo, hi) {
  return (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
}

export function ratio(a, b) {
  return a / b;
}

// ---- Starting up ------------------------------------------------------------------------------------
// The Uno's fuses (boards.txt low fuse 0xFF) pick "crystal oscillator, slowly rising power": a start-up
// of 16K clock cycles plus 14 cycles plus 65 ms (ATmega328P datasheet Table 9-4, VCC = 5 V). Optiboot
// skips itself after a power-on reset, so the sketch starts straight away.
export function unoStartMs(clockHz = 16e6) {
  return 65 + ((16 * 1024 + 14) / clockHz) * 1000;
}

// Stages of a Raspberry Pi boot, in order. No times: Raspberry Pi does not publish a boot time, and it
// depends on the card, the OS image and what starts with it.
export const PI_BOOT = ['Firmware checks the hardware', 'Linux kernel loads from the SD card', 'System services start', 'Your Python program runs'];

// ---- Logic levels ------------------------------------------------------------------------------------
// vil: highest voltage still read as LOW; vih: lowest voltage read as HIGH; vmax: highest input the
// datasheet allows in operation (its VIH maximum).
export const INPUTS = {
  esp32: { name: 'ESP32', vil: 0.25 * 3.3, vih: 0.75 * 3.3, vmax: 3.3 + 0.3, src: 'ESP32 datasheet Table 5-3: VIH 0.75 × VDD to VDD + 0.3 V' },
  pico: { name: 'Pico (RP2040)', vil: 0.8, vih: 2.0, vmax: 3.3 + 0.3, src: 'RP2040 datasheet Table 646: VIH 2 V to IOVDD + 0.3 V' },
  pico2: { name: 'Pico 2 (RP2350)', vil: 0.8, vih: 2.0, vmax: 5.5, src: 'RP2350 datasheet: fault-tolerant pins take up to 5.5 V while IOVDD is at 3.3 V; ADC pins do not', note: 'Only while the Pico 2 is powered, and not on the ADC pins GP26 to GP28.' },
  pi5: { name: 'Pi 5', vil: 0.8, vih: 2.0, vmax: 3.3, src: 'Raspberry Pi GPIO documentation (RP1): VIH 2.0 V to 3.3 V' },
};
// The Uno's ATmega328P at VCC = 5 V: VIL ≤ 0.3 VCC, VIH ≥ 0.6 VCC (datasheet Table 30-1).
export const UNO_INPUT = { name: 'Uno', vil: 0.3 * 5, vih: 0.6 * 5, vmax: 5 + 0.5, src: 'ATmega328P datasheet: VIH 0.6 VCC' };

export function dividerOut(vin, r1, r2) {
  return (vin * r2) / (r1 + r2);
}

/** 'low' | 'unsure' | 'high' | 'over' for a voltage at an input. */
export function classify(v, input) {
  if (v > input.vmax + 1e-9) return 'over';
  if (v >= input.vih - 1e-9) return 'high';
  if (v <= input.vil + 1e-9) return 'low';
  return 'unsure';
}

export const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
/** E12 values from 1 kΩ to 82 kΩ, in ohms. */
export const E12_RANGE = [...E12.map((v) => v * 1e3), ...E12.map((v) => v * 1e4)].map((v) => Math.round(v));

export function formatOhms(r) {
  return r >= 1000 ? `${+(r / 1000).toFixed(1)} kΩ` : `${r} Ω`;
}

// ---- Pin current ------------------------------------------------------------------------------------
// Per board: the per-pin figure the maker gives and the limit for all pins together, in mA.
export const PIN_LIMITS = {
  uno: { v: 5, pin: 20, pinShort: '20 mA per pin', pinText: '20 mA per pin (recommended; 40 mA absolute maximum)', total: null, totalText: 'each group of pins has a total of 100 to 150 mA' },
  esp32: { v: 3.3, pin: 40, pinShort: 'about 40 mA per pin', pinText: 'about 40 mA per pin (typical, at the strongest drive setting)', total: 1200, totalText: '1200 mA absolute maximum for all pins' },
  pico: { v: 3.3, pin: 12, pinShort: '12 mA per pin', pinText: '12 mA per pin at the strongest setting (4 mA by default)', total: 50, totalText: '50 mA for all pins together' },
  pi5: { v: 3.3, pin: 50, pinShort: '50 mA for all pins together', pinText: 'no per-pin figure published', total: 50, totalText: '50 mA for all pins together' },
};

// A red LED is taken as 2.0 V (the course's diodes chapter), in series with 330 Ω. The TT gear motor
// figures are Adafruit's bench measurements (product 3777): 150 mA running free, 1.1 A stalled at 3 V,
// and a motor draws its stall current for an instant every time it starts.
export const LED = { vf: 2.0, r: 330 };
export function ledCurrent(vSupply, vf = LED.vf, r = LED.r) {
  return Math.max(0, ((vSupply - vf) / r) * 1000);
}

export const LOADS = {
  led: { name: 'LED + 330 Ω', short: 'LED' },
  motorRun: { name: 'TT motor, spinning', short: 'Motor running', mA: 150 },
  motorStart: { name: 'TT motor, starting', short: 'Motor starting', mA: 1100 },
  driver: { name: 'Motor through a MOSFET driver', short: 'Via a driver', mA: 0 },
};

/** Current the pin would have to supply for a load on a given board, in mA. */
export function loadCurrent(load, board) {
  if (load === 'led') return ledCurrent(PIN_LIMITS[board].v);
  return LOADS[load].mA;
}

/** 'ok' when the current is within the per-pin figure, 'bad' otherwise. */
export function pinVerdict(mA, board) {
  return mA <= PIN_LIMITS[board].pin ? 'ok' : 'bad';
}

// ---- Choosing ----------------------------------------------------------------------------------------
export const NEEDS = [
  { id: 'radio', label: 'Wi-Fi or Bluetooth' },
  { id: 'linux', label: 'Camera, screen or Linux' },
  { id: 'battery', label: 'Months on a battery' },
  { id: 'timing', label: 'Exact pin timing' },
  { id: 'five', label: '5 V sensors and shields' },
  { id: 'python', label: 'Code in Python' },
];

export const PICK_BOARDS = ['uno', 'esp32', 'pico', 'pi5'];
export const PICK_NAMES = { uno: 'Arduino Uno', esp32: 'ESP32', pico: 'Pico / Pico 2', pi5: 'Raspberry Pi 5' };

// yes / maybe / no, with the one-line reason.
export const FIT = {
  uno: {
    radio: ['no', 'No radio on the board.'],
    linux: ['no', '2 KB of RAM: no operating system, no camera.'],
    battery: ['maybe', 'The chip can sleep on microamps, but the board’s USB chip, regulator and power LED stay on.'],
    timing: ['yes', 'One program on bare metal: nothing else interrupts it.'],
    five: ['yes', 'It is a 5 V board.'],
    python: ['no', 'Arduino C++; MicroPython has no version for its chip.'],
  },
  esp32: {
    radio: ['yes', 'Wi-Fi and Bluetooth built in.'],
    linux: ['no', 'No operating system to run Linux programs.'],
    battery: ['yes', 'Deep sleep at 10 µA (chip; the dev board adds its own parts).'],
    timing: ['yes', 'Microcontroller: your code runs directly on the chip.'],
    five: ['maybe', '3.3 V pins: needs a divider or level shifter.'],
    python: ['yes', 'MicroPython runs on it.'],
  },
  pico: {
    radio: ['maybe', 'Only the W versions (Pico W, Pico 2 W).'],
    linux: ['no', 'No operating system to run Linux programs.'],
    battery: ['yes', 'Whole board at 0.8 mA in dormant mode.'],
    timing: ['yes', 'PIO state machines time pins to the clock cycle.'],
    five: ['maybe', 'Pico: level shifter. Pico 2: digital pins take 5 V while powered.'],
    python: ['yes', 'MicroPython runs on it.'],
  },
  pi5: {
    radio: ['yes', 'Wi-Fi and Bluetooth built in.'],
    linux: ['yes', 'A full Linux computer with camera and display connectors.'],
    battery: ['no', 'About 0.8 A running, and 1 W to 1.4 W even when shut down.'],
    timing: ['maybe', 'Linux decides when your program runs, so it can pause unpredictably.'],
    five: ['maybe', '3.3 V pins, not 5 V tolerant: needs a level shifter.'],
    python: ['yes', 'Full Python comes with Raspberry Pi OS.'],
  },
};

const RANK = { yes: 0, maybe: 1, no: 2 };

/** Overall fit of a board for a set of needs: the worst single verdict, plus the reasons behind it. */
export function fitFor(board, needs) {
  let worst = 'yes';
  const reasons = [];
  for (const n of needs) {
    const [v, why] = FIT[board][n];
    if (RANK[v] > RANK[worst]) worst = v;
    reasons.push({ need: n, v, why });
  }
  return { verdict: worst, reasons };
}
