// Course time and the learner's place in it, built on the eight parts of src/course/curriculum.js.
// Small on purpose: the home page imports it too.
//
// Reading time: each text chapter's `minutes` front matter (src/content/<id>.md), copied here so the
// home page and roadmap don't download every chapter. coursePlan.test.js checks the copy against the
// files, so a changed estimate fails the tests until it is copied over.
//
// Study time: reading time × PRACTICE_FACTOR. 3 means one hour of reading plus two of exercises and
// projects: the ratio in the US federal definition of a credit hour (34 CFR 600.2: one hour of
// instruction and at least two hours of out-of-class student work).
import { ALL_CHAPTERS, PARTS } from '../course/curriculum.js';
import { nextChapter as nextInCourse } from '../progress.js';

export const PRACTICE_FACTOR = 3;

// Each part's project (`project` in curriculum.js) is a real build that takes far longer than the
// chapters' exercises, so it gets its own time: a rough estimate of a first attempt, in hours, by the
// course authors (not a measured figure). It counts until every chapter of the part is done.
export const PROJECT_HOURS = {
  start: 1, // a one-page sketch of the stack
  electronics: 4, // an LED, switch and resistor circuit on a breadboard, measured
  boards: 6, // an I²C sensor read by an Arduino
  build: 20, // the line-following car: assembly, wiring, bring-up and tuning
  logic: 12, // a traffic-light controller simulated and run on an FPGA
  cpu: 30, // a RISC-V CPU in Verilog running a program
  ai: 10, // an accelerator sizing sheet
  silicon: 25, // a small design through the open flow to a Tiny Tapeout submission
};

export const CHAPTER_MINUTES = {
  'big-picture': 15,
  // The interactive bench chapter has no front matter: nine bench steps of about three minutes each.
  'voltage-current-resistance': 30,
  'numbers-for-electronics': 25,
  'series-parallel-dividers': 25,
  'waves-and-frequency': 20,
  'capacitors-rc-timing': 15,
  'capacitors-inductors-rc': 15,
  'reading-schematics': 20,
  'reading-datasheets': 20,
  'power-supplies-regulators': 20,
  'signals-and-oscilloscope': 20,
  'diodes-leds': 25,
  'transistors-bjt-mosfet': 30,
  'op-amps-analog-basics': 30,
  'programming-from-zero': 25,
  'microcontrollers-arduino': 25,
  'reading-hardware-drawings': 20,
  'sensors-adc-dac': 25,
  'serial-buses-uart-i2c-spi': 20,
  'pcb-design-and-reading': 25,
  'high-speed-signal-integrity': 35,
  'debugging-and-bring-up': 25,
  'choosing-a-board': 20,
  'power-for-projects': 25,
  'motors-and-drivers': 20,
  'project-line-follower': 25,
  'pid-control-loops': 25,
  'esp32-connected-devices': 25,
  'raspberry-pi-linux': 20,
  'how-drones-fly': 20,
  'ai-on-small-devices': 25,
  'cmos-logic-gates': 25,
  'boolean-algebra-combinational': 25,
  'binary-arithmetic-number-formats': 20,
  'latches-flip-flops': 20,
  'clocks-and-timing': 30,
  'state-machines-counters': 20,
  'memory-sram-dram': 20,
  'verilog-systemverilog-basics': 25,
  'simulation-testbenches-waveforms': 25,
  'fpga-architecture-and-flow': 20,
  'instruction-sets-riscv': 25,
  'datapath-alu': 30,
  'build-a-cpu-verilog': 35,
  'pipelining-hazards': 25,
  'caches-memory-hierarchy': 30,
  'virtual-memory-interrupts-io-buses': 30,
  'modern-cpu-microarchitecture': 30,
  'multicore-coherence-consistency': 30,
  'performance-analysis': 25,
  'gpu-architecture': 30,
  'ai-workloads-on-hardware': 25,
  'roofline-bottleneck-analysis': 25,
  'systolic-arrays-dataflow': 25,
  'numerics-for-ai': 25,
  'memory-systems-for-ai': 25,
  'interconnect-and-scale-out': 30,
  'power-thermals-efficiency': 30,
  'ai-compilers-and-software-stack': 25,
  'real-ai-chips-case-studies': 35,
  'designing-an-ai-accelerator': 30,
  'chip-design-flow-overview': 25,
  'rtl-design-for-synthesis': 30,
  'verification-uvm-formal': 30,
  'synthesis-standard-cells': 25,
  'physical-design-reading-layouts': 30,
  'timing-closure-signoff': 25,
  'dft-test-yield': 30,
  'transistor-scaling-devices': 25,
  'manufacturing-lithography': 20,
  'advanced-packaging-chiplets': 25,
  'analog-mixed-signal-blocks': 25,
  'tapeout-economics-open-silicon': 20,
  'career-path-ai-chip-designer': 20,
};

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** Reading minutes of some chapters. */
export const readingMinutes = (ids) => sum(ids.map((id) => CHAPTER_MINUTES[id] ?? 0));

/** Study hours (reading plus practice) of some chapters. */
export const studyHours = (ids) => (readingMinutes(ids) * PRACTICE_FACTOR) / 60;

/** "~1 h", "~14 h": study hours, rounded, never shown as 0. */
export const hoursLabel = (hours) => `~${Math.max(1, Math.round(hours))} h`;

/** Hours left in one part: its unfinished chapters, plus its project until the whole part is done. */
export const partHours = (part, isDone = () => false) => {
  const ids = part.chapters.map((c) => c.id);
  const left = ids.filter((id) => !isDone(id));
  return studyHours(left) + (left.length ? PROJECT_HOURS[part.id] ?? 0 : 0);
};

export const ALL_IDS = ALL_CHAPTERS.map((c) => c.id);
export const TOTAL_READING_HOURS = readingMinutes(ALL_IDS) / 60;
export const TOTAL_PROJECT_HOURS = sum(PARTS.map((p) => PROJECT_HOURS[p.id] ?? 0));
export const TOTAL_HOURS = studyHours(ALL_IDS) + TOTAL_PROJECT_HOURS;

/** The next chapter to open, the same one the header and progress page offer; null when all are done. */
export const nextChapter = (records, isAvailable) => nextInCourse(ALL_CHAPTERS, records, isAvailable);

const isDone = (records, id) => !!records[id]?.complete;

/** Index into PARTS of the learner's part: where their next chapter is, or "Start here" with nothing done. */
export function currentPartIndex(records, isAvailable) {
  if (!ALL_CHAPTERS.some((c) => isDone(records, c.id))) return 0;
  return nextChapter(records, isAvailable)?.partIndex ?? PARTS.length - 1;
}

/** Where to open a part: the learner's first unfinished (non-optional) chapter in it, or its first chapter. */
export function partEntry(part, records, isAvailable) {
  const open = part.chapters.filter((c) => isAvailable(c.id));
  return open.find((c) => !c.optional && !isDone(records, c.id)) ?? open[0] ?? part.chapters[0];
}

/**
 * The chapters that fill about an hour of reading from `fromId` on: chapters are added until the
 * reading time reaches 60 minutes. Returns the first and last chapter (numbered) and the minutes.
 */
export function anHourFrom(fromId = ALL_CHAPTERS[0].id) {
  const start = ALL_CHAPTERS.findIndex((c) => c.id === fromId);
  let minutes = 0;
  let end = start;
  for (let i = start; i < ALL_CHAPTERS.length; i++) {
    minutes += CHAPTER_MINUTES[ALL_CHAPTERS[i].id] ?? 0;
    end = i;
    if (minutes >= 60) break;
  }
  return { first: ALL_CHAPTERS[start], last: ALL_CHAPTERS[end], minutes };
}

/** "chapters 1–3", or "chapter 74" when it is a single one. */
export const chapterRange = ({ first, last }) =>
  first.number === last.number ? `chapter ${first.number}` : `chapters ${first.number}–${last.number}`;
