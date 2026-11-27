// Numbers and an illustrative floorplan for the fpga-fabric-diagram figure. All device numbers are the
// chapter's (AMD 7 series data sheet and CLB user guide, XC7A100T); the floorplan is a simplified
// column layout, not any real device's.

export const SLICE = { luts: 4, ffs: 8 }; // 7 series slice: four 6-input LUTs, eight flip-flops, carry logic
export const CLB = { slices: 2 };
export const XC7A100T = { slices: 15850, logicCells: 101440, bram36: 135, dsp: 240 };
export const BRAM_KB = 36;
export const IO_BANK_PINS = 50;
export const ROUTING_SHARE = { routing: 84, logic: 16 }; // % of one real path's delay (chapter, later section)

export function deviceCounts(d = XC7A100T) {
  const luts = d.slices * SLICE.luts;
  const ffs = d.slices * SLICE.ffs;
  return {
    luts,
    ffs,
    clbs: d.slices / CLB.slices,
    cellsPerLut: d.logicCells / luts,
    bramKb: d.bram36 * BRAM_KB,
    clbLuts: CLB.slices * SLICE.luts,
    clbFfs: CLB.slices * SLICE.ffs,
    lut6Bits: 2 ** 6,
  };
}

/** Interior column types, left to right (illustrative). CLK is the clock column with the central clock tile. */
export const COLUMNS = ['CLB', 'BRAM', 'CLB', 'CLB', 'DSP', 'CLK', 'CLB', 'DSP', 'CLB', 'CLB', 'BRAM', 'CLB'];
export const ROWS = 8;

/**
 * Tiles of the floorplan in grid units: { kind, col, row, w, h }. Interior columns are 0..n-1 and rows
 * 0..ROWS-1; the I/O ring sits at col -1 and n and row -1 and ROWS. Block RAM and DSP tiles are two rows
 * tall; clock management tiles (CMT) sit in the two top corners and in the middle of the clock column.
 */
export function floorplan() {
  const tiles = [];
  const n = COLUMNS.length;
  COLUMNS.forEach((kind, col) => {
    if (kind === 'CLB') for (let row = 0; row < ROWS; row++) tiles.push({ kind, col, row, w: 1, h: 1 });
    else if (kind === 'BRAM' || kind === 'DSP') for (let row = 0; row < ROWS; row += 2) tiles.push({ kind, col, row, w: 1, h: 2 });
    else {
      for (let row = 0; row < ROWS; row++) if (row !== 3 && row !== 4) tiles.push({ kind: 'SPINE', col, row, w: 1, h: 1 });
      tiles.push({ kind: 'CMT', col, row: 3, w: 1, h: 2 });
    }
  });
  for (let row = 0; row < ROWS; row++) {
    tiles.push({ kind: 'IO', col: -1, row, w: 1, h: 1, bank: row < 4 ? 'L1' : 'L2' });
    tiles.push({ kind: 'IO', col: n, row, w: 1, h: 1, bank: row < 4 ? 'R1' : 'R2' });
  }
  for (let col = 0; col < n; col++) {
    if (col === 5) continue;
    tiles.push({ kind: 'IO', col, row: -1, w: 1, h: 1, bank: col < 6 ? 'T1' : 'T2' });
    tiles.push({ kind: 'IO', col, row: ROWS, w: 1, h: 1, bank: col < 6 ? 'B1' : 'B2' });
  }
  tiles.push({ kind: 'CMT', col: -1, row: -1, w: 1, h: 1 });
  tiles.push({ kind: 'CMT', col: n, row: -1, w: 1, h: 1 });
  tiles.push({ kind: 'SPINE', col: 5, row: -1, w: 1, h: 1 });
  tiles.push({ kind: 'SPINE', col: 5, row: ROWS, w: 1, h: 1 });
  return tiles;
}
