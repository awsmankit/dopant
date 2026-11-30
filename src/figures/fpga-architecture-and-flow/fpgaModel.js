// Data and maths for the FPGA chapter's lesson figures (tested in fpgaModel.test.js).
// Conventions: a k-input LUT stores 2^k bits, indexed by its address; for two inputs the address is
// a + 2b (a is the low bit), so bits = [f(0,0), f(a=1,b=0), f(a=0,b=1), f(1,1)].

// ---------------------------------------------------------------------------------------------------
// LUT sizes

/** Bits stored in a k-input LUT: 2^k. */
export const lutBits = (k) => 2 ** k;

/** Different functions a k-input LUT can hold: 2^(2^k), as a BigInt. */
export const functionCount = (k) => 2n ** (2n ** BigInt(k));

// ---------------------------------------------------------------------------------------------------
// The 2-input LUT: 4 bits, 16 possible functions

export const lut2Address = (a, b) => a + 2 * b;
export const lut2Read = (bits, a, b) => bits[lut2Address(a, b)];
export const lut2Inputs = (addr) => ({ a: addr & 1, b: (addr >> 1) & 1 });

const tableOf = (fn) => [0, 1, 2, 3].map((addr) => {
  const { a, b } = lut2Inputs(addr);
  return fn(a, b) ? 1 : 0;
});

// Every one of the 16 functions, with a plain name. `gate` is the symbol to draw, when there is one.
export const LUT2_FUNCTIONS = [
  { name: 'AND', gate: 'AND', rule: '1 only when a and b are both 1', bits: tableOf((a, b) => a & b) },
  { name: 'OR', gate: 'OR', rule: '1 when a or b (or both) is 1', bits: tableOf((a, b) => a | b) },
  { name: 'XOR', gate: 'XOR', rule: '1 when a and b differ', bits: tableOf((a, b) => a ^ b) },
  { name: 'NAND', gate: 'NAND', rule: 'the opposite of AND', bits: tableOf((a, b) => 1 - (a & b)) },
  { name: 'NOR', gate: 'NOR', rule: 'the opposite of OR', bits: tableOf((a, b) => 1 - (a | b)) },
  { name: 'XNOR', gate: 'XNOR', rule: '1 when a and b are equal', bits: tableOf((a, b) => 1 - (a ^ b)) },
  { name: 'copy of a', gate: 'BUF', input: 'a', rule: 'f follows a and ignores b', bits: tableOf((a) => a) },
  { name: 'copy of b', gate: 'BUF', input: 'b', rule: 'f follows b and ignores a', bits: tableOf((a, b) => b) },
  { name: 'NOT a', gate: 'NOT', input: 'a', rule: 'the opposite of a; b is ignored', bits: tableOf((a) => 1 - a) },
  { name: 'NOT b', gate: 'NOT', input: 'b', rule: 'the opposite of b; a is ignored', bits: tableOf((a, b) => 1 - b) },
  { name: 'a AND NOT b', gate: null, rule: '1 only when a = 1 and b = 0', bits: tableOf((a, b) => a & (1 - b)) },
  { name: 'b AND NOT a', gate: null, rule: '1 only when b = 1 and a = 0', bits: tableOf((a, b) => b & (1 - a)) },
  { name: 'a OR NOT b', gate: null, rule: '0 only when a = 0 and b = 1', bits: tableOf((a, b) => a | (1 - b)) },
  { name: 'b OR NOT a', gate: null, rule: '0 only when b = 0 and a = 1', bits: tableOf((a, b) => b | (1 - a)) },
  { name: 'always 0', gate: null, rule: 'ignores both inputs', bits: tableOf(() => 0) },
  { name: 'always 1', gate: null, rule: 'ignores both inputs', bits: tableOf(() => 1) },
];

/** The named function that a 2-input LUT's 4 bits make (there always is one: 16 patterns, 16 names). */
export function lut2Function(bits) {
  return LUT2_FUNCTIONS.find((f) => f.bits.every((v, i) => v === bits[i]));
}

/** The 4 bits written the way a tool prints an INIT value: address 3 on the left, e.g. AND = 4'b1000. */
export const lut2Init = (bits) => `4'b${bits.slice().reverse().join('')}`;

// ---------------------------------------------------------------------------------------------------
// A logic block: LUTs feed flip-flops. Two LUT + flip-flop pairs make a 2-bit counter.
// LUT inputs are the two stored bits (a = q0, b = q1). LUT0 computes the next q0, LUT1 the next q1.

export const COUNTER_LUTS = [
  tableOf((q0) => 1 - q0), // next q0 = NOT q0
  tableOf((q0, q1) => q0 ^ q1), // next q1 = q1 XOR q0
];

/** The values the two LUTs compute from the current flip-flop outputs [q0, q1]. */
export const counterNext = (luts, [q0, q1]) => [lut2Read(luts[0], q0, q1), lut2Read(luts[1], q0, q1)];

/** The stored number q1q0 as 0..3. */
export const counterValue = ([q0, q1]) => q0 + 2 * q1;

/** States after each of n clock ticks, starting from `start` (inclusive), as numbers. */
export function counterRun(luts, start = [0, 0], n = 4) {
  const out = [counterValue(start)];
  let q = start;
  for (let i = 0; i < n; i++) {
    q = counterNext(luts, q);
    out.push(counterValue(q));
  }
  return out;
}

// The chapter's AMD 7 series numbers (data sheet DS180 and CLB guide UG474), for the XC7A100T.
export const SLICE = { luts: 4, ffs: 8 };
export const CLB_SLICES = 2;
export const XC7A100T = { slices: 15850, logicCells: 101440, bram36: 135, dsp: 240 };

export function deviceCounts(d = XC7A100T) {
  return {
    clbs: d.slices / CLB_SLICES,
    luts: d.slices * SLICE.luts,
    ffs: d.slices * SLICE.ffs,
    clbLuts: CLB_SLICES * SLICE.luts,
    clbFfs: CLB_SLICES * SLICE.ffs,
    cellsPerLut: d.logicCells / (d.slices * SLICE.luts),
  };
}

// ---------------------------------------------------------------------------------------------------
// The toolflow, on one small design: led <= btn0 & btn1 on every clock tick.
// The fabric is a toy grid of COLS × ROWS blocks with a switch box at every corner.

export const STAGES = [
  { key: 'code', name: 'Write', tools: 'your editor' },
  { key: 'synth', name: 'Synthesis', tools: 'Yosys · Vivado' },
  { key: 'place', name: 'Place', tools: 'nextpnr · Vivado' },
  { key: 'route', name: 'Route', tools: 'nextpnr · Vivado' },
  { key: 'bits', name: 'Bitstream', tools: 'icepack · Vivado' },
  { key: 'program', name: 'Program', tools: 'iceprog · Vivado' },
];

export const GRID = { cols: 4, rows: 3 };
// Pins sit on the edge, at switch-box coordinates (col, row) with col 0..cols and row 0..rows.
// Real Arty A7-100T package pins from Digilent's constraint file.
export const PINS = {
  btn0: { at: [0, 1], pin: 'D9' },
  btn1: { at: [0, 2], pin: 'C9' },
  led: { at: [GRID.cols, 1], pin: 'H5' },
};
export const DESIGN_LUT = tableOf((a, b) => a & b); // a = btn0, b = btn1

/** Switch boxes visited going along the row first, then along the column, from p to q (both included). */
export function routeL([x0, y0], [x1, y1]) {
  const pts = [];
  const sx = Math.sign(x1 - x0);
  const sy = Math.sign(y1 - y0);
  let x = x0;
  let y = y0;
  pts.push([x, y]);
  while (x !== x1) {
    x += sx;
    pts.push([x, y]);
  }
  while (y !== y1) {
    y += sy;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * The three nets of the design when its LUT and flip-flop sit in block (col, row). The inputs enter at
 * the block's left corners and the flip-flop's output leaves from its top-right corner.
 */
export function routeDesign([col, row]) {
  const nets = [
    { name: 'btn0', path: routeL(PINS.btn0.at, [col, row]) },
    { name: 'btn1', path: routeL(PINS.btn1.at, [col, row + 1]) },
    { name: 'led', path: routeL([col + 1, row], PINS.led.at) },
  ];
  const hops = nets.reduce((s, n) => s + n.path.length - 1, 0);
  const switches = new Set(nets.flatMap((n) => n.path.map(([x, y]) => `${x},${y}`)));
  return { nets, hops, switchCount: switches.size, switches };
}

/** Every block position, and its total wire hops, so the figure can say which spot is best. */
export function bestPlacement() {
  let best = null;
  for (let row = 0; row < GRID.rows; row++)
    for (let col = 0; col < GRID.cols; col++) {
      const { hops } = routeDesign([col, row]);
      if (!best || hops < best.hops) best = { at: [col, row], hops };
    }
  return best;
}

/**
 * The toy bitstream: for each block (row by row) 4 LUT bits and 1 "flip-flop used" bit, then one bit
 * per switch box (on or off). Returns [{ bit, kind, owner }].
 */
export function bitstream(place) {
  const { switches } = routeDesign(place);
  const out = [];
  for (let row = 0; row < GRID.rows; row++)
    for (let col = 0; col < GRID.cols; col++) {
      const used = col === place[0] && row === place[1];
      for (let i = 0; i < 4; i++) out.push({ bit: used ? DESIGN_LUT[i] : 0, kind: 'lut', owner: `${col},${row}` });
      out.push({ bit: used ? 1 : 0, kind: 'ff', owner: `${col},${row}` });
    }
  for (let row = 0; row <= GRID.rows; row++)
    for (let col = 0; col <= GRID.cols; col++) out.push({ bit: switches.has(`${col},${row}`) ? 1 : 0, kind: 'switch', owner: `${col},${row}` });
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Does it fit? The utilisation report of a real design (Vivado 2020.2, Kintex-7 XC7K325T), the
// chapter's public example. Only resources that grow with the design are scaled.

export const UTILISATION = [
  { key: 'lut', name: 'LUTs', used: 55124, available: 203800 },
  { key: 'ff', name: 'Flip-flops', used: 54003, available: 407600 },
  { key: 'bram', name: 'Block RAM', used: 324.5, available: 445 },
  { key: 'dsp', name: 'DSP blocks', used: 5, available: 840 },
];

export const percent = (r, scale = 1) => (100 * r.used * scale) / r.available;

/** The design size (× today's) at which each resource reaches 100 %. */
export const fullAt = (r) => r.available / r.used;

/** The resource that runs out first as the design grows. */
export function firstToFill(rows = UTILISATION) {
  return rows.reduce((best, r) => (fullAt(r) < fullAt(best) ? r : best));
}
