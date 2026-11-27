// HBM numbers for the hbm-stack-structure figure, from the memory-systems chapter (A100 whitepaper,
// 2020, 40 GB model) and the JEDEC figures it quotes. Bandwidth = width × rate per pin / 8.

/** Bandwidth in GB/s for `widthBits` data pins at `gbpsPerPin` Gb/s each. */
export function bandwidthGBs(widthBits, gbpsPerPin) {
  return (widthBits * gbpsPerPin) / 8;
}

/** Transfers per second per pin for a DDR interface clocked at `mhz` (two transfers per clock). */
export const ddrGbps = (mhz) => (2 * mhz) / 1000;

// The A100 40 GB configuration the chapter uses.
export const A100 = {
  stacks: 5, // active HBM2 stacks
  diesPerStack: 8,
  pinsPerStack: 1024,
  clockMHz: 1215,
  capacityGB: 40,
};

export function a100Summary(a = A100) {
  const rate = ddrGbps(a.clockMHz); // 2.43 Gb/s
  const pins = a.stacks * a.pinsPerStack; // 5120
  return {
    rate,
    pins,
    perStackGBs: bandwidthGBs(a.pinsPerStack, rate), // 311
    totalGBs: bandwidthGBs(pins, rate), // 1555
    perStackGB: a.capacityGB / a.stacks, // 8
    perDieGB: a.capacityGB / a.stacks / a.diesPerStack, // 1 (the chapter's own division)
    controllers512: pins / 512, // 10
  };
}

/** Bandwidth of `stacks` A100-style stacks (to show how bandwidth adds up stack by stack). */
export function stacksBandwidth(stacks, a = A100) {
  return bandwidthGBs(stacks * a.pinsPerStack, ddrGbps(a.clockMHz));
}

// Selectable parts of the hbm-stack-structure scene, with plain-language descriptions.
const s = a100Summary();
const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const HBM_PARTS = [
  {
    id: 'dram',
    name: 'DRAM dies',
    short: 'DRAM dies ×8',
    role: 'Where the bits are stored',
    detail: `Eight thinned memory dies stacked on top of one another. In the A100's 8-high stacks each die holds ${s.perDieGB} GB (${s.perStackGB} GB per stack ÷ ${A100.diesPerStack} dies).`,
  },
  {
    id: 'tsv',
    name: 'Through-silicon vias (TSVs)',
    short: 'TSVs',
    role: 'Vertical wires through every die',
    detail:
      'Copper-filled holes straight through each thinned die. They carry data, commands and power up and down the stack, so every die reaches the base die over a wire a fraction of a millimetre long.',
  },
  {
    id: 'ubump',
    name: 'Micro-bumps',
    short: 'Micro-bumps',
    role: 'Join each die to the one below',
    detail: 'Tiny solder bumps that line up with the TSVs and connect one die to the next, and the base die to the interposer.',
  },
  {
    id: 'base',
    name: 'Base logic die',
    short: 'Base die',
    role: 'The stack’s interface',
    detail: `The bottom die is logic, not memory. It gathers the TSVs into one ${fmt(A100.pinsPerStack)}-bit interface, divided into independent channels, that runs across the interposer to the processor.`,
  },
  {
    id: 'interposer',
    name: 'Silicon interposer',
    short: 'Interposer',
    role: `${fmt(A100.pinsPerStack)} data wires per stack`,
    detail: `Silicon with very fine wiring. It carries each stack's ${fmt(A100.pinsPerStack)} data wires a short distance sideways to the processor. Width is cheap here and expensive on a circuit board, which is why the memory sits beside the processor.`,
  },
  {
    id: 'gpu',
    name: 'Processor die',
    short: 'Processor',
    role: 'Drives the memory wires',
    detail: `The GPU or accelerator. On the A100 its ten 512-bit memory controllers drive the ${fmt(s.pins)} data wires of five stacks.`,
  },
  {
    id: 'substrate',
    name: 'Package substrate and solder balls',
    short: 'Substrate',
    role: 'Connect to the board',
    detail: 'An organic substrate with larger solder balls underneath. Power and the slower outside links go down here; the memory wires never leave the interposer.',
  },
];
