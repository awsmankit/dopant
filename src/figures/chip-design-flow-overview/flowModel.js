// Data and maths for "The chip design flow, from RTL to GDSII".
// Every fact here comes from the chapter text and its sources; the components only draw it.

// ---------------------------------------------------------------------------------------------
// The flow, in order. `group` is the band the step sits in; `chapter` is where the course teaches it.
// ---------------------------------------------------------------------------------------------

export const GROUPS = [
  { id: 'front', name: 'Front end: logic' },
  { id: 'back', name: 'Back end: geometry' },
  { id: 'signoff', name: 'Sign-off' },
  { id: 'after', name: 'After tape-out' },
];

const CH = {
  accel: { id: 'designing-an-ai-accelerator', title: 'Designing an AI accelerator', earlier: true },
  rtl: { id: 'rtl-design-for-synthesis', title: 'RTL design that synthesizes well' },
  verif: { id: 'verification-uvm-formal', title: 'Verification: testbenches, coverage, assertions and formal' },
  synth: { id: 'synthesis-standard-cells', title: 'Synthesis, standard cells and reading a netlist' },
  pd: { id: 'physical-design-reading-layouts', title: 'Physical design: floorplan, place, route, and reading layouts' },
  signoff: { id: 'timing-closure-signoff', title: 'Timing closure, power integrity and signoff' },
  dft: { id: 'dft-test-yield', title: 'Design for test, yield and binning' },
  fab: { id: 'manufacturing-lithography', title: 'Manufacturing: wafers, lithography and process steps' },
  pkg: { id: 'advanced-packaging-chiplets', title: 'Advanced packaging and chiplets' },
  tapeout: { id: 'tapeout-economics-open-silicon', title: 'Tape-out, cost and open-source silicon' },
};

export const FLOW = [
  { id: 'spec', name: 'Specification', group: 'front', reads: 'Requirements and workloads', writes: 'Targets for speed, power, area and cost', question: 'What must the chip do, and how well?', chapter: CH.accel },
  { id: 'arch', name: 'Architecture', group: 'front', reads: 'The specification', writes: 'Block diagram, interfaces, performance model', question: 'Which blocks, memories and number formats?', chapter: CH.accel },
  { id: 'rtl', name: 'RTL design', group: 'front', reads: 'The architecture', writes: 'RTL in Verilog or SystemVerilog (.v, .sv)', question: 'What does each clock cycle do?', chapter: CH.rtl },
  { id: 'verif', name: 'Verification', group: 'front', reads: 'RTL, testbenches, assertions', writes: 'Pass or fail results and coverage', question: 'Does the RTL do what the specification says?', chapter: CH.verif },
  { id: 'synth', name: 'Synthesis', group: 'front', reads: 'RTL, the cell library (.lib), constraints (.sdc)', writes: 'Gate-level netlist (.v)', question: 'Which library cells build this logic, and does the estimate meet timing?', chapter: CH.synth },
  { id: 'dft', name: 'Test insertion (DFT)', group: 'front', reads: 'The netlist', writes: 'Netlist with scan chains and test logic', question: 'Can each made chip be tested for factory defects?', chapter: CH.dft },
  { id: 'floorplan', name: 'Floorplan', group: 'back', reads: 'Netlist, cell shapes (.lef), constraints', writes: 'Die size, block and pin positions, power grid (.def)', question: 'Where does each big block go, and how does power arrive?', chapter: CH.pd },
  { id: 'place', name: 'Placement', group: 'back', reads: 'Floorplan and netlist', writes: 'A position for every cell (.def)', question: 'Where does each cell sit, so wires stay short?', chapter: CH.pd },
  { id: 'cts', name: 'Clock tree', group: 'back', reads: 'Placed design, clock definitions (.sdc)', writes: 'A buffered clock network (.def)', question: 'Does the clock reach every flip-flop at nearly the same time?', chapter: CH.pd },
  { id: 'route', name: 'Routing', group: 'back', reads: 'Placed design with its clock tree', writes: 'Wires and vias on every metal layer (.def)', question: 'Is every net connected, within the wiring rules?', chapter: CH.pd },
  { id: 'sta', name: 'Timing (STA)', group: 'signoff', reads: 'Netlist, wire parasitics (.spef), .lib, .sdc', writes: 'Timing reports: slack on every path', question: 'Does every path meet setup and hold?', chapter: CH.signoff },
  { id: 'power', name: 'Power and IR drop', group: 'signoff', reads: 'Layout, switching activity, .lib', writes: 'Power and voltage-drop reports', question: 'Is the supply good enough at every cell?', chapter: CH.signoff },
  { id: 'physv', name: 'DRC and LVS', group: 'signoff', reads: 'Layout (.gds), netlist, the foundry rule decks', writes: 'DRC and LVS reports', question: 'Can the factory make it, and does it match the netlist?', chapter: CH.signoff },
  { id: 'tapeout', name: 'Tape-out', group: 'signoff', reads: 'Every check clean', writes: 'Final layout (.gds or .oas) sent to the foundry', question: 'Is everything clean, so masks may be made?', chapter: CH.tapeout },
  { id: 'fab', name: 'Masks and fabrication', group: 'after', reads: 'The layout', writes: 'Masks, then finished wafers', question: 'Print every layer onto silicon wafers.', chapter: CH.fab },
  { id: 'package', name: 'Wafer test and packaging', group: 'after', reads: 'Wafers, test patterns', writes: 'Good dies, cut out and packaged', question: 'Which dies work, and how do they connect to a board?', chapter: CH.pkg },
  { id: 'test', name: 'Final test', group: 'after', reads: 'Packaged chips, test patterns', writes: 'Tested, sorted parts', question: 'Did packaging break anything? Which speed grade is each part?', chapter: CH.dft },
  { id: 'bringup', name: 'Bring-up', group: 'after', reads: 'First chips on a board, software', writes: 'A working system, or a bug list', question: 'Does the real chip do what the simulations did?', chapter: CH.tapeout },
];

export const stepIndex = (id) => FLOW.findIndex((s) => s.id === id);
export const TAPEOUT_INDEX = stepIndex('tapeout');

/** Steps from index a to b inclusive, in flow order. */
export const span = (a, b) => FLOW.slice(Math.min(a, b), Math.max(a, b) + 1).map((s) => s.id);

// ---------------------------------------------------------------------------------------------
// A late bug. A logic bug is written into the RTL; fixing it re-runs every step from the RTL to the
// point the project has reached. After tape-out that also means new masks and another fab trip.
// ---------------------------------------------------------------------------------------------

// SIA and BCG (2021): wafer fabrication cycle time "is about 12 weeks, but it can take up to 14-20
// weeks to complete for advanced processes".
export const FAB_WEEKS = { typical: 12, advancedMin: 14, advancedMax: 20 };

export function bugRework(foundId) {
  const found = stepIndex(foundId);
  const rtl = stepIndex('rtl');
  if (found < stepIndex('verif')) throw new Error('a logic bug can only be noticed from verification on');
  const afterTapeout = found > TAPEOUT_INDEX;
  const redo = span(rtl, found);
  return {
    redo, // every step that runs again
    count: redo.length,
    afterTapeout,
    newMasks: afterTapeout,
    fabWeeks: afterTapeout ? FAB_WEEKS.typical : 0,
  };
}

// ---------------------------------------------------------------------------------------------
// Failures and where they send the work. `seen` is the step that notices; each fix names the step
// where it is made, cheapest first. The re-run is every step from the fix to the step that saw it.
// ---------------------------------------------------------------------------------------------

export const FAILURES = [
  {
    id: 'setup',
    name: 'Setup fails after routing',
    seen: 'sta',
    why: 'Synthesis used estimated wire delays. After routing, the real wires are known and one path is too slow.',
    fixes: [
      { at: 'route', text: 'Resize cells or add buffers in the repair steps of place and route. Behaviour is unchanged.' },
      { at: 'floorplan', text: 'Move the two blocks closer together, then place and route again.' },
      { at: 'rtl', text: 'Add a pipeline stage. This changes the latency, so verification runs again.' },
    ],
  },
  {
    id: 'congestion',
    name: 'Routing cannot finish',
    seen: 'route',
    why: 'Too many wires want the same small region of the chip.',
    fixes: [
      { at: 'floorplan', text: 'Spread the cells out (lower the utilisation) or move blocks.' },
      { at: 'rtl', text: 'Restructure the logic so fewer wires cross that region.' },
    ],
  },
  {
    id: 'drc',
    name: 'DRC finds a spacing error',
    seen: 'physv',
    why: 'Two wires are closer than the factory rules allow.',
    fixes: [{ at: 'route', text: 'Re-route the offending wires. Nothing before routing changes.' }],
  },
  {
    id: 'lvs',
    name: 'LVS: one net too many',
    seen: 'physv',
    why: 'The circuit read back from the layout has one more net than the netlist: a wire that should join two pins is broken (an open).',
    fixes: [{ at: 'route', text: 'Find the open in the layout and reconnect it. The RTL is not the problem.' }],
  },
  {
    id: 'gatesim',
    name: 'Gate-level test fails',
    seen: 'synth',
    why: 'A test that passed on the RTL fails on the netlist. A common cause is RTL that simulates differently from what synthesis builds, such as a value never initialised.',
    fixes: [{ at: 'rtl', text: 'Fix the RTL (or the testbench); an equivalence check of RTL against netlist shows which side is wrong.' }],
  },
];

export function failureRerun(failureId, fixIdx = 0) {
  const f = FAILURES.find((x) => x.id === failureId);
  const fix = f.fixes[fixIdx];
  return span(stepIndex(fix.at), stepIndex(f.seen));
}

// ---------------------------------------------------------------------------------------------
// The files that connect the stages, and the tools that read and write them.
// ---------------------------------------------------------------------------------------------

export const ORIGINS = {
  you: 'You write it',
  pdk: 'From the PDK',
  tool: 'A tool writes it',
};

export const TOOLS = [
  { id: 'synth', name: 'Synthesis' },
  { id: 'pnr', name: 'Place and route' },
  { id: 'extract', name: 'Extraction' },
  { id: 'sta', name: 'Timing and power' },
  { id: 'phys', name: 'DRC and LVS' },
  { id: 'fab', name: 'Foundry: masks' },
];

export const FILES = [
  { id: 'rtl', ext: '.v .sv', name: 'RTL', origin: 'you', by: null, readBy: ['synth'], holds: 'Your design in Verilog or SystemVerilog: the registers and the logic between them.' },
  { id: 'sdc', ext: '.sdc', name: 'Constraints (SDC)', origin: 'you', by: null, readBy: ['synth', 'pnr', 'sta'], holds: 'Synopsys Design Constraints, written in Tcl: the clock period, input and output delays, and paths to ignore.' },
  { id: 'lib', ext: '.lib', name: 'Liberty', origin: 'pdk', by: null, readBy: ['synth', 'pnr', 'sta'], holds: "Each standard cell's delay tables, setup and hold times, power, pin capacitance and area." },
  { id: 'lef', ext: '.lef', name: 'LEF', origin: 'pdk', by: null, readBy: ['pnr'], holds: "Library Exchange Format. The metal layers, vias and spacing rules, and each cell's size and pin shapes, but not its insides." },
  { id: 'rules', ext: 'decks', name: 'Rule decks', origin: 'pdk', by: null, readBy: ['phys'], holds: "The foundry's design rules and LVS rules, as scripts for the checking tools." },
  { id: 'netlist', ext: '.v', name: 'Gate netlist', origin: 'tool', by: 'synth', readBy: ['pnr', 'sta', 'phys'], holds: 'Instances of library cells and the nets that join them. Still Verilog, but no behaviour is left.' },
  { id: 'def', ext: '.def', name: 'DEF', origin: 'tool', by: 'pnr', readBy: ['extract'], holds: 'Design Exchange Format: die size, cell rows, where every cell sits, the pins, and every wire. OpenROAD also keeps it in its own .odb database.' },
  { id: 'spef', ext: '.spef', name: 'SPEF', origin: 'tool', by: 'extract', readBy: ['sta'], holds: 'Standard Parasitic Exchange Format: the resistance and capacitance of every real wire, so timing uses real delays.' },
  { id: 'gds', ext: '.gds', name: 'GDSII', origin: 'tool', by: 'pnr', readBy: ['phys', 'fab'], holds: 'The final geometry: polygons on numbered layers. OASIS (.oas) is a newer, smaller format for the same thing.' },
];

/** Files a tool reads and writes. */
export function toolFiles(toolId) {
  return {
    reads: FILES.filter((f) => f.readBy.includes(toolId)).map((f) => f.id),
    writes: FILES.filter((f) => f.by === toolId).map((f) => f.id),
  };
}

// ---------------------------------------------------------------------------------------------
// FPGA flow against ASIC flow, row by row.
// ---------------------------------------------------------------------------------------------

export const FPGA_VS_ASIC = [
  { id: 'rtl', fpgaShort: 'RTL and verification', asicShort: 'RTL and verification', name: 'RTL and verification', shared: true, fpga: 'The same code and the same testbenches.', asic: 'The same code and the same testbenches. Teams often run the RTL on an FPGA first, as a prototype.' },
  { id: 'synth', fpgaShort: 'LUTs, flip-flops, RAM, DSP', asicShort: 'Standard cells from the PDK', name: 'Synthesis maps to', fpga: 'The LUTs, flip-flops, block RAM and DSP blocks of one existing chip.', asic: "Standard cells from the PDK's library, in whatever mix the design needs." },
  { id: 'place', fpgaShort: 'Sites on a fixed grid', asicShort: 'Floorplan, then placement', name: 'Placement', fpga: 'Picks sites on a fixed grid. The chip size is already decided.', asic: 'You choose the die size, the floorplan and the power grid, then place every cell.' },
  { id: 'clock', fpgaShort: 'Built into the chip', asicShort: 'Clock-tree synthesis', name: 'Clock network', fpga: 'Already built into the chip.', asic: 'Built for this design by clock-tree synthesis.' },
  { id: 'route', fpgaShort: 'Turn on existing switches', asicShort: 'Draw new metal wires', name: 'Routing', fpga: 'Turns on switches in wiring that already exists.', asic: 'Draws new wires on the metal layers.' },
  { id: 'check', fpgaShort: 'Timing report', asicShort: 'Timing, power, DRC, LVS', name: 'Final checks', fpga: 'A timing report.', asic: 'Sign-off: timing, power, DRC and LVS, all clean.' },
  { id: 'out', fpgaShort: 'Bitstream', asicShort: 'GDSII layout', name: 'Output', fpga: 'A bitstream.', asic: 'A GDSII layout.' },
  { id: 'make', fpgaShort: 'Load onto the board', asicShort: 'Masks, about 12 weeks in fab', name: 'Making it', fpga: 'Load the bitstream onto the board.', asic: 'Masks, then about 12 weeks in the fab (14 to 20 for advanced processes), then packaging and test.' },
  { id: 'fix', fpgaShort: 'Edit, re-run, reload', asicShort: 'New masks, or a workaround', name: 'A bug found later', fpga: 'Edit, re-run the flow, load again.', asic: 'New masks and another trip through the fab, or a workaround in software.' },
];

// ---------------------------------------------------------------------------------------------
// Where the time and money go (sourced: Siemens EDA and Wilson Research Group 2024 study, n = 597;
// SIA and BCG 2021).
// ---------------------------------------------------------------------------------------------

export const OUTCOMES = [
  { id: 'silicon', name: 'First silicon', mark: 14, markLabel: 'worked at first silicon', restLabel: 'needed another spin', unit: 'projects' },
  { id: 'schedule', name: 'Schedule', mark: 75, markLabel: 'behind schedule', restLabel: 'on or ahead of schedule', unit: 'projects' },
  { id: 'time', name: "Designers' time", mark: 49, markLabel: 'verifying', restLabel: 'designing', unit: '% of time' },
];

/** 100 cells: the first `mark` are 'mark', the rest 'rest'. */
export function hundredGrid(mark) {
  return Array.from({ length: 100 }, (_, i) => (i < mark ? 'mark' : 'rest'));
}

// SIA and BCG (2021): a flagship phone SoC "could well exceed $1 billion"; derivatives or simpler
// mature-node chips "would cost just $20 million to $200 million to develop".
export const DESIGN_COST = [
  { id: 'simple', name: 'Derivative or simpler chip', lo: 20e6, hi: 200e6 },
  { id: 'flagship', name: 'Flagship phone SoC', lo: 1e9, hi: null },
];

/** Position on a log axis from 1e7 to 1e10 dollars, as a fraction 0..1. */
export const costFrac = (usd) => (Math.log10(usd) - 7) / 3;

// ---------------------------------------------------------------------------------------------
// The run directory of an open-source flow (LibreLane newcomer tutorial). `order` is the reading order.
// ---------------------------------------------------------------------------------------------

export const RUN_TREE = [
  { id: 'run', depth: 0, name: 'runs/RUN_2023-12-27_16-59-15/', info: 'One folder per run, named by date and time (or a tag you choose).' },
  { id: 'error', depth: 1, name: 'error.log', order: 1, info: 'Read first. A flow stops at the first failing step, and everything after it is missing.' },
  { id: 'logs', depth: 1, name: 'warning.log, info.log', info: 'Warnings and progress for the whole run.' },
  { id: 'resolved', depth: 1, name: 'resolved.json', info: 'The full configuration the run actually used.' },
  { id: 'step', depth: 1, name: '18-openroad-tapendcapinsertion/', order: 2, info: "One numbered folder per step. If a step failed, open its folder: its log has the tool's own messages." },
  { id: 'state', depth: 2, name: 'state_in.json, state_out.json', order: 2, info: 'What the step started from and what it handed on, so you can tell whether this step failed or the one before handed over a bad design.' },
  { id: 'drc', depth: 1, name: '52-magic-drc/', order: 3, info: 'Sign-off first: the DRC report from Magic (KLayout runs a second DRC). The number before the name changes with the configuration.' },
  { id: 'lvs', depth: 1, name: 'NN-netgen-lvs/', order: 3, info: 'The LVS log. Success ends with the line "Circuits match uniquely."' },
  { id: 'sta', depth: 1, name: 'NN-openroad-stapostpnr/', order: 3, info: 'Timing after routing: summary.rpt gives the worst setup and hold slack for each corner (a mix of process, voltage and temperature).' },
  { id: 'final', depth: 1, name: 'final/', info: 'The finished views of the design.' },
  { id: 'metrics', depth: 2, name: 'metrics.csv, metrics.json', order: 4, info: 'Then efficiency: cell count, utilisation, wire length, power.' },
  { id: 'views', depth: 2, name: 'gds/ def/ lef/ odb/ spef/ ...', order: 5, info: 'Last, look at the layout itself, in KLayout or the OpenROAD GUI.' },
];

export const READING_ORDER = [
  'Did it finish? Read error.log.',
  'Open the failing step and its state files.',
  'If it finished: DRC, LVS, then timing.',
  'Then the metrics.',
  'Then look at the layout.',
];
