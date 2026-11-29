// Data and maths for the "big picture" chapter's drawings. Pure, so it is unit-tested.
// Every row restates the chapter's own tables (src/content/big-picture.md); the sources are listed there.

export const STACK = [
  { id: 'model', name: 'Model and framework', example: 'PyTorch', group: 'software', decides: 'Which operations the computation is made of, and in what precision.', hides: 'Where and how each operation runs.' },
  { id: 'compiler', name: 'Compiler', example: 'torch.compile, XLA', group: 'software', decides: 'How operations are fused, ordered and tiled into kernels.', hides: 'Which instructions and memory layout the kernels use.' },
  { id: 'runtime', name: 'Runtime and driver', example: 'CUDA driver', group: 'software', decides: 'When kernels launch, how memory is allocated and copied.', hides: 'Command formats and device scheduling.' },
  { id: 'isa', name: 'Instruction set', example: 'PTX, RISC-V', group: 'contract', decides: 'The contract: which operations the hardware promises to perform.', hides: 'How the hardware actually performs them.' },
  { id: 'uarch', name: 'Microarchitecture', example: 'units, memories', group: 'logic', decides: 'How many units, how they connect, which memories, how wide.', hides: 'The register and gate structure.' },
  { id: 'rtl', name: 'RTL', example: 'Verilog', group: 'logic', decides: 'Every register and every logic function, written as code.', hides: 'Which gates, which sizes, where on the die.' },
  { id: 'layout', name: 'Gates and layout', example: 'standard cells', group: 'physical', decides: 'Which cells build the logic, where each sits, how wires route.', hides: 'The transistor shapes and the process.' },
  { id: 'silicon', name: 'Silicon', example: 'the wafer', group: 'fab', decides: 'Transistors and metal wires patterned on a wafer.', hides: 'Nothing: this is the physical thing.' },
  { id: 'package', name: 'Package and board', example: 'HBM, PCB', group: 'systems', decides: 'How the die gets power, memory and other chips, and how heat leaves.', hides: "The die's internal wiring." },
  { id: 'datacentre', name: 'Server and data centre', example: 'racks', group: 'systems', decides: 'How many chips, how they talk, how they are powered and cooled.', hides: 'The individual board.' },
];

export const GROUPS = {
  software: { label: 'Software', color: '#2457b5' },
  contract: { label: 'The contract', color: '#d9621f' },
  logic: { label: 'Logic design', color: '#2a6b43' },
  physical: { label: 'Physical design', color: '#8e1f6b' },
  fab: { label: 'Manufacturing', color: '#6a4a33' },
  systems: { label: 'Systems', color: '#b38600' },
};

// Lifecycle bars on a unitless 0–100 time axis (the chapter gives no general durations; illustrative).
// `strict` stages can only start after tape-out.
export const TAPEOUT = 62;
export const LIFECYCLE = [
  { id: 'req', name: 'Requirements', start: 0, end: 16 },
  { id: 'arch', name: 'Architecture', start: 6, end: 30 },
  { id: 'rtl', name: 'RTL design', start: 18, end: 52 },
  { id: 'verif', name: 'Verification', start: 20, end: TAPEOUT },
  { id: 'pd', name: 'Physical design', start: 34, end: TAPEOUT - 2 },
  { id: 'dft', name: 'Design for test', start: 36, end: TAPEOUT - 4 },
  { id: 'signoff', name: 'Signoff', start: TAPEOUT - 6, end: TAPEOUT },
  { id: 'fab', name: 'Fabrication', start: TAPEOUT, end: 78, strict: true },
  { id: 'pkg', name: 'Packaging and test', start: 78, end: 85, strict: true },
  { id: 'bringup', name: 'Bring-up', start: 85, end: 93, strict: true },
  { id: 'sw', name: 'Software enablement', start: 24, end: 100 },
  { id: 'prod', name: 'Production', start: 93, end: 100, strict: true },
];

/** What a bug costs, depending on when it is found (time on the same 0–100 axis). */
export function bugCost(t) {
  if (t < TAPEOUT) {
    return {
      when: 'before',
      title: 'Found before tape-out',
      text: 'Fix the RTL, re-run verification and redo the affected layout. Painful, but nothing has been made yet.',
    };
  }
  return {
    when: 'after',
    title: 'Found after tape-out',
    text: 'The chips are already made. Either work around it in software, or do a new spin: a changed layout, new masks and another trip through the factory.',
  };
}

// Roles and how much of an AI engineer's skill carries over (the chapter's "Who does what" table).
export const OVERLAP = ['Little', 'Moderate', 'Strong', 'Direct'];
export const ROLES = [
  { name: 'Compiler and kernel engineer', overlap: 3, does: 'Make models run fast on the hardware: code generation, kernels, libraries.' },
  { name: 'Architect and performance modeller', overlap: 2, does: 'Decide what the chip contains and predict its speed before it exists.' },
  { name: 'Verification engineer', overlap: 1, does: 'Build testbenches and reference models, and find bugs before tape-out.' },
  { name: 'Firmware and driver engineer', overlap: 1, does: 'Write the low-level software that controls the chip.' },
  { name: 'Product and test engineer', overlap: 1, does: 'Bring up parts, write production tests, analyse yield.' },
  { name: 'CAD and EDA engineer', overlap: 1, does: "Build and maintain the team's design tools and flows." },
  { name: 'RTL designer', overlap: 0, does: 'Write the hardware description of the blocks.' },
  { name: 'Physical design engineer', overlap: 0, does: 'Floorplan, place, route, and close timing and power.' },
  { name: 'DFT engineer', overlap: 0, does: 'Add scan chains and self-test so made chips can be tested.' },
  { name: 'Analog and mixed-signal designer', overlap: 0, does: 'Design clocks, high-speed links, converters and I/O.' },
  { name: 'Packaging and thermal engineer', overlap: 0, does: 'Design the package and cooling; model heat and stress.' },
];

// Who supplies whom (the chapter's "Who makes what").
export const INDUSTRY = [
  { id: 'design', name: 'Chip designer', sub: 'fabless or in-house', text: 'Designs the chip (architecture, RTL, verification, layout) but owns no factory.' },
  { id: 'foundry', name: 'Foundry', sub: 'e.g. TSMC', text: 'Makes wafers for other companies. Also publishes the PDK: the files that describe its process to the design tools.' },
  { id: 'osat', name: 'Packaging', sub: 'assembly and test', text: 'Cuts the wafer into dies, packages them and tests them.' },
  { id: 'system', name: 'System maker', sub: 'boards and servers', text: 'Puts the packaged chips on boards and into servers.' },
  { id: 'customer', name: 'Customer', sub: 'e.g. a cloud', text: 'Buys the systems and runs models on them.' },
];
export const SUPPLIERS = [
  { id: 'eda', name: 'EDA tools', text: 'Electronic design automation: the software used to design, verify and lay out chips.' },
  { id: 'ip', name: 'IP blocks', text: 'Pre-designed blocks, such as a memory interface or a processor core, licensed instead of written.' },
  { id: 'pdk', name: 'PDK', text: "The foundry's process design kit: device models and the design rules a layout must obey." },
];

/**
 * One linear layer y = x @ W in bf16 (2 bytes per value), W of shape d × d, `batch` tokens.
 * Counts a multiply-add as two operations and moves W once plus x and y.
 */
export function layerIntensity(batch, d = 4096, bytesPerValue = 2) {
  const ops = 2 * batch * d * d;
  const bytes = bytesPerValue * (d * d + 2 * batch * d);
  return { ops, bytes, intensity: ops / bytes };
}

/** Attainable rate on a chip with `peak` ops/s and `bandwidth` bytes/s (the roofline). */
export function attainable(intensity, peak, bandwidth) {
  return Math.min(peak, intensity * bandwidth);
}

/** Total cost of `units` chips: off the shelf at `unitCost`, or custom with `nre` and a per-unit `saving`. */
export function totalCost(units, { unitCost, nre, saving }) {
  return { shelf: units * unitCost, custom: nre + units * (unitCost - saving) };
}

/** The volume above which the custom chip is cheaper. */
export const breakEven = (nre, saving) => nre / saving;
