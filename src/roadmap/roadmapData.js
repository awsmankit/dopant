// The roadmap: the eight parts of the course (src/course/curriculum.js), in course order, with what the
// roadmap adds to each one: a colour, a short label, a moving diagram, a real-world example, extra
// things to build, the kit and tools, resources outside Dopant, and one live figure to try.
//
// Titles, chapters, goals, `canNow` and `project` come from curriculum.js and are never retyped here.
// Hours come from coursePlan.js (each chapter's reading time plus practice). roadmapData.test.js checks
// that every part is covered, in order, and that every chapter and figure id exists.
//
// Facts used in the real-world examples:
// - Phone chips past ten billion transistors: Apple A14 Bionic (2020), 11.8 billion (Apple keynote, Sept 2020).
// - A common 5 mm LED is rated around 20 mA (typical LED datasheets).
// - ATmega328P, the Arduino Uno's chip: 32 KB flash, 2 KB SRAM (Microchip ATmega328P datasheet).
// - Flight-controller firmware such as Betaflight runs its PID loop at kilohertz rates (commonly 4–8 kHz).
// - ESP32-C3 uses a 32-bit RISC-V core (Espressif ESP32-C3 datasheet); RV32I has about 40 instructions.
// - TPU v1: a 256 × 256 systolic array of 8-bit MACs, 65,536 in all (Jouppi et al., ISCA 2017).
// - Pentium FDIV (1994): five missing entries in the divider's lookup table; Intel took a
//   US$475 million charge in January 1995.
import { PARTS } from '../course/curriculum.js';
import { partHours } from './coursePlan.js';

const GUIDE = {
  start: {
    short: 'Start here',
    color: '#8e1f6b',
    motion: 'nand',
    real: {
      title: 'The chip in your phone',
      stat: { big: '10 billion+', small: 'transistors on one phone chip' },
      text: 'Phone chips have carried more than ten billion transistors since 2020, built in the same layers you are about to climb.',
    },
    build: ['Find the name of the main chip in a phone or laptop you own'],
    kit: [{ name: 'Nothing to buy', note: 'all in the browser' }],
    tools: [],
    resources: [{ name: 'Code, by Charles Petzold', note: 'book' }],
    figure: {
      id: 'switch-level-gate-explorer',
      kind: 'interactive',
      what: 'Transistor switches wired into a logic gate. Toggle the inputs and watch which switches conduct.',
      teaches: 'A logic gate is just transistors used as switches.',
    },
  },
  electronics: {
    short: 'Electronics',
    color: '#d9621f',
    motion: 'current',
    real: {
      title: 'Why every LED has a resistor beside it',
      stat: { big: '20 mA', small: 'a typical current for a common 5 mm LED' },
      text: 'An LED alone pulls as much current as the supply can give and burns out. The resistor sets the current.',
    },
    build: [
      'Light an LED with a resistor you calculated',
      'Make a voltage divider and check it with the meter',
      'Switch a motor through a transistor',
    ],
    kit: [
      { name: 'Breadboard and jumper wires', note: 'about $10' },
      { name: 'Digital multimeter', note: 'about $15–30' },
      { name: 'Parts kit: resistors, LEDs, capacitors, transistors', note: 'about $15' },
    ],
    tools: ['Falstad circuit simulator'],
    resources: [
      { name: 'Practical Electronics for Inventors', note: 'book' },
      { name: 'Falstad circuit simulator', url: 'https://www.falstad.com/circuit/' },
    ],
    figure: {
      id: 'led-resistor-sweep',
      kind: 'interactive',
      what: 'An LED and resistor circuit; change the resistor and watch the current and brightness.',
      teaches: 'The resistor, not the LED, sets the current.',
    },
  },
  boards: {
    short: 'Boards',
    color: '#b50f27',
    motion: 'serial',
    real: {
      title: 'A whole computer on one chip',
      stat: { big: '2 KB', small: 'of RAM in the ATmega328P on an Arduino Uno' },
      text: 'The Uno’s chip holds a processor, 32 KB of program memory and 2 KB of RAM. That is enough to read sensors and drive motors.',
    },
    build: [
      'Blink an LED, then fade it with PWM',
      'Read a button with a pull-up resistor',
      'Send text over UART to the serial monitor',
    ],
    kit: [
      { name: 'ESP32 or Arduino Uno board', note: 'about $5–25' },
      { name: 'An I²C temperature sensor board', note: 'a few dollars' },
    ],
    tools: ['Arduino IDE', 'KiCad'],
    resources: [
      { name: 'Arduino documentation', url: 'https://docs.arduino.cc' },
      { name: 'KiCad', url: 'https://www.kicad.org' },
    ],
    figure: {
      id: 'uno-board-explorer',
      kind: 'interactive',
      what: 'An Arduino Uno, part by part: the chip, the clock, the regulator and the headers.',
      teaches: 'A board is one chip plus the parts that power it, clock it and connect it.',
    },
  },
  build: {
    short: 'Build things',
    color: '#2e1f14',
    motion: 'robot',
    real: {
      title: 'How a drone stays level',
      stat: { big: '4–8 kHz', small: 'a common PID loop rate in racing-drone firmware' },
      text: 'Its flight controller reads a motion sensor and corrects all four motors thousands of times a second, in a PID loop.',
    },
    build: [
      'A PID loop that holds something steady',
      'A sensor that reports over Wi-Fi from an ESP32',
      'A robot running your own model on board',
    ],
    kit: [
      { name: 'ESP32 or Raspberry Pi Pico', note: 'about $5–10' },
      { name: 'Robot car chassis with motors and driver', note: 'about $20–40' },
      { name: 'IMU motion sensor', note: 'about $5–15' },
      { name: 'Later: Raspberry Pi 5 or Jetson Orin Nano', note: 'for on-board AI' },
    ],
    tools: ['Arduino IDE', 'FreeRTOS', 'ROS 2'],
    resources: [
      { name: 'Modern Robotics (Lynch & Park)', url: 'https://modernrobotics.northwestern.edu' },
      { name: 'ROS 2 documentation', url: 'https://docs.ros.org' },
    ],
    figure: {
      id: 'bang-bang-vs-proportional',
      kind: 'interactive',
      what: 'A line-following car steering two ways: all-or-nothing, and in proportion to how far off the line it is.',
      teaches: 'Steering in proportion to the error settles; all-or-nothing steering wobbles.',
    },
  },
  logic: {
    short: 'Digital logic',
    color: '#2457b5',
    motion: 'parallel',
    shift: 'Verilog looks like code, but every line describes wires and gates that all work at the same moment.',
    real: {
      title: 'Traffic lights and keyboards',
      stat: { big: '2 flip-flops', small: 'store which of its four states a simple traffic light is in' },
      text: 'A traffic light controller and the debouncer behind each key are state machines: a few flip-flops and the rules for moving between states.',
    },
    build: [
      'Solve the HDLBits problems',
      'A UART transmitter, checked on a waveform viewer',
      'A cocotb testbench, in Python, for one of your designs',
    ],
    kit: [
      { name: 'Tang Nano 9K', note: 'under $30, open-source tools' },
      { name: 'or iCEBreaker', note: 'open-source tools' },
      { name: 'or Digilent Basys 3 / Arty A7', note: 'industry tools (Vivado)' },
    ],
    tools: ['Icarus Verilog or Verilator', 'GTKWave', 'HDLBits', 'cocotb', 'Yosys + nextpnr'],
    resources: [
      { name: 'Digital Design and Computer Architecture, RISC-V Edition (Harris & Harris)', note: 'book' },
      { name: 'HDLBits', url: 'https://hdlbits.01xz.net/wiki/Main_Page' },
      { name: 'Nand2Tetris, part 1', url: 'https://www.nand2tetris.org' },
    ],
    figure: {
      id: 'traffic-light-fsm',
      kind: 'interactive',
      what: 'A traffic-light state machine: its state diagram and the lights it drives, clock by clock.',
      teaches: 'A state machine is a register that holds the state plus logic that picks the next one.',
    },
  },
  cpu: {
    short: 'Build a CPU',
    color: '#2a6b43',
    motion: 'pipeline',
    real: {
      title: 'RISC-V ships in real products',
      stat: { big: '~40', small: 'instructions in RV32I, the RISC-V base set' },
      text: 'The ESP32-C3, a microcontroller used in many smart-home gadgets, runs on a RISC-V core: the same instruction set you will build.',
    },
    build: [
      'The same CPU, pipelined into five stages',
      'Your CPU on your FPGA board, talking to your laptop over UART',
      'A small C program running on your own CPU',
    ],
    kit: [{ name: 'Your FPGA board', note: 'from Digital logic' }],
    tools: ['RISC-V GCC', 'Verilator', 'Yosys + nextpnr or AMD Vivado'],
    resources: [
      { name: 'MIT 6.004 Computation Structures', url: 'https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/' },
      { name: 'Computer Organization and Design, RISC-V Edition (Patterson & Hennessy)', note: 'book' },
    ],
    figure: {
      id: 'single-cycle-datapath',
      kind: 'interactive',
      what: 'One datapath and four instructions: pick an instruction and see which parts it uses.',
      teaches: 'Every instruction runs through the same datapath; control signals choose the path.',
    },
  },
  ai: {
    short: 'AI hardware',
    color: '#b38600',
    motion: 'systolic',
    edge: 'If you already train or deploy AI models, this is where that knowledge pays off.',
    real: {
      title: "Google's first TPU",
      stat: { big: '65,536', small: 'multiply-add cells in TPU v1' },
      text: 'Its core is a 256 × 256 grid of multiply-add cells, 65,536 in all, each passing numbers to its neighbours every clock.',
    },
    build: [
      'A matrix-multiply kernel in CUDA, then in Triton',
      'A systolic-array multiplier in Verilog, on your FPGA',
      'A tiny MNIST network running on your own hardware',
    ],
    kit: [
      { name: 'Your FPGA board', note: 'from Digital logic' },
      { name: 'An NVIDIA GPU', note: 'or rent one in the cloud' },
    ],
    tools: ['CUDA', 'Triton', 'PyTorch profiler', 'Nsight Compute'],
    resources: [
      { name: 'MIT 6.5940 Efficient ML', url: 'https://efficientml.ai' },
      { name: 'Programming Massively Parallel Processors (Kirk & Hwu)', note: 'book' },
      { name: 'Efficient Processing of Deep Neural Networks (Sze et al.)', note: 'book' },
    ],
    figure: {
      id: 'roofline-anatomy',
      kind: 'interactive',
      what: 'A roofline chart: the compute ceiling, the memory-bandwidth slope and where a kernel sits.',
      teaches: 'Most AI kernels are limited by memory, not by arithmetic.',
    },
  },
  silicon: {
    short: 'To silicon',
    color: '#6a4a33',
    motion: 'flow',
    shift: 'A bug in silicon cannot be patched. In 1994 five missing table entries in the Pentium’s divider cost Intel $475 million, so chips are tested before they are made.',
    real: {
      title: 'Why big chips cost so much',
      stat: { big: '300 mm', small: 'wafer diameter in the leading fabs' },
      text: 'A wafer holds many dies and a few always have defects. The bigger the die, the bigger the share that fails.',
    },
    build: [
      'A cocotb testbench and a coverage report for your CPU',
      'One property of your design proven with formal verification',
      'Your layout opened in KLayout, with each block found',
    ],
    kit: [{ name: 'A Tiny Tapeout slot', note: 'see tinytapeout.com for current prices' }],
    tools: ['Yosys', 'OpenROAD / OpenLane', 'KLayout', 'SymbiYosys (formal)', 'SKY130 and IHP open PDKs'],
    resources: [
      { name: 'Tiny Tapeout', url: 'https://tinytapeout.com' },
      { name: 'The OpenROAD project', url: 'https://theopenroadproject.org' },
      { name: 'Verification Academy', url: 'https://verificationacademy.com' },
    ],
    figure: {
      id: 'wafer-bin-map',
      kind: 'interactive',
      what: 'A wafer covered in dies, with random defects; change the die size and defect density and count the good dies.',
      teaches: 'Yield falls quickly as dies get bigger.',
    },
  },
};

/** The eight parts in course order, each with its number, chapter ids, study hours (chapters plus project) and roadmap guide. */
export const MAP_PARTS = PARTS.map((part, i) => {
  const chapterIds = part.chapters.map((c) => c.id);
  return { ...GUIDE[part.id], ...part, n: i + 1, chapterIds, hours: partHours(part) };
});

export const PART_BY_ID = Object.fromEntries(MAP_PARTS.map((p) => [p.id, p]));

// Jobs the course points to, and the parts each one leans on most (in course order).
export const ROLES = [
  {
    id: 'kernel',
    title: 'ML compiler / kernel engineer',
    why: 'Mostly software, at the hardware boundary',
    parts: ['start', 'logic', 'cpu', 'ai'],
  },
  {
    id: 'perf',
    title: 'Accelerator performance modelling',
    why: 'Python simulators plus architecture',
    parts: ['start', 'logic', 'cpu', 'ai'],
  },
  {
    id: 'embedded',
    title: 'Embedded / robotics engineer',
    why: 'Builds devices and machines that move',
    parts: ['start', 'electronics', 'boards', 'build'],
  },
  {
    id: 'fpga',
    title: 'FPGA engineer',
    why: 'Hands-on and in demand',
    parts: ['start', 'electronics', 'logic', 'cpu', 'ai'],
  },
  {
    id: 'dv',
    title: 'Design verification engineer',
    why: 'The largest group of chip jobs',
    parts: ['start', 'logic', 'cpu', 'silicon'],
  },
  {
    id: 'rtl',
    title: 'RTL design engineer',
    why: 'Writes the Verilog of the chip',
    parts: ['start', 'electronics', 'logic', 'cpu', 'ai', 'silicon'],
  },
  {
    id: 'pd',
    title: 'Physical design engineer',
    why: 'Floorplan, place, route, timing; usually wants an EE degree too',
    parts: ['start', 'electronics', 'logic', 'silicon'],
  },
];
