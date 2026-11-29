// The full course, from first principles to designing an AI accelerator.
//
// Chapter ids are permanent slugs (they key saved progress and the content files in src/content/).
// Chapter numbers are derived from the order here, so chapters can be reordered safely.
//
// Ordering rules:
// - A chapter only uses ideas from earlier chapters (enforced by the content tests).
// - Reading drawings is taught where each drawing type first appears, and the field guide in Part 1
//   maps them all.
// - Verilog and FPGAs come before the CPU, so the CPU is real code that runs on real hardware.
// - Each part ends with something the learner can build or run outside the browser.
//
// `interactive: true` marks chapters that have a hands-on simulator page; every other chapter is a
// text chapter in src/content/<id>.md. `planned: true` chapters are in the course plan but not written
// yet: they show as "Coming soon" and the content checks skip them. `optional: true` marks an advanced
// chapter a learner can skip on a first pass.

export const PARTS = [
  {
    id: 'start',
    level: 'Where to begin',
    title: 'Start here',
    room: 'Overview',
    goal: 'See the whole journey, from a battery to an AI chip, before you start.',
    chapters: [
      { id: 'big-picture', title: 'The big picture: from a battery to an AI chip' },
    ],
  },
  {
    id: 'electronics',
    level: 'Foundation',
    title: 'Electronics',
    room: 'Bench',
    goal: 'Understand voltage, current and the parts every circuit is built from, and read a schematic.',
    chapters: [
      { id: 'voltage-current-resistance', title: 'Voltage, current and resistance', interactive: true },
      { id: 'numbers-for-electronics', title: 'The numbers of electronics: units, powers of ten and graphs' },
      { id: 'series-parallel-dividers', title: 'Series, parallel and voltage dividers' },
      { id: 'waves-and-frequency', title: 'Waves and frequency' },
      { id: 'capacitors-rc-timing', title: 'Capacitors and RC timing' },
      { id: 'capacitors-inductors-rc', title: 'Filters, inductors and real capacitors' },
      { id: 'reading-schematics', title: 'Reading schematics' },
      { id: 'reading-datasheets', title: 'Reading datasheets and part markings' },
      { id: 'power-supplies-regulators', title: 'Power supplies, regulators and decoupling' },
      { id: 'signals-and-oscilloscope', title: 'The oscilloscope: seeing real signals' },
      { id: 'diodes-leds', title: 'Semiconductors: diodes and LEDs' },
      { id: 'transistors-bjt-mosfet', title: 'Transistors: BJTs, MOSFETs and the switch' },
      { id: 'op-amps-analog-basics', title: 'Amplifiers, op-amps and analog basics' },
    ],
  },
  {
    id: 'boards',
    level: 'Foundation to intermediate',
    title: 'Boards and microcontrollers',
    room: 'Bench',
    goal: 'Program a real chip, connect it to the world, and understand the board it lives on.',
    chapters: [
      { id: 'programming-from-zero', title: 'Programming from zero: your first Arduino sketch' },
      { id: 'microcontrollers-arduino', title: 'Microcontrollers: programming a real chip (Arduino)' },
      { id: 'reading-hardware-drawings', title: 'A field guide to reading hardware drawings and documents' },
      { id: 'sensors-adc-dac', title: 'Sensors and the analog world: ADCs and DACs' },
      { id: 'serial-buses-uart-i2c-spi', title: 'How chips talk: UART, I²C and SPI' },
      { id: 'pcb-design-and-reading', title: 'Printed circuit boards: reading and designing them' },
      { id: 'high-speed-signal-integrity', title: 'High-speed boards: signal integrity, impedance and power integrity', optional: true },
      { id: 'debugging-and-bring-up', title: 'Debugging hardware and bringing up a new board' },
    ],
  },
  {
    id: 'build',
    level: 'Foundation to intermediate',
    title: 'Build real things',
    room: 'Bench',
    goal: 'Put boards, motors, sensors and code together into things that move, connect to the internet and run AI.',
    chapters: [
      { id: 'choosing-a-board', title: 'Choosing a board: Arduino, ESP32, Raspberry Pi Pico, Raspberry Pi', planned: true },
      { id: 'power-for-projects', title: 'Power for projects: batteries, LiPo safety and a power budget', planned: true },
      { id: 'motors-and-drivers', title: 'Motors and motor drivers: DC, servo, stepper and brushless', planned: true },
      { id: 'project-line-follower', title: 'Project: a line-following robot car', planned: true },
      { id: 'pid-control-loops', title: 'Control loops: how PID keeps things steady', planned: true },
      { id: 'esp32-connected-devices', title: 'Connected devices: Wi-Fi and Bluetooth with the ESP32', planned: true },
      { id: 'raspberry-pi-linux', title: 'Raspberry Pi: a Linux computer you can wire up', planned: true },
      { id: 'how-drones-fly', title: 'How a drone flies: sensors, PID and motor control', planned: true },
      { id: 'ai-on-small-devices', title: 'AI on small devices: running a model on a Pi or a microcontroller', planned: true },
    ],
  },
  {
    id: 'logic',
    level: 'Intermediate',
    title: 'Digital logic',
    room: 'Logic Lab',
    goal: 'Build every digital block from gates, describe it in Verilog and run it on an FPGA.',
    chapters: [
      { id: 'cmos-logic-gates', title: 'Logic gates built from transistors (CMOS)' },
      { id: 'boolean-algebra-combinational', title: 'Boolean algebra and combinational building blocks' },
      { id: 'binary-arithmetic-number-formats', title: 'Binary, arithmetic and number formats' },
      { id: 'latches-flip-flops', title: 'Latches, flip-flops and registers' },
      { id: 'clocks-and-timing', title: 'Clocks and timing: setup, hold and the critical path' },
      { id: 'state-machines-counters', title: 'Counters and state machines' },
      { id: 'memory-sram-dram', title: 'Memory cells: registers, SRAM, DRAM and ROM' },
      { id: 'verilog-systemverilog-basics', title: 'Verilog and SystemVerilog: hardware as code' },
      { id: 'simulation-testbenches-waveforms', title: 'Simulation, testbenches and reading waveforms' },
      { id: 'fpga-architecture-and-flow', title: 'FPGAs: architecture, toolchain and your design on hardware' },
    ],
  },
  {
    id: 'cpu',
    level: 'Intermediate to advanced',
    title: 'Computer architecture: build a CPU',
    room: 'Logic Lab',
    goal: 'Understand and build a processor, then see how real CPUs go faster.',
    chapters: [
      { id: 'instruction-sets-riscv', title: 'Instruction sets and assembly (RISC-V)' },
      { id: 'datapath-alu', title: 'The datapath and the ALU' },
      { id: 'build-a-cpu-verilog', title: 'A working CPU in Verilog' },
      { id: 'pipelining-hazards', title: 'Pipelining and hazards' },
      { id: 'caches-memory-hierarchy', title: 'Caches and the memory hierarchy' },
      { id: 'virtual-memory-interrupts-io-buses', title: 'Virtual memory, interrupts, I/O and on-chip buses' },
      { id: 'modern-cpu-microarchitecture', title: 'Modern CPUs: superscalar, out-of-order, branch prediction, SIMD' },
      { id: 'multicore-coherence-consistency', title: 'Multicore: cache coherence and memory consistency' },
      { id: 'performance-analysis', title: 'Measuring performance: CPI, Amdahl and profiling' },
    ],
  },
  {
    id: 'ai',
    level: 'Advanced to expert',
    title: 'Parallel and AI hardware',
    room: 'Logic Lab',
    goal: 'Connect neural-network workloads to hardware, and learn how accelerators are designed.',
    chapters: [
      { id: 'gpu-architecture', title: 'GPUs: thousands of threads, one instruction' },
      { id: 'ai-workloads-on-hardware', title: 'What neural networks ask of hardware: GEMM, convolution and attention' },
      { id: 'roofline-bottleneck-analysis', title: 'The roofline model and finding the bottleneck' },
      { id: 'systolic-arrays-dataflow', title: 'Systolic arrays and dataflow: build a mini TPU' },
      { id: 'numerics-for-ai', title: 'Number formats and quantization: FP16, BF16, FP8, INT8' },
      { id: 'memory-systems-for-ai', title: 'Memory systems for AI: SRAM, DRAM and HBM' },
      { id: 'interconnect-and-scale-out', title: 'Chip-to-chip links and scaling out' },
      { id: 'power-thermals-efficiency', title: 'Power, heat and performance per watt' },
      { id: 'ai-compilers-and-software-stack', title: 'The software stack: from PyTorch to kernels' },
      { id: 'real-ai-chips-case-studies', title: 'Case studies: how real AI chips are built' },
      { id: 'designing-an-ai-accelerator', title: 'Designing an AI accelerator: from workload to architecture' },
    ],
  },
  {
    id: 'silicon',
    level: 'Advanced to expert',
    title: 'From design to silicon',
    room: 'Zoom',
    goal: 'Follow a design from RTL to a manufactured, packaged, tested chip.',
    chapters: [
      { id: 'chip-design-flow-overview', title: 'The chip design flow, from RTL to GDSII' },
      { id: 'rtl-design-for-synthesis', title: 'RTL design that synthesizes well' },
      { id: 'verification-uvm-formal', title: 'Verification: testbenches, coverage, assertions and formal' },
      { id: 'synthesis-standard-cells', title: 'Synthesis, standard cells and reading a netlist' },
      { id: 'physical-design-reading-layouts', title: 'Physical design: floorplan, place, route, and reading layouts' },
      { id: 'timing-closure-signoff', title: 'Timing closure, power integrity and signoff' },
      { id: 'dft-test-yield', title: 'Design for test, yield and binning' },
      { id: 'transistor-scaling-devices', title: 'Transistors at scale: planar, FinFET and gate-all-around' },
      { id: 'manufacturing-lithography', title: 'Manufacturing: wafers, lithography and process steps' },
      { id: 'advanced-packaging-chiplets', title: 'Advanced packaging and chiplets' },
      { id: 'analog-mixed-signal-blocks', title: 'Analog and mixed-signal blocks: PLLs, SerDes, ADCs and I/O' },
      { id: 'tapeout-economics-open-silicon', title: 'Tape-out, cost and open-source silicon' },
      { id: 'career-path-ai-chip-designer', title: 'Your path: from AI engineer to AI chip designer' },
    ],
  },
];

export const ALL_CHAPTERS = PARTS.flatMap((part, partIndex) =>
  part.chapters.map((chapter) => ({ ...chapter, part, partIndex })),
).map((chapter, index) => ({ ...chapter, number: index + 1 }));

export const CHAPTER_BY_ID = Object.fromEntries(ALL_CHAPTERS.map((c) => [c.id, c]));

export const chapterNumber = (id) => CHAPTER_BY_ID[id]?.number ?? null;
