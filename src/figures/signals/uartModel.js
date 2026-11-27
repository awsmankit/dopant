// Model for uart-frame-timing: one 8N1 UART frame (ATmega328P USART, datasheet Section 20.4: start bit
// low, data LSB first, stop bit high, idle high) and a simplified receiver that samples the middle of
// each bit, timed from the falling start edge with its own clock.

export const BAUD = 9600;
export const bitTime = (baud = BAUD) => 1 / baud;
export const FRAME_BITS = 10; // 1 start + 8 data + 1 stop

/** Data bits of a byte in the order they go out on the wire: D0 (LSB) first. */
export const lsbFirst = (byte) => Array.from({ length: 8 }, (_, i) => (byte >> i) & 1);

/** Line levels of the whole frame, one per bit time: start 0, D0..D7, stop 1. */
export const frameLevels = (byte) => [0, ...lsbFirst(byte), 1];

/** Times (s) where the line changes level, the falling start edge at t = 0 included. */
export function edgeTimes(byte, baud = BAUD) {
  const lv = [1, ...frameLevels(byte), 1]; // idle before and after
  const out = [];
  for (let k = 1; k < lv.length; k++) if (lv[k] !== lv[k - 1]) out.push((k - 1) * bitTime(baud));
  return out;
}

/** Line level at time t (s) for a frame starting at t = 0, idle high outside it. */
export function levelAt(byte, t, baud = BAUD) {
  const k = Math.floor(t / bitTime(baud));
  if (k < 0 || k >= FRAME_BITS) return 1;
  return frameLevels(byte)[k];
}

/**
 * Sample instants of a receiver whose clock runs fast by the fraction err (err = 0.02 means its bit
 * time is 2 % short). It samples bit k at (k + 0.5) receiver bit times after the start edge.
 */
export const sampleTimes = (err = 0, baud = BAUD) =>
  Array.from({ length: FRAME_BITS }, (_, k) => ((k + 0.5) * bitTime(baud)) / (1 + err));

/** What that receiver reads: the data byte and whether the stop bit was seen high. */
export function receive(byte, err = 0, baud = BAUD) {
  const bits = sampleTimes(err, baud).map((t) => levelAt(byte, t, baud));
  const data = bits.slice(1, 9).reduce((acc, b, i) => acc | (b << i), 0);
  return { bits, byte: data, framingError: bits[9] !== 1, startOk: bits[0] === 0 };
}

/**
 * Largest clock error before the stop-bit sample (9.5 bit times after the start edge) leaves its bit:
 * 0.5 / 9.5 = 5.3 % in the chapter's simplified estimate.
 */
export const SIMPLE_ERROR_LIMIT = 0.5 / 9.5;

export const hex = (b) => `0x${b.toString(16).toUpperCase().padStart(2, '0')}`;
export const printable = (b) => (b >= 0x20 && b < 0x7f ? `'${String.fromCharCode(b)}'` : 'not printable');
export const binary = (b) => b.toString(2).padStart(8, '0');
