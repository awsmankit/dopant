// Data and maths for the synthesis-standard-cells figures. Every library number is read from the
// SkyWater SKY130 high-density files that OpenROAD-flow-scripts ships for its sky130hd platform:
// the Liberty file sky130_fd_sc_hd__tt_025C_1v80.lib (typical corner, 25 °C, 1.80 V), the technology
// LEF and the merged cell LEF. The synthesis runs were made with Yosys 0.71 and its built-in ABC.

// ---- The placement grid (technology LEF) ----
export const SITE = { w: 0.46, h: 2.72 }; // µm, site "unithd"
export const MET1_PITCH = 0.34; // µm, horizontal routing tracks on met1
export const RAIL_HALF = 0.24; // µm, VPWR and VGND are met1 rails centred on the cell's top and bottom edges
export const NWELL_FROM = 1.305; // µm above the cell's bottom edge: inv_1's n-well (pin VPB) starts here
export const ROW_SITES = 40;
export const START_ROWS = [
  ['tapvpwrvgnd_1', 'a21oi_1', 'dfxtp_1'],
  ['tapvpwrvgnd_1', 'nand2_1', 'inv_4', 'mux2_1'],
];
export const PALETTE = ['inv_1', 'inv_4', 'nand2_1', 'a21oi_1', 'xor2_1', 'mux2_1', 'dfxtp_1', 'dfrtp_1', 'tapvpwrvgnd_1', 'fill_1'];

// ---- Cells: width in sites (LEF SIZE ÷ 0.46), Liberty area (µm²) and what they are ----
// The tap and filler cells are not in that Liberty file (they have no logic); their area is the LEF size.
// kind: 'logic' | 'flop' | 'physical' (cells that exist for the layout, not for the function)
export const CELLS = {
  inv_1: { sites: 3, area: 3.7536, kind: 'logic', fn: 'Y = !A', what: 'inverter, drive 1' },
  inv_2: { sites: 3, area: 3.7536, kind: 'logic', fn: 'Y = !A', what: 'inverter, drive 2' },
  inv_4: { sites: 5, area: 6.256, kind: 'logic', fn: 'Y = !A', what: 'inverter, drive 4' },
  nand2_1: { sites: 3, area: 3.7536, kind: 'logic', fn: 'Y = !(A & B)', what: '2-input NAND' },
  a21oi_1: { sites: 4, area: 5.0048, kind: 'logic', fn: 'Y = !((A1 & A2) | B1)', what: 'AND-OR-invert' },
  xor2_1: { sites: 7, area: 8.7584, kind: 'logic', fn: 'X = A ^ B', what: '2-input XOR' },
  mux2_1: { sites: 9, area: 11.2608, kind: 'logic', fn: 'X = S ? A1 : A0', what: '2-to-1 multiplexer' },
  dlxtp_1: { sites: 12, area: 15.0144, kind: 'flop', fn: 'D latch, open while GATE = 1', what: 'D latch' },
  dfxtp_1: { sites: 16, area: 20.0192, kind: 'flop', fn: 'Q = D at each rising CLK edge', what: 'D flip-flop' },
  dfrtp_1: { sites: 20, area: 25.024, kind: 'flop', fn: 'D flip-flop with reset (RESET_B low clears Q)', what: 'flip-flop with reset' },
  tapvpwrvgnd_1: { sites: 1, area: 1.2512, kind: 'physical', fn: 'ties the wells to the supplies', what: 'tap cell' },
  fill_1: { sites: 1, area: 1.2512, kind: 'physical', fn: 'fills a gap so rails and wells continue', what: 'filler' },
};

export const cellWidth = (name) => CELLS[name].sites * SITE.w; // µm
export const cellArea = (name) => CELLS[name].sites * SITE.w * SITE.h; // µm², equals the Liberty area

/** Places cells left to right from site 0. Returns positions, used sites and whether they fit. */
export function placeRow(names, rowSites) {
  let at = 0;
  const placed = names.map((name) => {
    const p = { name, site: at, sites: CELLS[name].sites };
    at += CELLS[name].sites;
    return p;
  });
  const area = names.reduce((s, n) => s + CELLS[n].area, 0);
  return { placed, used: at, free: rowSites - at, fits: at <= rowSites, area };
}

// ---- The aoi_reg example: what Yosys printed at each stage (run on the chapter's RTL) ----
export const AOI_STAGES = [
  { key: 'rtl', cells: [], area: null },
  { key: 'generic', cells: [['$_AND_', 1], ['$_NOR_', 1], ['$_DFF_P_', 1]], area: null },
  { key: 'mapped', cells: [['sky130_fd_sc_hd__a21oi_1', 1], ['sky130_fd_sc_hd__dfxtp_1', 1]], area: 25.024 },
];
// Library entries shown when a mapped cell is clicked (Liberty function and pin capacitance in pF).
export const LIB_ENTRY = {
  a21oi_1: { fn: 'Y = (!A1&!B1) | (!A2&!B1)', plain: 'Y = !((A1 & A2) | B1)', pins: [['A1', 0.002352], ['A2', 0.002321], ['B1', 0.002323]] },
  dfxtp_1: { fn: 'ff: clocked_on CLK, next_state D', plain: 'Q takes D at each rising CLK edge', pins: [['CLK', 0.001794], ['D', 0.001678]] },
};
export const PIN_CAP = { inv_1_A: 0.002302, inv_2_A: 0.004459, inv_4_A: 0.009004, dfxtp_1_D: 0.001678 }; // pF

// ---- Liberty delay tables (ns), 7 × 7: rows = input slew (ns), columns = output load (pF) ----
const SLEW = [0.01, 0.0230506, 0.0531329, 0.122474, 0.282311, 0.650743, 1.5];
const LOAD_1 = [0.0005, 0.00133517, 0.00356533, 0.00952062, 0.0254232, 0.0678883, 0.181284];
const LOAD_2 = [0.0005, 0.00147641, 0.00435958, 0.012873, 0.0380118, 0.112242, 0.331431];
const LOAD_4 = [0.0005, 0.00161275, 0.00520193, 0.0167788, 0.0541202, 0.174565, 0.563059];

export const TABLES = {
  // inv_1, A → Y, falling output, and the slew of that falling edge
  inv_1_fall: {
    slew: SLEW,
    load: LOAD_1,
    v: [
      [0.0143656, 0.0174314, 0.0252454, 0.0454996, 0.0982781, 0.2396302, 0.6168033],
      [0.018885, 0.021991, 0.0299354, 0.0501644, 0.1030737, 0.2443058, 0.6211737],
      [0.0258174, 0.0306806, 0.0410519, 0.0615784, 0.1142486, 0.2560606, 0.6330331],
      [0.0343699, 0.0422631, 0.0579953, 0.087258, 0.1417882, 0.2823734, 0.6608606],
      [0.0429306, 0.0551406, 0.0803595, 0.1251743, 0.2024078, 0.3451943, 0.7237922],
      [0.0467306, 0.065322, 0.1038849, 0.1743242, 0.293973, 0.4885973, 0.8661273],
      [0.0317479, 0.0590882, 0.1188517, 0.2277923, 0.4124719, 0.7155372, 1.2016104],
    ],
  },
  inv_1_fall_transition: {
    slew: SLEW,
    load: LOAD_1,
    v: [
      [0.0078064, 0.0114862, 0.0214097, 0.0477227, 0.1186008, 0.3072657, 0.8034127],
      [0.0090602, 0.0121604, 0.0214004, 0.0478255, 0.1185653, 0.3042409, 0.8075141],
      [0.0149965, 0.018462, 0.0253538, 0.048523, 0.1183136, 0.3050132, 0.8077053],
      [0.0252848, 0.0304682, 0.0408323, 0.0598601, 0.120776, 0.3047933, 0.8058169],
      [0.0433758, 0.0513324, 0.0671383, 0.0963828, 0.1477217, 0.3113176, 0.8041146],
      [0.0756267, 0.0875932, 0.1123155, 0.1572394, 0.2319551, 0.3682797, 0.8125686],
      [0.1370231, 0.1548396, 0.1933634, 0.2609415, 0.3750985, 0.5666359, 0.9242953],
    ],
  },
  // A → Y, rising output, for the three drive strengths (each cell has its own load axis)
  inv_1_rise: {
    slew: SLEW,
    load: LOAD_1,
    v: [
      [0.0203433, 0.0255806, 0.0388749, 0.0728467, 0.1628902, 0.4016502, 1.0383745],
      [0.0255253, 0.0306373, 0.0439316, 0.078324, 0.1679452, 0.4092315, 1.042883],
      [0.0373555, 0.0435741, 0.0566328, 0.0903158, 0.1807958, 0.4194971, 1.0619717],
      [0.0547083, 0.0647747, 0.0847049, 0.1211221, 0.2113354, 0.4503315, 1.0860455],
      [0.0801236, 0.0963068, 0.1281064, 0.1863159, 0.2799442, 0.5189765, 1.1578426],
      [0.1184431, 0.1426164, 0.1928426, 0.2835618, 0.4327621, 0.6847846, 1.3109622],
      [0.1833476, 0.2165725, 0.2904738, 0.4311227, 0.6701159, 1.0433531, 1.6968695],
    ],
  },
  inv_2_rise: {
    slew: SLEW,
    load: LOAD_2,
    v: [
      [0.0175587, 0.0211484, 0.0310262, 0.0584472, 0.1371815, 0.3662591, 1.0435811],
      [0.0230691, 0.0264576, 0.0360719, 0.0633862, 0.1425054, 0.3734522, 1.0627602],
      [0.0339028, 0.0388338, 0.0493056, 0.076013, 0.154536, 0.386453, 1.0598706],
      [0.049893, 0.0577606, 0.0750599, 0.1075488, 0.1862726, 0.4152755, 1.0963705],
      [0.0744968, 0.0868541, 0.1145327, 0.1673453, 0.2583118, 0.4867961, 1.1619753],
      [0.1156072, 0.1340389, 0.1760385, 0.2596266, 0.4057179, 0.6556388, 1.3298844],
      [0.192874, 0.2183706, 0.2783548, 0.4048308, 0.6381117, 1.0233501, 1.7170592],
    ],
  },
  inv_4_rise: {
    slew: SLEW,
    load: LOAD_4,
    v: [
      [0.0190114, 0.0215393, 0.0291288, 0.0516131, 0.1202, 0.3388957, 1.0502127],
      [0.0245228, 0.0268413, 0.0340168, 0.0565974, 0.1254323, 0.3475673, 1.0493975],
      [0.0363076, 0.039522, 0.0475006, 0.0689426, 0.1381457, 0.3582837, 1.0632979],
      [0.0540201, 0.0592453, 0.0722161, 0.1008018, 0.1697215, 0.3898457, 1.1047234],
      [0.0821914, 0.0901583, 0.1112681, 0.1572504, 0.2433978, 0.4624623, 1.1637457],
      [0.1312726, 0.1430227, 0.1746365, 0.2465241, 0.3849189, 0.6321969, 1.33182],
      [0.2255666, 0.2420417, 0.2873321, 0.3934108, 0.6110205, 1.0017863, 1.727761],
    ],
  },
};

function interval(axis, v) {
  for (let i = 0; i < axis.length - 2; i++) if (v < axis[i + 1]) return i;
  return axis.length - 2;
}
const lerp = (a, b, w) => a + w * (b - a);

/** Bilinear table lookup, linear in the axis values (as OpenSTA's TableModel does). */
export function lookup(table, slew, load) {
  const i = interval(table.slew, slew);
  const j = interval(table.load, load);
  const ws = (slew - table.slew[i]) / (table.slew[i + 1] - table.slew[i]);
  const wl = (load - table.load[j]) / (table.load[j + 1] - table.load[j]);
  const t = table.v;
  return lerp(lerp(t[i][j], t[i][j + 1], wl), lerp(t[i + 1][j], t[i + 1][j + 1], wl), ws);
}

// ---- Drive strength: inv_1 (U1) drives one inverter U2 of size x1, x2 or x4, which drives N inv_1 inputs ----
export const SIZES = [1, 2, 4];
export const DRIVE_INPUT_SLEW = 0.0531329; // ns, an axis value of the tables
export const FANOUT_MIN = 1;
export const FANOUT_MAX = 32;

/** Delays (ns) of the two stages: U1's falling output, then U2's rising output. Wires are ignored. */
export function twoStage(size, fanout) {
  const name = `inv_${size}`;
  const cin = PIN_CAP[`${name}_A`];
  const d1 = lookup(TABLES.inv_1_fall, DRIVE_INPUT_SLEW, cin);
  const slew1 = lookup(TABLES.inv_1_fall_transition, DRIVE_INPUT_SLEW, cin);
  const load2 = fanout * PIN_CAP.inv_1_A;
  const d2 = lookup(TABLES[`${name}_rise`], slew1, load2);
  return { size, name, cin, d1, slew1, load2, d2, total: d1 + d2, area: CELLS[name].area };
}

/** The three sizes at one fan-out, and which is fastest. */
export function compareSizes(fanout) {
  const rows = SIZES.map((s) => twoStage(s, fanout));
  const best = rows.reduce((b, r) => (r.total < b.total ? r : b)).size;
  return { rows, best };
}

// ---- SDC budget: what is left for logic on the two kinds of path that touch the chip's pins ----
export const SDC_DEFAULT = { period: 5.0, inDelay: 1.0, outDelay: 1.5, uncertainty: 0.25 };
export const FLOP = {
  setup: 0.05, // ns, dfxtp_1 setup_rising rise_constraint at both slews 0.01 ns is 0.0508281, rounded
  clkToQ: 0.307, // ns, dfxtp_1 CLK → Q cell_rise at clock slew 0.0531329 ns and load 0.0034346 pF (0.3070411)
};

export function sdcBudget({ period, inDelay, outDelay, uncertainty }) {
  const inPath = period - inDelay - uncertainty - FLOP.setup;
  const outPath = period - FLOP.clkToQ - outDelay - uncertainty;
  return { inPath, outPath, freqMHz: 1000 / period };
}

// ---- Synthesis runs of mac4 (the chapter's 4-bit multiply-accumulate) ----
// One Yosys run per row: synth, dfflibmap, then ABC with the script named in `script` and
// -constr (inputs driven by inv_2, 10 fF on each output). delayPs is ABC's own estimate (stime), with
// no wires. leakNw is the sum of cell_leakage_power over the cells in the stat report.
export const RUNS = [
  { target: null, delayPs: 3176.51, area: 807.024, cells: 132, upsized: 0, leakNw: 0.3544 },
  { target: 3000, delayPs: 2906.56, area: 937.1488, cells: 151, upsized: 5, leakNw: 0.4635 },
  { target: 2800, delayPs: 2776.2, area: 928.3904, cells: 143, upsized: 5, leakNw: 0.4432 },
  { target: 2600, delayPs: 2536.91, area: 930.8928, cells: 144, upsized: 3, leakNw: 0.4362 },
  { target: 2400, delayPs: 2393.34, area: 975.936, cells: 148, upsized: 13, leakNw: 0.4519 },
  { target: 2200, delayPs: 2206.01, area: 1068.5248, cells: 150, upsized: 24, leakNw: 0.5056 },
  { target: 2100, delayPs: 2191.07, area: 1073.5296, cells: 153, upsized: 29, leakNw: 0.5046 },
  { target: 2000, delayPs: 2110.77, area: 1117.3216, cells: 168, upsized: 23, leakNw: 0.5271 },
  { target: 1900, delayPs: 2091.27, area: 1141.0944, cells: 173, upsized: 29, leakNw: 0.5025 },
  { target: 1800, delayPs: 1960.11, area: 1103.5584, cells: 181, upsized: 19, leakNw: 0.5211 },
  { target: 1700, delayPs: 1914.59, area: 1236.1856, cells: 190, upsized: 38, leakNw: 0.5349 },
  { target: 1600, delayPs: 1959.22, area: 1356.3008, cells: 206, upsized: 26, leakNw: 0.5774 },
];
export const FLOP_AREA = 12 * CELLS.dfxtp_1.area; // 12 accumulator bits, 240.2304 µm² in every run

/** The smallest netlist whose logic delay fits in the budget (ps), or null if none does. */
export function pickRun(budgetPs) {
  const ok = RUNS.filter((r) => r.delayPs <= budgetPs);
  if (!ok.length) return null;
  return ok.reduce((b, r) => (r.area < b.area ? r : b));
}

/** Runs that no other run beats on both delay and area. */
export function paretoRuns() {
  return RUNS.filter((r) => !RUNS.some((o) => o !== r && o.delayPs <= r.delayPs && o.area <= r.area && (o.delayPs < r.delayPs || o.area < r.area)));
}
