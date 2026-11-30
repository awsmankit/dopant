// Pure data and maths for the "Memory cells" figures. Every number is from the chapter text or its
// sources (Michigan State ECE 410 notes, Micron 16Gb DDR4 datasheet); see memoryModel.test.js.

// ---------- Kinds of memory (memory-power-off) ----------

export const KINDS = [
  { id: 'reg', name: 'Register', holds: 'a flip-flop: a loop of gates', perBit: 'many transistors', volatile: true, refresh: false, use: 'values the logic is using right now', write: 'ram' },
  { id: 'sram', name: 'SRAM', holds: 'two inverters holding each other', perBit: '6 transistors', volatile: true, refresh: false, use: 'caches and on-chip buffers', write: 'ram' },
  { id: 'dram', name: 'DRAM', holds: 'charge on a tiny capacitor', perBit: '1 transistor + 1 capacitor', volatile: true, refresh: true, use: 'main memory', write: 'ram' },
  { id: 'rom', name: 'ROM', holds: 'a transistor that is there or not', perBit: '0 or 1 transistor', volatile: false, refresh: false, use: 'boot code, fixed tables', write: 'none' },
  { id: 'flash', name: 'Flash', holds: 'charge trapped inside a transistor', perBit: '1 transistor per cell', volatile: false, refresh: false, use: 'firmware, SSDs, memory cards', write: 'flash' },
];

/** Contents after power is removed: volatile kinds lose every bit (null = unknown). */
export function afterPowerLoss(kind, bits) {
  return kind.volatile ? bits.map(() => null) : bits.slice();
}

/**
 * Clicking bit i of a memory. Returns { bits, note }. RAM kinds write the opposite value; ROM refuses;
 * flash can only program a 1 to 0, and a 0 goes back to 1 only by erasing the whole block.
 */
export function clickBit(kind, bits, i, powered) {
  if (!powered) return { bits, note: 'No power: nothing can be written.' };
  if (kind.write === 'none') return { bits, note: 'ROM is fixed when the chip is made. It can only be read.' };
  if (kind.write === 'flash') {
    if (bits[i] === 0) return { bits, note: 'Flash cannot turn one 0 back into 1. Erase the whole block (all bits become 1), then program again.' };
    const next = bits.slice();
    next[i] = 0;
    return { bits: next, note: 'Programmed: a 1 became 0.' };
  }
  const next = bits.slice();
  next[i] = next[i] === 1 ? 0 : 1;
  return { bits: next, note: null };
}

export const eraseBlock = (bits) => bits.map(() => 1);

// ---------- Addresses, rows and columns (memory-array-structure) ----------

/** Number of address bits for a memory of `depth` words: ceil(log2 depth). */
export const addressBits = (depth) => Math.ceil(Math.log2(depth));

/** Split an address into its row part (high bits) and column part (low `colBits` bits). */
export function splitAddress(address, colBits) {
  return { row: address >> colBits, col: address & ((1 << colBits) - 1) };
}

export const joinAddress = (row, col, colBits) => (row << colBits) | col;

/** The address as a string of `n` binary digits, most significant first. */
export const toBinary = (value, n) => value.toString(2).padStart(n, '0');

/** Capacity in bits = banks × rows × columns × width. */
export const capacityBits = ({ banks = 1, rowBits, colBits, width }) => banks * 2 ** rowBits * 2 ** colBits * width;

// The 4 × 4 array in the figure: 16 one-bit words. An arbitrary fixed pattern.
export const ARRAY_DATA = [
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [1, 1, 0, 1],
  [0, 0, 1, 0],
];

// ---------- The 6T SRAM cell (sram-6t-cell) ----------

/**
 * One step of the 6T cell. state: { q: 0 | 1 | null }. inputs: { power, wl, driver } where driver is
 * 'read' (bit lines precharged high and left floating), 'w1' or 'w0' (write drivers force BL and BLB).
 * Returns the new q and what every part is doing.
 */
export function sramCell(q, { power, wl, driver }) {
  if (!power) {
    return { q: null, qb: null, on: { p1: false, n1: false, p2: false, n2: false, a1: false, a2: false }, bl: null, blb: null, mode: 'off', sense: null };
  }
  let next = q;
  let mode = 'hold';
  if (wl && (driver === 'w1' || driver === 'w0')) {
    next = driver === 'w1' ? 1 : 0;
    mode = 'write';
  } else if (wl) {
    mode = 'read';
  }
  const qb = next === null ? null : 1 - next;
  // Inverter 1 drives Q from input QB; inverter 2 drives QB from input Q.
  const on = {
    p1: qb === 0, // pull-up of Q conducts when its gate (QB) is 0
    n1: qb === 1, // pull-down of Q
    p2: next === 0, // pull-up of QB
    n2: next === 1, // pull-down of QB
    a1: wl, // access transistors follow the word line
    a2: wl,
  };
  let bl = 'high';
  let blb = 'high';
  if (driver === 'w1') blb = 'low';
  if (driver === 'w0') bl = 'low';
  if (mode === 'read' && next !== null) {
    // the side that stores 0 pulls its precharged bit line down a little
    if (next === 0) bl = 'dip';
    else blb = 'dip';
  }
  const sense = mode === 'read' && next !== null ? next : null;
  return { q: next, qb, on, bl, blb, mode, sense };
}

// ---------- DRAM: leakage and refresh (dram-leak-refresh) ----------

// The lecture-notes example: leakage 1 nA, Cs = 50 fF, tolerable droop 1 V -> 50 µs.
export const LEAK = { cFf: 50, iNa: 1, dropV: 1 };

/** Hold time in µs: t = C × ΔV / I, with C in fF and I in nA (fF·V/nA = µs). */
export const holdTimeUs = (cFf, dropV, iNa) => (cFf * dropV) / iNa;

/** Voltage lost (V) after t µs at a constant leakage current: ΔV = I × t / C. */
export const dropAfter = (tUs, iNa, cFf) => (iNa * tUs) / cFf;

/**
 * The cell's voltage drop over time when a refresh rewrites it every `intervalUs`. Returns the
 * polyline points [[t, drop]], the time the bit is lost (or null) and whether it survived.
 */
export function refreshTrace({ intervalUs, iNa, cFf = LEAK.cFf, dropV = LEAK.dropV, tMax = 200 }) {
  const hold = holdTimeUs(cFf, dropV, iNa);
  if (intervalUs > hold) {
    const pts = [[0, 0], [hold, dropV]];
    return { pts, lostAt: hold, survived: false, hold };
  }
  const pts = [[0, 0]];
  for (let t0 = 0; t0 < tMax; t0 += intervalUs) {
    const t1 = Math.min(t0 + intervalUs, tMax);
    pts.push([t1, dropAfter(t1 - t0, iNa, cFf)]);
    if (t1 < tMax) pts.push([t1, 0]);
  }
  return { pts, lostAt: null, survived: true, hold };
}

// DDR4 refresh (Micron 16Gb DDR4, JESD79-4): 8192 REFRESH commands per 64 ms at TC ≤ 85 °C, per
// 32 ms above 85 °C; tRFC1 = 350 ns for the 8Gb and 16Gb parts.
export const DDR4_REFRESH = { commands: 8192, windowMs: 64, hotWindowMs: 32, tRfcNs: 350 };

/** Average refresh interval tREFI in µs. */
export const tRefiUs = (windowMs, commands) => (windowMs * 1000) / commands;

/** Fraction of time the device is busy refreshing: tRFC / tREFI. */
export const refreshBusy = (tRfcNs, refiUs) => tRfcNs / (refiUs * 1000);

// ---------- DRAM read: charge sharing (dram-cell-read) ----------

// The chapter's assumed round numbers: Cs = 30 fF, Cbit = 300 fF, a stored 1 is 0.5 V above the
// bit line's precharge midpoint (so a full 0 is 0.5 V below it).
export const SHARE = { csFf: 30, cbitFf: 300, swingV: 0.5 };

/** Bit-line change after charge sharing: ΔV = Vcell × Cs / (Cs + Cbit), Vcell from the midpoint. */
export const shareSignal = (vCell, csFf, cbitFf) => (vCell * csFf) / (csFf + cbitFf);

export const READ_STEPS = ['precharged', 'share', 'sense', 'closed'];

/**
 * Voltages (from the midpoint, in V) of the cell and the bit line at each step of a read of `bit`.
 * 0 precharged: bit line at the midpoint, word line off.
 * 1 share: word line on, cell and bit line end at the same small voltage.
 * 2 sense: the sense amplifier drives the bit line to a full level; with the word line still on,
 *   that rewrites the cell.
 * 3 closed: word line off, cell holds the full level again, bit line precharged back to the midpoint.
 */
export function readSteps(bit, csFf = SHARE.csFf, cbitFf = SHARE.cbitFf, swingV = SHARE.swingV) {
  const full = bit ? swingV : -swingV;
  const s = shareSignal(full, csFf, cbitFf);
  return [
    { wl: false, cell: full, bitline: 0, sensed: null },
    { wl: true, cell: s, bitline: s, sensed: null },
    { wl: true, cell: full, bitline: full, sensed: bit },
    { wl: false, cell: full, bitline: 0, sensed: bit },
  ];
}

// ---------- DDR4-3200 row hit, miss and conflict (ddr4-access-timeline) ----------

// Micron 16Gb DDR4, DDR4-3200 (-062E): tCK = 0.625 ns, CL-nRCD-nRP = 22-22-22, BL8.
export const DDR4 = { tckNs: 0.625, cl: 22, rcd: 22, rp: 22, burstClocks: 4, tRasNs: 32 };

export const clocksToNs = (clocks, tckNs = DDR4.tckNs) => clocks * tckNs;

/** Which case a read to `row` is, given the bank's open row (null = no row open). */
export function accessCase(openRow, row) {
  if (openRow === null) return 'miss';
  return openRow === row ? 'hit' : 'conflict';
}

/** Commands (with the clock each is issued) and the clock of first data for one read. */
export function accessTimeline(kind, t = DDR4) {
  const cmds = [];
  let c = 0;
  if (kind === 'conflict') {
    cmds.push({ name: 'PRE', clock: c, gap: 'tRP', gapClocks: t.rp });
    c += t.rp;
  }
  if (kind !== 'hit') {
    cmds.push({ name: 'ACT', clock: c, gap: 'tRCD', gapClocks: t.rcd });
    c += t.rcd;
  }
  cmds.push({ name: 'READ', clock: c, gap: 'CL', gapClocks: t.cl });
  c += t.cl;
  return { cmds, dataClock: c, dataEnd: c + t.burstClocks, latencyNs: clocksToNs(c, t.tckNs) };
}

/** Peak bandwidth in GB/s for a channel: transfers per second × bytes per transfer. */
export const peakGBs = (mtPerS, bytesPerTransfer) => (mtPerS * 1e6 * bytesPerTransfer) / 1e9;
