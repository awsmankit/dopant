// Data and small helpers for the career chapter's figures. Everything a learner reads in a figure comes
// from here, so the tests can check it: chapter links point at real, earlier chapters, the team map's
// arrows agree with each role's inputs and outputs, and the project ranking is stable.
//
// Which roles are "first doors" and how strongly a project proves a role are the course's judgement,
// not measured facts; the figures say so in their illustrative notes.

import { CHAPTER_BY_ID } from '../../course/curriculum.js';

export const THIS_CHAPTER = 'career-path-ai-chip-designer';

/** A short link label for a chapter: its title up to the first colon. */
export function chapterLabel(id) {
  const c = CHAPTER_BY_ID[id];
  if (!c) throw new Error(`unknown chapter ${id}`);
  return c.title.split(':')[0];
}

// ---------------------------------------------------------------------------------------------------
// 1. The chip team map.
// Boxes are laid out in a 400-wide drawing: hardware on the left (time runs down, tape-out between
// physical design and silicon validation), software on the right for the whole project.

export const ROLES = [
  {
    id: 'arch',
    name: 'Architecture and performance modelling',
    lines: ['Architecture and', 'performance modelling'],
    box: { x: 4, y: 40, w: 266, h: 52 },
    entry: true,
    day: 'Runs models of chips that do not exist yet: changes the array size, the SRAM, the bandwidth, and predicts speed and power for each workload. Writes the spec and answers "what if" questions.',
    externalIn: ['target workloads, and the area, power and cost budget'],
    externalOut: ['a performance model that predicts speed for each workload'],
    chapters: ['roofline-bottleneck-analysis', 'memory-systems-for-ai', 'systolic-arrays-dataflow', 'designing-an-ai-accelerator'],
  },
  {
    id: 'rtl',
    name: 'RTL design',
    lines: ['RTL design'],
    box: { x: 4, y: 128, w: 114, h: 52 },
    entry: false,
    day: 'Writes each block as synthesizable Verilog or SystemVerilog, fixes the bugs verification finds, and reworks logic that misses the clock target.',
    externalIn: [],
    externalOut: [],
    chapters: ['verilog-systemverilog-basics', 'build-a-cpu-verilog', 'pipelining-hazards', 'rtl-design-for-synthesis'],
  },
  {
    id: 'verif',
    name: 'Design verification',
    lines: ['Design', 'verification'],
    box: { x: 156, y: 128, w: 114, h: 52 },
    entry: true,
    day: 'Writes testbenches and reference models, runs thousands of random tests, chases each failure in the waveforms and measures coverage: which behaviours have been tested at all.',
    externalIn: [],
    externalOut: ['a coverage report: the evidence that the design is ready for tape-out'],
    chapters: ['simulation-testbenches-waveforms', 'verification-uvm-formal'],
  },
  {
    id: 'pd',
    name: 'Physical design',
    lines: ['Physical', 'design'],
    box: { x: 4, y: 216, w: 114, h: 52 },
    entry: false,
    day: 'Runs synthesis, placement and routing, reads timing, power and congestion reports, and fixes paths that are too slow until every check passes.',
    externalIn: ["the foundry's PDK (process design kit: its design rules and cell libraries)"],
    externalOut: ['the final layout (GDSII) sent to the factory: tape-out'],
    chapters: ['chip-design-flow-overview', 'synthesis-standard-cells', 'physical-design-reading-layouts', 'timing-closure-signoff'],
  },
  {
    id: 'dft',
    name: 'DFT (design for test)',
    lines: ['DFT', '(design for test)'],
    box: { x: 156, y: 216, w: 114, h: 52 },
    entry: false,
    day: 'Adds scan chains (which link every flip-flop into one long shift register a tester can load and read) and memory self-test, then generates test patterns with ATPG (automatic test pattern generation) and checks what fraction of possible manufacturing faults they would catch.',
    externalIn: [],
    externalOut: ['test patterns for the factory tester'],
    chapters: ['dft-test-yield'],
  },
  {
    id: 'val',
    name: 'Silicon validation',
    lines: ['Silicon validation'],
    box: { x: 4, y: 312, w: 266, h: 52 },
    entry: false,
    day: 'Powers up the first chips on lab boards, runs tests and real workloads at full speed, and debugs failures with far less visibility than a simulation gives.',
    externalIn: ['lab boards and test equipment'],
    externalOut: ['errata (known bugs) and workarounds, and approval for production'],
    chapters: ['debugging-and-bring-up', 'signals-and-oscilloscope', 'dft-test-yield'],
  },
  {
    id: 'compiler',
    name: 'ML compiler and kernels',
    lines: ['ML compiler', 'and kernels'],
    box: { x: 300, y: 40, w: 96, h: 140 },
    entry: true,
    day: 'Profiles real models, writes kernels and compiler passes that map them onto the chip, and tells the architects which features the software can actually use.',
    externalIn: ['models from users, such as PyTorch programs'],
    externalOut: ['fast kernels and a compiler that customers use'],
    chapters: ['gpu-architecture', 'ai-workloads-on-hardware', 'numerics-for-ai', 'ai-compilers-and-software-stack'],
  },
  {
    id: 'fw',
    name: 'Firmware and drivers',
    lines: ['Firmware', 'and drivers'],
    box: { x: 300, y: 216, w: 96, h: 148 },
    entry: false,
    day: 'Writes boot code, firmware and drivers against the register map, first on simulators and FPGA models, then on real chips.',
    externalIn: [],
    externalOut: ['drivers and boot code'],
    chapters: ['microcontrollers-arduino', 'virtual-memory-interrupts-io-buses', 'debugging-and-bring-up'],
  },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));

// What flows between roles. `via` lists bend points for arrows that would otherwise cross a box;
// `main` marks the backbone drawn faintly even when neither end is selected.
export const FLOWS = [
  { from: 'arch', to: 'rtl', what: 'the micro-architecture spec', main: true },
  { from: 'arch', to: 'verif', what: 'the spec to check against' },
  { from: 'arch', to: 'compiler', what: 'the programming model of the chip' },
  { from: 'compiler', to: 'arch', what: 'measurements of real workloads' },
  { from: 'rtl', to: 'verif', what: 'RTL to test', main: true },
  { from: 'verif', to: 'rtl', what: 'bug reports' },
  { from: 'rtl', to: 'dft', what: 'the design to make testable' },
  { from: 'rtl', to: 'pd', what: 'RTL and timing targets', main: true },
  { from: 'rtl', to: 'fw', what: 'the register map', via: [{ x: 110, y: 198 }, { x: 290, y: 198 }] },
  { from: 'dft', to: 'pd', what: 'scan chains and test logic', main: true },
  { from: 'pd', to: 'val', what: 'first chips from the factory', main: true },
  { from: 'dft', to: 'val', what: 'scan access for debugging' },
  { from: 'fw', to: 'val', what: 'firmware to boot the chip' },
  { from: 'compiler', to: 'val', what: 'real models to run', via: [{ x: 285, y: 196 }, { x: 285, y: 300 }] },
];

/** A role's name inside a sentence: lower case, except names that start with an acronym. */
export const inSentence = (name) => (/^[A-Z]{2}/.test(name) ? name : name[0].toLowerCase() + name.slice(1));

/** What a role takes in: arrows into it, then inputs from outside the team. */
export function inputsOf(id) {
  return [...FLOWS.filter((f) => f.to === id).map((f) => `${f.what} (from ${inSentence(ROLE_BY_ID[f.from].name)})`), ...ROLE_BY_ID[id].externalIn];
}

/** What a role hands on: arrows out of it, then outputs that leave the team. */
export function outputsOf(id) {
  return [...FLOWS.filter((f) => f.from === id).map((f) => `${f.what} (to ${inSentence(ROLE_BY_ID[f.to].name)})`), ...ROLE_BY_ID[id].externalOut];
}

/**
 * The point where the line from the centre of `a` towards the centre of `b` leaves rectangle `a`.
 * Rectangles are { x, y, w, h }.
 */
export function edgePoint(a, b) {
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  const dx = b.x + b.w / 2 - cx;
  const dy = b.y + b.h / 2 - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const tx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx);
  const ty = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy);
  const t = Math.min(tx, ty);
  return { x: cx + dx * t, y: cy + dy * t };
}

/**
 * The arrow for one flow, as a list of points: from the edge of the source box, through any bend
 * points, to the edge of the target box. A straight arrow is shifted sideways by `offset` so two arrows
 * between the same pair of boxes do not overlap.
 */
export function arrowPoints(from, to, offset = 0, via = []) {
  if (via.length) return [edgePoint(from, { ...via[0], w: 0, h: 0 }), ...via, edgePoint(to, { ...via[via.length - 1], w: 0, h: 0 })];
  const p = edgePoint(from, to);
  const q = edgePoint(to, from);
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const nx = (-(q.y - p.y) / len) * offset;
  const ny = ((q.x - p.x) / len) * offset;
  return [{ x: p.x + nx, y: p.y + ny }, { x: q.x + nx, y: q.y + ny }];
}

// ---------------------------------------------------------------------------------------------------
// 2. From AI engineer to a first role: the steps on each path. `have: true` marks what an AI engineer
// usually brings; the others are to learn, with the chapter (or an outside tool) that teaches them.

export const PATHS = [
  {
    id: 'perf',
    door: ['Performance', 'modelling'],
    name: 'Performance modelling',
    first: true,
    why: 'You predict how fast a chip will run a workload, mostly in Python. The workload is the part you already know best.',
    steps: [
      { skill: 'Python and data analysis', have: true },
      { skill: "Profiling a model's time and memory", have: true },
      { skill: 'The workload: layers, shapes, batch sizes', have: true },
      { skill: 'The roofline and the ridge point', chapter: 'roofline-bottleneck-analysis' },
      { skill: 'Caches and the memory hierarchy', chapter: 'caches-memory-hierarchy' },
      { skill: 'SRAM, DRAM and HBM budgets', chapter: 'memory-systems-for-ai' },
      { skill: 'Systolic arrays and dataflow', chapter: 'systolic-arrays-dataflow' },
      { skill: 'Sizing a whole accelerator', chapter: 'designing-an-ai-accelerator' },
      { skill: 'A modelling tool: Timeloop or SCALE-Sim', tool: true },
    ],
  },
  {
    id: 'compiler',
    door: ['ML compiler', 'and kernels'],
    name: 'ML compiler and kernels',
    first: true,
    why: 'Your input is a PyTorch model and your output is code. What is new is the target: how the chip moves and stores data.',
    steps: [
      { skill: 'PyTorch and computation graphs', have: true },
      { skill: 'Python', have: true },
      { skill: 'Profiling where a model spends its time', have: true },
      { skill: 'GPU threads, warps and memory', chapter: 'gpu-architecture' },
      { skill: 'GEMM and attention as hardware sees them', chapter: 'ai-workloads-on-hardware' },
      { skill: 'Number formats: BF16, FP8, INT8', chapter: 'numerics-for-ai' },
      { skill: 'The stack from PyTorch to kernels', chapter: 'ai-compilers-and-software-stack' },
      { skill: 'Write a Triton kernel and measure it', tool: true },
      { skill: 'A compiler framework such as MLIR', tool: true },
    ],
  },
  {
    id: 'verif',
    door: ['Design', 'verification'],
    name: 'Design verification',
    first: true,
    why: 'Verification is testing: a reference model, many random inputs, and a checker. cocotb lets you write the tests in Python.',
    steps: [
      { skill: 'Python', have: true },
      { skill: 'Unit tests and continuous integration', have: true },
      { skill: 'Reference models in NumPy or PyTorch', have: true },
      { skill: 'Reading and writing Verilog', chapter: 'verilog-systemverilog-basics' },
      { skill: 'Testbenches and waveforms', chapter: 'simulation-testbenches-waveforms' },
      { skill: 'A real design to test: a CPU', chapter: 'build-a-cpu-verilog' },
      { skill: 'Coverage, assertions and formal', chapter: 'verification-uvm-formal' },
      { skill: 'cocotb: RTL tests in Python', tool: true },
    ],
  },
  {
    id: 'pd',
    door: ['Physical', 'design'],
    name: 'Physical design',
    first: false,
    why: 'A good later move, but almost every step is new, and the work lives in flow reports rather than in code you already write.',
    steps: [
      { skill: 'Scripting and automation', have: true },
      { skill: 'CMOS gates', chapter: 'cmos-logic-gates' },
      { skill: 'Setup, hold and the critical path', chapter: 'clocks-and-timing' },
      { skill: 'The flow from RTL to GDSII', chapter: 'chip-design-flow-overview' },
      { skill: 'Synthesis and standard cells', chapter: 'synthesis-standard-cells' },
      { skill: 'Place, route, read layouts', chapter: 'physical-design-reading-layouts' },
      { skill: 'Timing closure and signoff', chapter: 'timing-closure-signoff' },
      { skill: 'An open flow on a small design', chapter: 'tapeout-economics-open-silicon' },
    ],
  },
];

/** How many steps of a path an AI engineer already has, and how many are left. */
export function pathCounts(path) {
  const have = path.steps.filter((s) => s.have).length;
  return { have, add: path.steps.length - have, total: path.steps.length, share: have / path.steps.length };
}

// ---------------------------------------------------------------------------------------------------
// 3. Portfolio projects and the roles they prove (0 none, 1 some, 2 strong).

export const TARGETS = [
  { id: 'perf', label: ['Perf.', 'model'], name: 'performance modelling' },
  { id: 'compiler', label: ['ML', 'compiler'], name: 'ML compilers and kernels' },
  { id: 'verif', label: ['Verifi-', 'cation'], name: 'design verification' },
  { id: 'rtl', label: ['RTL', 'design'], name: 'RTL design' },
  { id: 'pd', label: ['Phys.', 'design'], name: 'physical design' },
];

export const PROJECTS = [
  {
    id: 'roofline',
    name: 'Roofline study of a real model',
    proves: { perf: 2, compiler: 1, verif: 0, rtl: 0, pd: 0 },
    build: 'Measure every big operation of an open model on real hardware, place each on a roofline, and show what changes with batch size and precision.',
    evidence: 'The plot, the raw measurements, and one paragraph per operation that sits far below the roof.',
    chapters: ['roofline-bottleneck-analysis', 'numerics-for-ai'],
  },
  {
    id: 'kernel',
    name: 'A fast kernel, measured',
    proves: { perf: 1, compiler: 2, verif: 0, rtl: 0, pd: 0 },
    build: 'Write a matrix-multiply or attention kernel in Triton, tune its tiling, and compare its speed with the roofline and with the library version.',
    evidence: 'A benchmark script anyone can run, and a table of speed against problem size with the roofline limit beside it.',
    chapters: ['gpu-architecture', 'ai-compilers-and-software-stack'],
  },
  {
    id: 'systolic',
    name: 'Systolic array, bit-exact tests',
    proves: { perf: 1, compiler: 0, verif: 2, rtl: 2, pd: 0 },
    build: 'Write a small matrix engine in Verilog and a cocotb testbench that checks every output bit against a Python reference, with random and corner-case inputs.',
    evidence: 'The tests pass in continuous integration, with a coverage report and one failing case you found and fixed.',
    chapters: ['systolic-arrays-dataflow', 'simulation-testbenches-waveforms', 'verification-uvm-formal'],
  },
  {
    id: 'fpga',
    name: 'FPGA accelerator on a board',
    proves: { perf: 2, compiler: 1, verif: 1, rtl: 2, pd: 0 },
    build: 'Put the array on an FPGA board, drive it from software, and measure its throughput against what you predicted.',
    evidence: 'A table of predicted against measured throughput and utilisation, with the biggest gap explained.',
    chapters: ['fpga-architecture-and-flow', 'systolic-arrays-dataflow', 'designing-an-ai-accelerator'],
  },
  {
    id: 'cpu',
    name: 'RISC-V CPU passing riscv-tests',
    proves: { perf: 0, compiler: 0, verif: 2, rtl: 2, pd: 0 },
    build: "Extend the course's CPU and run the official riscv-tests suite against it, in simulation and on an FPGA.",
    evidence: 'The test results, and the waveform of a failing test with the bug that caused it.',
    chapters: ['build-a-cpu-verilog', 'pipelining-hazards'],
  },
  {
    id: 'asicflow',
    name: 'A design through an open ASIC flow',
    proves: { perf: 0, compiler: 0, verif: 0, rtl: 1, pd: 2 },
    build: 'Harden a small design with LibreLane and read every report: timing, area, power, and the design-rule (DRC) and layout-versus-schematic (LVS) checks.',
    evidence: 'A write-up of what limited the clock speed, what you changed, and the before-and-after reports.',
    chapters: ['chip-design-flow-overview', 'timing-closure-signoff'],
  },
  {
    id: 'tinytapeout',
    name: 'A Tiny Tapeout chip on your desk',
    proves: { perf: 0, compiler: 0, verif: 1, rtl: 1, pd: 2 },
    build: 'Submit a small design as a tile on a shared Tiny Tapeout chip, then bring it up when the board arrives months later.',
    evidence: 'The submitted commit and reports, and a bring-up log of what worked, what did not, and why.',
    chapters: ['tapeout-economics-open-silicon', 'debugging-and-bring-up'],
  },
  {
    id: 'contribution',
    name: 'A merged pull request',
    proves: { perf: 1, compiler: 1, verif: 1, rtl: 1, pd: 1 },
    build: 'Fix a bug, add a test or improve the documentation of an open project close to your target role.',
    evidence: 'The merged pull request and the review discussion: proof that strangers accepted your work.',
    chapters: [],
  },
];

/** Projects ordered by how strongly they prove a role; ties keep the list order. */
export function rankFor(target) {
  return PROJECTS.map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.proves[target] - a.p.proves[target] || a.i - b.i)
    .map(({ p }) => p);
}

// ---------------------------------------------------------------------------------------------------
// 4. Open tools by stage. `pushed` is the date of the last push to the repository's default branch as
// reported by the GitHub API on 30 November 2026 (Tiny Tapeout: its runs page on the same day).

export const STAGES = [
  {
    id: 'model',
    name: 'Model the chip',
    role: 'arch',
    tools: [
      { name: 'Timeloop', repo: 'NVlabs/timeloop', what: 'Modelling, mapping and code generation for tensor-algebra workloads on accelerator architectures.', pushed: '26 Jul 2026' },
      { name: 'SCALE-Sim', repo: 'scalesim-project/SCALE-Sim', what: 'A simulator for systolic-array accelerators.', pushed: '7 Nov 2026' },
      { name: 'gem5', repo: 'gem5/gem5', what: 'A modular simulator for computer-system architecture research, from whole systems down to processor microarchitecture.', pushed: '30 Nov 2026' },
    ],
  },
  {
    id: 'compile',
    name: 'Compile models',
    role: 'compiler',
    tools: [
      { name: 'Triton', repo: 'triton-lang/triton', what: 'A language and compiler for writing fast GPU kernels in Python.', pushed: '30 Nov 2026' },
      { name: 'TVM', repo: 'apache/tvm', what: 'An open machine-learning compiler framework.', pushed: '24 Nov 2026' },
      { name: 'IREE', repo: 'iree-org/iree', what: 'A retargetable MLIR-based machine-learning compiler and runtime.', pushed: '30 Nov 2026' },
      { name: 'MLIR', repo: 'llvm/llvm-project', what: 'The multi-level intermediate representation inside the LLVM project, used to build compilers for new hardware.', pushed: '30 Nov 2026' },
    ],
  },
  {
    id: 'rtl',
    name: 'Write RTL',
    role: 'rtl',
    tools: [
      { name: 'Chisel', repo: 'chipsalliance/chisel', what: 'A hardware design language embedded in Scala.', pushed: '25 Nov 2026' },
      { name: 'Chipyard', repo: 'ucb-bar/chipyard', what: 'A framework for RISC-V systems on chip with cores and accelerators.', pushed: '10 Nov 2026' },
      { name: 'Gemmini', repo: 'ucb-bar/gemmini', what: "Berkeley's generator of systolic-array accelerators, with its software stack.", pushed: '30 Nov 2026' },
    ],
  },
  {
    id: 'verify',
    name: 'Simulate and verify',
    role: 'verif',
    tools: [
      { name: 'Icarus Verilog', repo: 'steveicarus/iverilog', what: 'A Verilog simulator: the one this course uses.', pushed: '30 Nov 2026' },
      { name: 'Verilator', repo: 'verilator/verilator', what: 'A fast SystemVerilog simulator and lint tool that compiles the design to C++.', pushed: '30 Nov 2026' },
      { name: 'cocotb', repo: 'cocotb/cocotb', what: 'Python-based RTL verification: testbenches written as Python coroutines.', pushed: '30 Nov 2026' },
      { name: 'SymbiYosys', repo: 'YosysHQ/sby', what: 'A front end for formal verification with Yosys: proves properties instead of testing cases.', pushed: '24 Nov 2026' },
    ],
  },
  {
    id: 'synth',
    name: 'Synthesise',
    role: 'pd',
    tools: [
      { name: 'Yosys', repo: 'YosysHQ/yosys', what: 'An open synthesis suite: turns RTL into a netlist of gates.', pushed: '30 Nov 2026' },
    ],
  },
  {
    id: 'pnr',
    name: 'Place, route, check',
    role: 'pd',
    tools: [
      { name: 'OpenROAD', repo: 'The-OpenROAD-Project/OpenROAD', what: 'Placement, routing and timing analysis from netlist to layout.', pushed: '30 Nov 2026' },
      { name: 'LibreLane', repo: 'librelane/librelane', what: 'The complete RTL-to-GDSII flow that runs the other tools; successor to OpenLane.', pushed: '30 Nov 2026' },
      { name: 'KLayout', repo: 'KLayout/klayout', what: 'A layout viewer and editor, also used for design-rule checks.', pushed: '29 Nov 2026' },
    ],
  },
  {
    id: 'chip',
    name: 'Make a chip',
    role: 'pd',
    tools: [
      { name: 'Tiny Tapeout', repo: null, url: 'https://tinytapeout.com/runs/', what: 'Shared chips with many small designs. Runs on SKY130 and GF180MCU were open on 30 November 2026, with runs planned through 2027.', pushed: '30 Nov 2026' },
    ],
  },
];

export const COMMUNITIES = [
  { name: 'FOSSi Foundation', url: 'https://fossi-foundation.org/', what: 'Calls itself the custodian of the free and open source silicon movement. Runs the ORConf conference and the monthly El Correo Libre newsletter.' },
  { name: 'Tiny Tapeout Discord', url: 'https://tinytapeout.com/', what: 'The chat server linked from the Tiny Tapeout site, where first-time chip makers ask questions.' },
  { name: 'Project issue trackers', url: null, what: 'Every repository above takes questions and bug reports in its GitHub issues. Read the contribution guide first.' },
];

/** Splits a list of labelled chips into rows that fit `width`, at `charW` per character plus `pad`. */
export function packChips(names, width, { charW = 7, pad = 20, gap = 6 } = {}) {
  const rows = [[]];
  let x = 0;
  for (const name of names) {
    const w = Math.round(name.length * charW + pad);
    if (x > 0 && x + w > width) {
      rows.push([]);
      x = 0;
    }
    rows[rows.length - 1].push({ name, x, w });
    x += w + gap;
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------------
// 5. Reading an architecture paper: Keshav's three passes and the questions a chip paper must answer.

export const PASSES = [
  { id: 1, name: 'Pass 1', time: '5 to 10 min', does: 'Read the title, abstract and introduction, the headings and the conclusions; glance at the references. Then answer the five Cs: category, context, correctness, contributions, clarity.' },
  { id: 2, name: 'Pass 2', time: 'up to 1 hour', does: 'Read with care, but skip proofs. Study every figure and graph: are the axes labelled, are there error bars? Mark references you have not read.' },
  { id: 3, name: 'Pass 3', time: '1 to 5 hours', does: 'Re-implement the paper in your head, with the same assumptions, and look for what you would have done differently. About four or five hours for a beginner, about an hour with experience.' },
];

export const CLAIM = '10× faster than a GPU';

export const QUESTIONS = [
  { id: 'workload', ask: 'Which workload, at which precision?', why: 'A speed figure means little without the model and the data type. INT8 against FP16 is not a like-for-like race.' },
  { id: 'baseline', ask: 'Which GPU, which process node?', why: 'An old GPU on an older process is an easy opponent. A fair baseline is a current part, tuned as well as the new design.' },
  { id: 'peak', ask: 'Peak or achieved?', why: 'Peak is units × clock. Look for measured utilisation and a roofline that shows where the time goes.' },
  { id: 'energy', ask: 'Does the energy count memory?', why: 'Arithmetic is cheap; moving data costs far more. An energy figure without DRAM and data movement flatters the design.' },
  { id: 'built', ask: 'Simulated or built?', why: 'A simulated design has no silicon risk and no measured power. A built chip has measurements, and its own limits.' },
  { id: 'missing', ask: 'What is not said?', why: 'Look for workloads not run, baselines not compared, and costs not counted, such as area or software effort.' },
];

/** How many of the questions have been asked, and what the reader may conclude so far. */
export function claimStatus(asked) {
  const n = QUESTIONS.filter((q) => asked.has(q.id)).length;
  const total = QUESTIONS.length;
  let verdict;
  let short;
  if (n === 0) {
    verdict = 'Not checked: the claim is only a headline.';
    short = 'Only a headline so far';
  } else if (n < total) {
    verdict = `${total - n} question${total - n === 1 ? '' : 's'} still open: do not repeat the claim yet.`;
    short = 'Do not repeat it yet';
  } else {
    verdict = 'All checked: you can now say what the 10× is true for, and what it is not.';
    short = 'You know what it is true for';
  }
  return { n, total, verdict, short };
}

/** Breaks `text` into lines of at most `max` characters at spaces (a longer single word stays whole). */
export function wrapText(text, max) {
  const lines = [];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
