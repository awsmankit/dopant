// Model for spi-mode0-timing: one 8-bit SPI transfer, MSB first, in any of the four modes of the
// ATmega328P datasheet Table 19-2 (CPOL sets SCLK's idle level; CPHA = 0 samples on the leading edge
// and sets up on the trailing edge, CPHA = 1 the reverse). Time is in half SCLK periods: CS falls at
// t = 0, the eight leading edges are at t = 1, 3, ..., 15, the trailing edges at 2, 4, ..., 16, and CS
// rises at t = 17.

export const MODES = [
  { mode: 0, cpol: 0, cpha: 0 },
  { mode: 1, cpol: 0, cpha: 1 },
  { mode: 2, cpol: 1, cpha: 0 },
  { mode: 3, cpol: 1, cpha: 1 },
];
export const CS_RISE = 17;
export const SCK_HZ = 8e6; // 16 MHz / 2, the Uno's fastest SPI clock

/** SCLK level at time t (half periods) for a mode. */
export function sclkAt(mode, t) {
  const { cpol } = MODES[mode];
  if (t < 1 || t >= 17) return cpol;
  const phase = Math.floor(t - 1) % 2; // 0 after a leading edge, 1 after a trailing edge
  return phase === 0 ? 1 - cpol : cpol;
}

/** Edge list [[t, level]] of SCLK. */
export function sclkEdges(mode) {
  const { cpol } = MODES[mode];
  const e = [[-Infinity, cpol]];
  for (let t = 1; t <= 16; t++) e.push([t, t % 2 === 1 ? 1 - cpol : cpol]);
  return e;
}

/** Rising (true) or falling (false) SCLK edge times on the clock of clockMode, t = 1..16. */
export function edgesOfDirection(clockMode, rising) {
  const out = [];
  for (let t = 1; t <= 16; t++) if ((sclkAt(clockMode, t + 0.5) === 1) === rising) out.push(t);
  return out;
}

/** Does a device in this mode sample on rising edges? (Mode 0 and 3: yes; 1 and 2: no.) */
export const sampleIsRising = (mode) => MODES[mode].cpol === MODES[mode].cpha;

/**
 * When a transmitter set to devMode changes its data, on the clock the controller makes in clockMode:
 * on its setup edges (the direction it does not sample on); with CPHA = 0 the first bit is already on
 * the line when CS falls.
 */
export function changeTimes(devMode, clockMode = devMode) {
  const setup = edgesOfDirection(clockMode, !sampleIsRising(devMode));
  return (MODES[devMode].cpha === 0 ? [0, ...setup] : setup).slice(0, 8);
}

/** When a receiver set to devMode samples, on the controller's clock. */
export const sampleTimes = (devMode, clockMode = devMode) => edgesOfDirection(clockMode, sampleIsRising(devMode)).slice(0, 8);

/** Data line cells: [{ t0, t1, bit, level }], MSB first; each bit lasts one clock period. */
export function dataCells(byte, devMode, clockMode = devMode) {
  const ch = changeTimes(devMode, clockMode);
  return ch.map((t0, i) => ({ t0, t1: i < 7 ? ch[i + 1] : t0 + 2, bit: 7 - i, level: (byte >> (7 - i)) & 1 }));
}

/**
 * What a receiver in rxMode reads from a transmitter in txMode, on the clock of clockMode: a bit, or
 * null when its sample edge falls exactly on a moment the transmitter changes the line (unreliable).
 */
export function receive(byte, txMode, rxMode, clockMode = txMode) {
  const cells = dataCells(byte, txMode, clockMode);
  const changes = new Set([...cells.map((c) => c.t0), cells[7].t1]);
  return sampleTimes(rxMode, clockMode).map((t) => {
    if (changes.has(t)) return null;
    const c = cells.find((x) => t > x.t0 && t < x.t1);
    return c ? c.level : null;
  });
}

export const bitsToByte = (bits) => (bits.length === 8 && !bits.some((b) => b === null) ? bits.reduce((a, b) => (a << 1) | b, 0) : null);
