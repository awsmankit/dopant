// Data and maths for the "How chips talk: UART, I²C and SPI" figures that live in this folder.
// The timing figures reused by the chapter (uart-frame-timing, i2c-write-read-timing, spi-mode0-timing,
// i2c-pullup-rise-plot) live in ../signals/ with their own models.
//
// Sources: ATmega328P datasheet DS40002061B sections 19 (SPI) and 20 (USART), NXP UM10204 Rev. 7.0,
// TMP117 datasheet. All numbers here are the chapter's.

// ---------------------------------------------------------------------------------------------------
// serial-bus-board-map: three buses on one board

export const BUSES = {
  uart: {
    name: 'UART',
    wires: 'TX and RX, crossed over, plus ground',
    clock: 'None. Both ends agree on a baud rate in advance.',
    devices: 'Two ends only (point to point)',
    duplex: 'Full duplex: each direction has its own wire',
    speed: '115 200 baud is common; the ATmega328P lists up to 1 Mbit/s at 16 MHz',
    ack: 'None, only parity and framing errors',
    goodFor: 'Consoles, GPS and radio modules',
    pointToPoint: true,
  },
  i2c: {
    name: 'I²C',
    wires: 'SDA and SCL, shared by every device, plus ground',
    clock: 'The controller drives SCL',
    devices: 'Many on one bus, each with its own 7-bit address',
    duplex: 'Half duplex: one data wire, one direction at a time',
    speed: '100 kHz, 400 kHz or 1 MHz',
    ack: 'The receiver acknowledges every byte',
    goodFor: 'Sensors, configuration, EEPROMs, power management',
  },
  spi: {
    name: 'SPI',
    wires: 'SCLK, MOSI and MISO shared, plus one chip select per device',
    clock: 'The controller drives SCLK',
    devices: 'One controller; a chip-select line picks the device',
    duplex: 'Full duplex: a byte goes out and a byte comes in at once',
    speed: 'Often several to tens of MHz (8 MHz on a 16 MHz Uno)',
    ack: 'None',
    goodFor: 'Flash, displays, fast ADCs and DACs',
  },
};

/** Signal pins the controller spends on a bus with n devices (ground not counted). */
export function controllerPins(bus, n) {
  if (bus === 'uart') return 2; // TX and RX; a second device needs a second UART
  if (bus === 'i2c') return 2; // SDA and SCL, however many devices
  if (bus === 'spi') return 3 + n; // SCLK, MOSI, MISO and one CS each
  throw new Error(`unknown bus ${bus}`);
}

// ---------------------------------------------------------------------------------------------------
// uart-baud-mismatch: a receiver set to the wrong baud rate

export const TX_BAUD = 9600;

/** Data bits of a byte as they go out on the wire, D0 (least significant) first. */
export const lsbFirst = (byte) => Array.from({ length: 8 }, (_, i) => (byte >> i) & 1);

/** One 8N1 frame as line levels, one per bit time: start 0, D0..D7, stop 1. */
export const frameLevels = (byte) => [0, ...lsbFirst(byte), 1];

/**
 * Line levels of a string sent as 8N1 frames, one entry per transmitter bit time, with `gap` idle
 * (high) bit times between frames. Slot 0 is the first start bit; the line idles high outside.
 */
export function streamLevels(text, gap = 1) {
  const out = [];
  [...text].forEach((ch, i) => {
    if (i > 0) for (let g = 0; g < gap; g++) out.push(1);
    out.push(...frameLevels(ch.charCodeAt(0) & 0xff));
  });
  return out;
}

/** Start times (in transmitter bit times) of each sent frame. */
export function frameStarts(text, gap = 1) {
  return [...text].map((_, i) => i * (10 + gap));
}

/** Line level at time t, in transmitter bit times. Idle (1) before slot 0 and after the last slot. */
export function levelAt(levels, t) {
  const k = Math.floor(t + 1e-9);
  return k < 0 || k >= levels.length ? 1 : levels[k];
}

/** First falling edge (1 -> 0) strictly after time t. Edges only happen on slot boundaries. */
export function nextFallingEdge(levels, t) {
  for (let k = Math.max(0, Math.floor(t + 1e-9) + 1); k < levels.length; k++) {
    const before = k === 0 ? 1 : levels[k - 1];
    if (before === 1 && levels[k] === 0) return k;
  }
  return null;
}

/**
 * A simplified receiver set to rxBaud listening to a stream sent at txBaud. Like the AVR USART it waits
 * for a falling edge, then samples the middle of each of its own bit times: start, D0..D7, stop. A high
 * start sample is a false start; a low stop sample is a framing error. After the stop sample it hunts
 * for the next falling edge. Times are in transmitter bit times.
 */
export function receiveStream(levels, rxBaud, txBaud = TX_BAUD) {
  const rxBit = txBaud / rxBaud; // one receiver bit, in transmitter bit times
  const frames = [];
  let t = -0.5; // listening from before the first start edge
  for (let guard = 0; guard < 64; guard++) {
    const start = nextFallingEdge(levels, t);
    if (start === null) break;
    const firstSample = start + 0.5 * rxBit;
    if (levelAt(levels, firstSample) === 1) {
      frames.push({ start, rxBit, samples: [{ t: firstSample, level: 1 }], falseStart: true });
      t = firstSample;
      continue;
    }
    const samples = Array.from({ length: 10 }, (_, k) => {
      const ts = start + (k + 0.5) * rxBit;
      return { t: ts, level: levelAt(levels, ts) };
    });
    const byte = samples.slice(1, 9).reduce((acc, s, i) => acc | (s.level << i), 0);
    frames.push({ start, rxBit, samples, byte, falseStart: false, framingError: samples[9].level !== 1 });
    t = samples[9].t;
  }
  return frames;
}

/** Percentage by which the receiver's rate differs from the transmitter's. */
export const baudError = (rxBaud, txBaud = TX_BAUD) => (rxBaud / txBaud - 1) * 100;

/**
 * ATmega328P baud generator in normal mode: baud = fosc / (16 (UBRR + 1)); double speed uses 8.
 * Returns the closest UBRR, the rate it gives and its error in percent.
 */
export function avrBaud(target, fosc = 16e6, doubleSpeed = false) {
  const div = doubleSpeed ? 8 : 16;
  const ubrr = Math.round(fosc / (div * target)) - 1;
  const actual = fosc / (div * (ubrr + 1));
  return { ubrr, actual, error: (actual / target - 1) * 100 };
}

export const hex = (b) => `0x${b.toString(16).toUpperCase().padStart(2, '0')}`;
export const printable = (b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : null);

// ---------------------------------------------------------------------------------------------------
// i2c-bus-who-answers: one shared bus, an address, and who pulls SDA low

export const I2C_TARGETS = [
  { id: 'tmp-a', name: 'Temp sensor', part: 'TMP117, ADD0 to ground', address: 0x48 },
  { id: 'tmp-b', name: 'Temp sensor', part: 'TMP117, ADD0 to V+', address: 0x49 },
  { id: 'mem', name: 'Memory', part: 'example address', address: 0x50 },
];

/** The first byte after START: the 7-bit address shifted left, with R/W (0 write, 1 read) as bit 0. */
export const addressByte = (addr7, rw) => ((addr7 & 0x7f) << 1) | (rw & 1);

/** The 9 bits the controller clocks out for an address, MSB first: A6..A0 then R/W. */
export const addressBits = (addr7, rw) => [...Array.from({ length: 7 }, (_, i) => (addr7 >> (6 - i)) & 1), rw & 1];

/** Addresses 0000 XXX and 1111 XXX are reserved (general call, 10-bit addressing and others). */
export const isReserved = (addr7) => (addr7 & 0x78) === 0 || (addr7 & 0x78) === 0x78;

/** Number of 7-bit addresses left for targets. */
export const USABLE_ADDRESSES = Array.from({ length: 128 }, (_, a) => a).filter((a) => !isReserved(a)).length;

/** Open-drain wired-AND: the line is high only if nobody pulls it low. */
export const wiredAnd = (pulls) => (pulls.some(Boolean) ? 0 : 1);

/** Which targets acknowledge an address, and the SDA level during the 9th clock. */
export function whoAnswers(addr7, targets = I2C_TARGETS) {
  const answering = targets.filter((t) => t.address === addr7).map((t) => t.id);
  const sda = wiredAnd(targets.map((t) => answering.includes(t.id)));
  return { answering, sda, ack: sda === 0 };
}

/** Time in milliseconds after `bits` transmitter bit times. */
export const bitsToMs = (bits, baud = TX_BAUD) => (bits * 1000) / baud;

/** Does the receiver print exactly what was sent? */
export function receivedOk(text, frames) {
  const good = frames.filter((f) => !f.falseStart);
  return good.length === text.length && good.every((f, i) => !f.framingError && f.byte === text.charCodeAt(i));
}
