// Data and maths for the "Tape-out, cost and open-source silicon" chapter's drawings. Pure, so it is
// unit-tested (tapeoutModel.test.js). Every price and programme detail was read from the programme's
// own page on CHECKED; the pages are listed in the chapter's sources.

export const CHECKED = '30 November 2026';

// ---------------------------------------------------------------------------------------------------
// Lesson 1: the project around tape-out. Positions are on a unitless 0–100 axis (no real durations).
export const TAPEOUT_T = 50;
export const STAGES = [
  { id: 'rtl', name: 'RTL and verification', start: 0, end: 40, text: 'Write the design and test it in simulation. A bug here is a code change.' },
  { id: 'pd', name: 'Physical design and signoff', start: 22, end: TAPEOUT_T, text: 'Turn the RTL into a layout, then run the final checks: timing, design rules (DRC) and layout against netlist (LVS).' },
  { id: 'masks', name: 'Mask making', start: TAPEOUT_T, end: 60, after: true, text: 'The foundry checks the file, adds its own structures (seal ring, test patterns, corrections for printing) and makes one photomask per layer.' },
  { id: 'fab', name: 'Wafer fabrication', start: 58, end: 76, after: true, text: 'The wafers go through the factory, layer by layer. Nothing about the design can change now.' },
  { id: 'pkg', name: 'Dicing and packaging', start: 76, end: 82, after: true, text: 'The wafer is cut into dies, and each die is put in a package or bonded to a board.' },
  { id: 'bringup', name: 'First silicon and bring-up', start: 82, end: 90, after: true, text: 'The first chips back are first silicon. Bring-up powers them and checks that they do anything at all, then validates them against the specification.' },
  { id: 'qual', name: 'Qualification', start: 88, end: 95, after: true, text: 'Stress tests show the chip will survive years of use. JEDEC JESD47 defines a baseline set.' },
  { id: 'prod', name: 'Volume production', start: 94, end: 100, after: true, text: 'Production wafers, test of every chip, and shipping.' },
];

/** What a bug costs, depending on when it is found on the 0–100 axis. */
export function bugAt(t) {
  if (t < TAPEOUT_T) {
    return { after: false, title: 'Found before tape-out', text: 'Change the RTL, rerun the tests and redo the affected layout. Nothing has been made yet, so it costs time only.' };
  }
  return {
    after: true,
    title: 'Found after tape-out',
    text: 'The masks are made. Either work around it (in software, or with a spare mode bit you left in), or do a spin: fix the design, make new masks, and run the factory again.',
  };
}

// ---------------------------------------------------------------------------------------------------
// Lesson 2: which bills are paid once per design (NRE) and which are paid for every chip.
export const COST_ITEMS = [
  { id: 'team', name: 'Engineers’ salaries', kind: 'nre', why: 'Paid while the design is made, whether you sell one chip or a million.' },
  { id: 'eda', name: 'EDA tool licences', kind: 'nre', why: 'The design software is licensed for the project, not per chip made.' },
  { id: 'ipfee', name: 'IP licence fee', kind: 'nre', why: 'An up-front fee for a bought-in block (a CPU core, a memory interface).' },
  { id: 'masks', name: 'Mask set', kind: 'nre', why: 'One set of photomasks per design. Beyond $1 million at 28 nm, beyond $10 million at 7 nm (SemiAnalysis, 2022).' },
  { id: 'testdev', name: 'Writing the test program', kind: 'nre', why: 'Written once, then run on every chip.' },
  { id: 'wafer', name: 'Wafer, per good die', kind: 'unit', why: 'Each wafer costs money; divide by the working dies on it.' },
  { id: 'package', name: 'Package', kind: 'unit', why: 'Every die needs its own package.' },
  { id: 'test', name: 'Tester time per chip', kind: 'unit', why: 'Every chip is tested before it ships.' },
  { id: 'royalty', name: 'IP royalty', kind: 'unit', why: 'Some IP licences also charge a fee for every chip sold.' },
];

// ---------------------------------------------------------------------------------------------------
// Lesson 3: NRE spread over volume, and the break-even volume.

/** Cost of one chip when the NRE is shared over n chips. */
export function costPerChip(n, nre, unitCost) {
  return nre / n + unitCost;
}

/** Chips you must sell before the margin pays back the NRE: NRE / (price − unit cost). */
export function breakEvenVolume(nre, price, unitCost) {
  const margin = price - unitCost;
  return margin > 0 ? nre / margin : Infinity;
}

/** Profit (negative = loss) after selling n chips. */
export function profit(n, nre, price, unitCost) {
  return n * (price - unitCost) - nre;
}

// ---------------------------------------------------------------------------------------------------
// Lesson 4: Tiny Tapeout tiles. Sizes in µm from tt-support-tools, tech/<pdk>/tile_sizes.yaml
// (shape "CxR" = C tiles wide, R tiles high). Price from the Tiny Tapeout calculator.
export const TT = {
  tilePrice: 70, // € per tile, all three shuttles
  kit: 300, // € dev kit (breakout board with the chip, plus a demo board)
  kitIndividual: 100, // € reduced individual price, limited quantity
  shipping: 15, // € worldwide economy
  analogPinFirstTwo: 40, // € per pin, SKY130 only (analog specs page)
  analogPinMore: 100,
};

export const TT_PROCESSES = {
  sky: {
    name: 'SKY130',
    full: 'SkyWater 130 nm',
    run: 'TTSKY26d',
    shapes: {
      '1x1': [161.0, 111.52], '1x2': [161.0, 225.76], '2x2': [334.88, 225.76], '3x2': [508.76, 225.76], '3x4': [508.76, 511.36],
      '4x2': [682.64, 225.76], '4x4': [682.64, 511.36], '5x4': [856.52, 511.36], '6x2': [1030.4, 225.76], '6x4': [1030.4, 511.36],
      '8x2': [1378.16, 225.76], '8x4': [1378.16, 511.36],
    },
  },
  ihp: {
    name: 'IHP SG13G2',
    full: 'IHP 130 nm SiGe BiCMOS',
    run: 'TTIHP27a (planned)',
    shapes: {
      '1x1': [202.08, 154.98], '1x2': [202.08, 313.74], '2x1': [419.52, 154.98], '2x2': [419.52, 313.74], '3x1': [636.96, 154.98],
      '3x2': [636.96, 313.74], '3x4': [636.96, 710.64], '4x1': [854.4, 154.98], '4x2': [854.4, 313.74], '4x4': [854.4, 710.64],
      '5x4': [1071.84, 710.64], '6x1': [1289.28, 154.98], '6x2': [1289.28, 313.74], '6x4': [1289.28, 710.64], '8x1': [1724.16, 154.98],
      '8x2': [1724.16, 313.74], '8x4': [1724.16, 710.64],
    },
  },
  gf: {
    name: 'GF180MCU',
    full: 'GlobalFoundries 180 nm',
    run: 'TTGF26c',
    shapes: {
      '1x1': [346.64, 160.72], '2x1': [711.2, 160.72], '1x2': [346.64, 325.36], '2x2': [711.2, 325.36], '3x2': [1075.76, 325.36],
      '3x4': [1075.76, 736.96], '4x2': [1440.32, 325.36], '4x4': [1440.32, 736.96], '4x6': [1440.32, 1148.56], '4x8': [1440.32, 1560.16],
    },
  },
};

export function parseShape(shape) {
  const [c, r] = shape.split('x').map(Number);
  return { cols: c, rows: r, tiles: c * r };
}

/** Area of a Tiny Tapeout shape in mm². */
export function shapeArea(process, shape) {
  const [w, h] = TT_PROCESSES[process].shapes[shape];
  return (w * h) / 1e6;
}

/** The listed shape nearest to cols × rows (used when the learner drags the corner). */
export function nearestShape(process, cols, rows) {
  let best = null;
  for (const s of Object.keys(TT_PROCESSES[process].shapes)) {
    const p = parseShape(s);
    const d = (p.cols - cols) ** 2 + (p.rows - rows) ** 2;
    if (!best || d < best.d) best = { s, d };
  }
  return best.s;
}

/** The smallest listed shape (fewest tiles, then least area) whose area is at least `area` mm². */
export function smallestShapeFor(process, area) {
  const fits = Object.keys(TT_PROCESSES[process].shapes)
    .filter((s) => shapeArea(process, s) >= area)
    .sort((a, b) => parseShape(a).tiles - parseShape(b).tiles || shapeArea(process, a) - shapeArea(process, b));
  return fits[0] ?? null;
}

/** Tiny Tapeout order total in € for a digital design: tiles + one dev kit + shipping. */
export function ttOrder(tiles, individual = false) {
  return tiles * TT.tilePrice + (individual ? TT.kitIndividual : TT.kit) + TT.shipping;
}

/** Analog pin charge on SKY130: 40 € each for the first two, 100 € each after that. */
export function ttAnalogPins(pins) {
  return Math.min(pins, 2) * TT.analogPinFirstTwo + Math.max(0, pins - 2) * TT.analogPinMore;
}

// ---------------------------------------------------------------------------------------------------
// Lesson 5: what a design of a given area costs on each route (the shuttle price ladder).

// wafer.space GF180MCU Run 3, standard prices (early bird ended 30 Sep 2026). 1,000 dies per slot.
// usable = die minus the seal ring (custom pad ring or none); core = inside the default pad ring,
// which is required only for the chip-on-board packaging add-on.
export const WAFER_SPACE = {
  diesPerSlot: 1000,
  cob: 1500, // chip-on-board packaging add-on, $ per slot ($1.50 per die)
  slots: [
    { id: 'quarter', name: '0.5 × 0.5', die: [1.94, 2.53], dieArea: 4.9, usable: 4.67, core: 1.73, price: 3000, early: 2000 },
    { id: 'halfw', name: '0.5 × 1', die: [1.94, 5.12], dieArea: 9.93, usable: 9.57, core: 4.46, price: 5000, early: 4000 },
    { id: 'halfh', name: '1 × 0.5', die: [3.93, 2.53], dieArea: 9.94, usable: 9.61, core: 5.02, price: 5000, early: 4000 },
    { id: 'full', name: '1 × 1', die: [3.93, 5.12], dieArea: 20.12, usable: 19.65, core: 12.92, price: 8000, early: 7000 },
  ],
};

/** Smallest wafer.space slot that holds `area` mm² (core area with the default pad ring, else usable area). */
export function waferSpaceSlot(area, defaultPadRing = true) {
  const key = defaultPadRing ? 'core' : 'usable';
  return WAFER_SPACE.slots.find((s) => s[key] >= area) ?? null;
}

// Europractice 2026 price list (€ per mm², standard rate, minimum charged area).
export const EUROPRACTICE = {
  gf180: { perMm2: 913, discounted: 830, minArea: 6 },
  sg13g2: { perMm2: 7300, discounted: 6205, minArea: 0.8 },
};

export function areaPriced(area, { perMm2, minArea }) {
  return Math.max(area, minArea) * perMm2;
}

export const CHIPFOUNDRY = { price: 14950, maxArea: 15 };

/**
 * One row per route: the price for a design of `area` mm² (core area you need), or null if it does not
 * fit. Currencies are as published; they are not converted.
 */
export function routesFor(area) {
  const ttShape = smallestShapeFor('gf', area);
  const ws = waferSpaceSlot(area, true);
  return [
    {
      id: 'tt',
      name: 'Tiny Tapeout (GF180MCU)',
      currency: '€',
      price: ttShape ? ttOrder(parseShape(ttShape).tiles) : null,
      detail: ttShape ? `${ttShape} tiles (${parseShape(ttShape).tiles} × 70 €) + 300 € dev kit + 15 € shipping` : 'larger than the biggest listed tile shape (4x8, 2.25 mm²)',
      get: '1 chip on a dev kit',
    },
    {
      id: 'ws',
      name: 'wafer.space (GF180MCU)',
      currency: '$',
      price: ws ? ws.price : null,
      detail: ws ? `${ws.name} slot, core ${ws.core} mm²` : 'larger than the full slot’s 12.92 mm² core',
      get: '1,000 bare dies',
    },
    {
      id: 'cf',
      name: 'ChipFoundry chipIgnite (SKY130)',
      currency: '$',
      price: area <= CHIPFOUNDRY.maxArea ? CHIPFOUNDRY.price : null,
      detail: area <= CHIPFOUNDRY.maxArea ? 'fixed price, RISC-V harness included' : 'larger than 15 mm²',
      get: '100 packaged parts and a board',
    },
    {
      id: 'ep',
      name: 'Europractice (GF180MCU)',
      currency: '€',
      price: areaPriced(area, EUROPRACTICE.gf180),
      detail: area < EUROPRACTICE.gf180.minArea ? 'billed at the 6 mm² minimum × 913 €' : `${round(area, 2)} mm² × 913 €`,
      get: 'per quote',
    },
    {
      id: 'ihp',
      name: 'Europractice (IHP SG13G2)',
      currency: '€',
      price: areaPriced(area, EUROPRACTICE.sg13g2),
      detail: area < EUROPRACTICE.sg13g2.minArea ? 'billed at the 0.8 mm² minimum × 7,300 €' : `${round(area, 2)} mm² × 7,300 €`,
      get: '40 diced samples (IHP default)',
    },
  ];
}

function round(v, d) {
  return Number(v.toFixed(d));
}

// ---------------------------------------------------------------------------------------------------
// Lesson 6: the open-source flow (the steps LibreLane's Classic flow runs, grouped).
export const FLOW = [
  { id: 'sim', name: 'Simulate', tool: 'Icarus Verilog, Verilator, cocotb', text: 'Run the RTL against a testbench. cocotb lets you write the testbench in Python.', out: 'pass or fail' },
  { id: 'synth', name: 'Synthesise', tool: 'Yosys', text: 'Turn the RTL into a netlist of the PDK’s standard cells (ready-made gates).', out: 'gate netlist' },
  { id: 'place', name: 'Floorplan, place', tool: 'OpenROAD', text: 'Set the die size, build the power grid, and place every cell.', out: 'placed design' },
  { id: 'cts', name: 'Clock tree', tool: 'OpenROAD', text: 'Build the clock wiring so the clock reaches every flip-flop at nearly the same time.', out: 'placed design with clock tree' },
  { id: 'route', name: 'Route', tool: 'OpenROAD', text: 'Draw every wire on the metal layers, then fix antenna problems and add fill.', out: 'routed design' },
  { id: 'sta', name: 'Check timing', tool: 'OpenSTA (inside OpenROAD)', text: 'Static timing analysis (STA): check every path meets the clock, without a testbench.', out: 'timing report' },
  { id: 'gds', name: 'Write layout', tool: 'Magic, KLayout', text: 'Stream out the GDSII file: the shapes on every layer.', out: 'GDSII file' },
  { id: 'drc', name: 'Rule check (DRC)', tool: 'Magic, KLayout', text: 'DRC: check every shape against the foundry’s spacing and width rules.', out: 'DRC report' },
  { id: 'lvs', name: 'Compare (LVS)', tool: 'Netgen', text: 'LVS: extract the circuit from the layout and check it matches the netlist.', out: 'LVS report' },
];

// Open PDKs: what each repository says about itself (read on CHECKED).
export const PDKS = [
  { id: 'sky130', name: 'SKY130', node: '130 nm, SkyWater (US)', status: 'experimental preview', note: 'Not for production; “should be usable for doing test chips”.' },
  { id: 'gf180', name: 'GF180MCU', node: '180 nm, GlobalFoundries', status: 'Google repository archived (May 2023)', note: 'Use the open_pdks build (gf180mcuD), as the wafer.space template does.' },
  { id: 'sg13g2', name: 'IHP SG13G2', node: '130 nm SiGe BiCMOS, IHP (Germany)', status: 'early access', note: 'Not yet for production; actively updated.' },
];

// ---------------------------------------------------------------------------------------------------
// Lesson 7: a first tape-out, step by step.
export const PATH = [
  { id: 'design', name: 'Design and test', cost: 'free', text: 'Write a small design you already know (a UART, a counter, a tiny systolic cell) and a testbench that checks results by itself.', gate: 'Every test passes in simulation.' },
  { id: 'harden', name: 'Harden it', cost: 'free', text: 'Put it in the Tiny Tapeout template; its GitHub action runs LibreLane and makes the layout.', gate: 'No timing, DRC or LVS errors. You have read the area and timing reports.' },
  { id: 'gls', name: 'Gate-level simulation', cost: 'free', text: 'Simulate the final netlist with the same testbench.', gate: 'Same results as the RTL.' },
  { id: 'pick', name: 'Pick a shuttle', cost: 'from 185 €', text: 'Choose by area, process and date. Read the deliverable and the price basis.', gate: 'The design fits, and you can meet the deadline.' },
  { id: 'wait', name: 'Wait, and build the bench', cost: 'a test board', time: '6 to 9 months of manufacturing (Tiny Tapeout FAQ)', text: 'While the chips are made, write the bring-up plan, firmware and expected results.', gate: 'A test plan written before the chip arrives.' },
  { id: 'bringup', name: 'Bring it up', cost: '', text: 'Power it, run the tests, write down what matched and what did not.', gate: 'A write-up: your portfolio piece.' },
];
